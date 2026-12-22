import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { readIdentifier } from './projectEnrollmentHelpers';
import { calculateIndices } from './pedagogy/evaluationDomain';

type Db = firestore.Firestore;
interface Request { followGroup?: unknown;
  action?: unknown; activityId?: unknown; rollIds?: unknown; title?: unknown; results?: unknown; assessment?: unknown;
}

function reviewed(value: unknown, limit: number, required = true) {
  const text = typeof value === 'string' ? value.trim() : '';
  if ((required && !text) || text.length > limit) throw new https.HttpsError('invalid-argument', 'Confira os campos do relatório');
  return text;
}

function absenceAlerts(rolls: firestore.QueryDocumentSnapshot[]) {
  const attendance = new Map<string, { label: string; days: Map<string, boolean> }>();
  for (const roll of rolls) {
    const date = roll.get('sessionDate');
    const group = roll.get('classGroup');
    const students = roll.get('students');
    if (!(date instanceof Timestamp) || !group || !Array.isArray(students)) continue;
    const day = date.toDate().toISOString().slice(0, 10);
    for (const student of students) {
      if (!student?.name || typeof student.present !== 'boolean') continue;
      const name = String(student.name).trim();
      const key = JSON.stringify([group, student.studentId || name.toLocaleLowerCase('pt-BR')]);
      const item = attendance.get(key) || { label: group + ' · ' + name, days: new Map<string, boolean>() };
      item.days.set(day, Boolean(item.days.get(day)) || student.present);
      attendance.set(key, item);
    }
  }
  const alerts: string[] = [];
  for (const { label, days } of attendance.values()) {
    const last = [...days.keys()].sort().slice(-3);
    if (last.length === 3 && last.every(day => !days.get(day))) {
      alerts.push(label + ' · três faltas consecutivas até ' + last[2] + '. Conferir identificação e acompanhar.');
    }
  }
  return alerts;
}

async function choices(db: Db) {
  const [activities, rolls, existing] = await Promise.all([
    db.collection('atividadesONG').where('status', '==', 'concluida').get(),
    db.collection('classAttendanceRolls').where('organization', '==', 'ong').select('classGroup', 'sessionDate', 'students').get(),
    db.collection('activityPublications').get()
  ]);
  const normalized = (name: unknown) => String(name || '').trim().toLocaleLowerCase('pt-BR');
  const day = (date: unknown) => date instanceof Timestamp ? date.toDate().toISOString().slice(0, 10) : '';
  const suggestions = new Map<string, string[]>();
  const alerts = absenceAlerts(rolls.docs);
  for (const roll of rolls.docs) {
    const group = normalized(roll.get('classGroup'));
    const date = day(roll.get('sessionDate'));
    const eligible = activities.docs.filter(a => group && date && normalized(a.get('nome')) === group
      && day(a.get('dataInicio')) && date >= day(a.get('dataInicio')) && date <= day(a.get('dataFim')));
    if (eligible.length === 1) {
      const key = eligible[0].id;
      suggestions.set(key, [...(suggestions.get(key) || []), roll.id]);
    }
    const students = (roll.get('students') || []).filter((s: { present: unknown }) => typeof s.present === 'boolean');
    const rate = students.length ? students.filter((s: { present: boolean }) => s.present).length / students.length : 1;
    if (rate < 0.75) alerts.push(String(roll.get('classGroup')) + ' · ' + date + ' · ' + Math.round(rate * 100) + '% de presença');
  }
  const published = new Map(existing.docs.map(doc => [doc.id, doc.data()]));
  return {
    alerts, activities: activities.docs.flatMap(doc => {
      const data = doc.data();
      if (!data.programId && !data.projectId) return [];
      const saved = published.get(doc.id);
      return [{ id: doc.id, name: data.nome || '', followGroup: !!saved?.groups?.length, title: saved?.title || data.nome || '',
        results: saved?.results || data.relatorio?.resultados || '', assessment: saved?.assessment || '', rollIds: saved?.rollIds || suggestions.get(doc.id) || [] }];
    }),
    rolls: rolls.docs.map(doc => {
      const date = doc.get('sessionDate');
      return { id: doc.id, name: String(doc.get('classGroup')) + ' · ' + (date instanceof Timestamp
        ? date.toDate().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : String(date || '').slice(0, 10)) };
    })
  };
}

export const activityPublication = region('southamerica-east1').https.onCall(async (input: Request, context) => {
  const { db, uid, account } = await loadAccess(context);
  if (account.role !== 'admin') throw new https.HttpsError('permission-denied', 'Apenas administradores podem publicar');
  if (input?.action === 'choices') return choices(db);
  const id = readIdentifier(input?.activityId, 'Atividade');
  const publication = db.collection('activityPublications').doc(id);
  if (input.action === 'remove') {
    await publication.set({ hidden: true, uid, updatedAt: Timestamp.now() });
    logger.info('Activity publication removed', { uid, id });
    return { saved: true };
  }
  if (!['publish', 'synthesis'].includes(String(input.action)) || !Array.isArray(input.rollIds) || input.rollIds.length > 100) {
    throw new https.HttpsError('invalid-argument', 'Selecione até 100 chamadas');
  }
  const rollIds = [...new Set(input.rollIds.map(value => readIdentifier(value, 'Chamada')))];
  if (input.action === 'synthesis') {
    const scores = await pedagogy(db, rollIds);
    const dimensions = scores.filter(item => !item.label.startsWith('Frequência')).sort((a, b) => b.value - a.value);
    if (!dimensions.length) throw new https.HttpsError('failed-precondition', 'São necessárias avaliações de pelo menos cinco estudantes por dimensão.');
    const strongest = dimensions[0];
    const least = dimensions[dimensions.length - 1];
    const describe = (item: typeof strongest) => item.label.replace(' (%)', '').toLowerCase() + ' (' + item.value + '%)';
    const summary = 'Nas avaliações coletivas das chamadas selecionadas, o maior índice observado foi de ' + describe(strongest) + '.';
    return { assessment: summary + (least.value < strongest.value ? ' Recomenda-se acompanhar ' + describe(least) + ' nas próximas atividades.' : '') };
  }
  const title = reviewed(input.title, 160);
  const results = reviewed(input.results, 4000);
  const assessment = reviewed(input.assessment, 2000, false);
  await db.runTransaction(async tx => {
    const [activity, ...rolls] = await tx.getAll(db.collection('atividadesONG').doc(id),
      ...rollIds.map(key => db.collection('classAttendanceRolls').doc(key)));
    const { projectId = '', programId = '', status, relatorio } = activity.data() || {};
    if (status !== 'concluida' || (!projectId && !programId) || rolls.some(roll => roll.get('organization') !== 'ong')) {
      throw new https.HttpsError('failed-precondition', 'Confira a atividade concluída, o vínculo e as chamadas da ONG');
    }
    const count = relatorio?.beneficiariosAtendidos;
    const groups = input.followGroup === true ? [...new Set(rolls.map(r => r.get('classGroup')).filter(Boolean))] : [];
    tx.set(publication, { groups, title, results, assessment, rollIds, projectId, programId, uid, updatedAt: Timestamp.now(),
      participants: Number.isSafeInteger(count) && count >= 0 ? count : null });
  });
  logger.info('Activity report published to funding partners', { uid, id });
  return { saved: true };
});

async function pedagogy(db: Db, keys: string[]) {
  if (!keys.length) return [];
  const rolls = await db.getAll(...keys.map(id => db.collection('classAttendanceRolls').doc(id)));
  const valid = rolls.filter(roll => roll.get('organization') === 'ong');
  const students = valid.flatMap(roll => roll.get('students') || []).filter(student => typeof student?.present === 'boolean');
  const snapshots = await Promise.all(valid.map(roll => db.collection('developmentEvaluations')
    .where('attendanceRollId', '==', roll.id).select('organization', 'studentId', 'answers').get()));
  const evaluations = snapshots.flatMap(s => s.docs.map(doc => doc.data())).filter(e => e.organization === 'ong' && e.studentId && e.answers);
  const metrics: Array<{ label: string; value: number }> = [];
  if (new Set(students.map(s => s.studentId || s.name).filter(Boolean)).size >= 5) metrics.push({ label: 'Frequência nas chamadas (%)',
    value: Math.round(1000 * students.filter(s => s.present).length / students.length) / 10 });
  for (const [id, label] of [['participation', 'Engajamento · participação (%)'], ['relationships', 'Interação e convivência (%)'],
    ['protagonism', 'Protagonismo (%)'], ['communication', 'Comunicação (%)']]) {
    const observed = evaluations.filter(e => ['A', 'B', 'C'].includes(e.answers[id]));
    if (new Set(observed.map(e => e.studentId)).size < 5) continue;
    const value = calculateIndices(observed.map(e => e.answers)).idd[id];
    if (value !== null) metrics.push({ label, value });
  }
  return metrics;
}

function activityDetails(activity: firestore.QueryDocumentSnapshot, publication: firestore.DocumentSnapshot, records: firestore.DocumentData[]) {
  const data = activity.get('relatorio') || {};
  const date = activity.get('dataInicio');
  const day = date instanceof Timestamp ? date.toDate().toISOString().slice(0, 10) : '';
  const linked = records.filter(row => row.activities?.some((entry: { id: string }) => entry.id === activity.id));
  const distinct = new Set(linked.map(row => JSON.stringify([row.familyId, row.personId]))).size;
  const count = data.beneficiariosAtendidos;
  const safe = (value: unknown, size: number) => typeof value === 'string' ? value.trim().slice(0, size) : '';
  const hours = Number.isFinite(data.horasRealizadas) ? data.horasRealizadas : 0;
  return {
    title: publication.get('title') || 'Atividade · ' + (day || activity.id.slice(-6)),
    results: publication.get('results') || safe(data.resumoParceiros, 4000) || 'Atividade concluída',
    assessment: publication.get('assessment') || safe(data.avaliacaoColetiva, 2000),
    participants: distinct || (Number.isSafeInteger(count) && count >= 0 ? count : null),
    source: distinct ? 'Presenças individuais' : 'Total informado', hours, day
  };
}

async function linkedRolls(db: Db, docs: firestore.DocumentSnapshot[], unique: Map<string, firestore.QueryDocumentSnapshot>) {
  const ids = new Set<string>(docs.flatMap(doc => doc.get('rollIds') || []));
  for (const doc of docs) {
    const activity = unique.get(doc.id)!;
    const start = activity.get('dataInicio');
    const end = activity.get('dataFim');
    if (!(start instanceof Timestamp) || !(end instanceof Timestamp)) continue;
    for (const name of doc.get('groups') || []) {
      const rolls = await db.collection('classAttendanceRolls').where('classGroup', '==', name).select('sessionDate', 'organization').get();
      for (const roll of rolls.docs) {
        const date = roll.get('sessionDate');
        if (roll.get('organization') !== 'ong' || !(date instanceof Timestamp)) continue;
        const day = date.toDate().toISOString().slice(0, 10);
        if (day >= start.toDate().toISOString().slice(0, 10) && day <= end.toDate().toISOString().slice(0, 10)) ids.add(roll.id);
      }
    }
  }
  return [...ids];
}

export async function publishedReports(db: Db, activities: firestore.QueryDocumentSnapshot[], records: firestore.DocumentData[]) {
  const unique = new Map(activities.map(doc => [doc.id, doc]));
  if (!unique.size) return { articles: [], pedagogy: [] };
  const snapshots = await db.getAll(...Array.from(unique.keys(), id => db.collection('activityPublications').doc(id)));
  const accepted = snapshots.filter(doc => {
    const original = unique.get(doc.id)!;
    return !doc.exists || (!doc.get('hidden') && doc.get('projectId') === (original.get('projectId') || '')
      && doc.get('programId') === (original.get('programId') || ''));
  });
  const articles = accepted.map(doc => activityDetails(unique.get(doc.id)!, doc, records));
  const scores = await pedagogy(db, await linkedRolls(db, accepted, unique));
  for (const [key, label] of [['interesse', 'Interesse'], ['envolvimento', 'Envolvimento']]) {
    const ratings = accepted.map(doc => unique.get(doc.id)!.get('relatorio.' + key))
      .filter(n => Number.isInteger(n) && n >= 1 && n <= 5);
    if (ratings.length) scores.push({ label: label + ' da turma (% do máximo)', value: Math.round(20 * ratings.reduce((a, b) => a + b, 0) / ratings.length) });
  }
  return { articles, pedagogy: scores };
}
