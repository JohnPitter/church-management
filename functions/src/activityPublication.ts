import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { readIdentifier } from './projectEnrollmentHelpers';
import { calculateIndices } from './pedagogy/evaluationDomain';
import { absenceSummary, attendanceSequences, automaticRolls, Roll, Span } from './classAttendance';
import { Indicator, minimumGroup } from './smallGroups';

type Db = firestore.Firestore;
interface Request { followGroup?: unknown;
  action?: unknown; activityId?: unknown; rollIds?: unknown; title?: unknown; results?: unknown; assessment?: unknown;
  description?: unknown; challenges?: unknown; nextSteps?: unknown;
}

function reviewed(value: unknown, limit: number, required = true) {
  const text = typeof value === 'string' ? value.trim() : '';
  if ((required && !text) || text.length > limit) throw new https.HttpsError('invalid-argument', 'Confira os campos do relatório');
  return text;
}

const isoDay = (date: unknown) => date instanceof Timestamp ? date.toDate().toISOString().slice(0, 10) : '';
const readRoll = (doc: firestore.DocumentSnapshot): Roll => ({ id: doc.id, group: String(doc.get('classGroup') || ''),
  day: isoDay(doc.get('sessionDate')), students: doc.get('students') || [] });

async function choices(db: Db) {
  const [activities, rolls, existing] = await Promise.all([
    db.collection('atividadesONG').where('status', '==', 'concluida').get(),
    db.collection('classAttendanceRolls').where('organization', '==', 'ong').select('classGroup', 'sessionDate', 'students').get(),
    db.collection('activityPublications').get()
  ]);
  const normalized = (name: unknown) => String(name || '').trim().toLocaleLowerCase('pt-BR');
  const suggestions = new Map<string, string[]>();
  const alerts = attendanceSequences(rolls.docs.map(readRoll)).filter(item => item.away).map(item =>
    item.label + ' · três faltas consecutivas até ' + item.until + '. Conferir identificação e acompanhar.');
  for (const roll of [...rolls.docs].sort((a, b) => isoDay(b.get('sessionDate')).localeCompare(isoDay(a.get('sessionDate'))))) {
    const group = normalized(roll.get('classGroup'));
    const date = isoDay(roll.get('sessionDate'));
    const eligible = activities.docs.filter(a => group && date && [a.get('nome'), ...(a.get('turmas') || [])].map(normalized).includes(group)
      && isoDay(a.get('dataInicio')) && date >= isoDay(a.get('dataInicio')) && date <= isoDay(a.get('dataFim')));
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
      return [{ id: doc.id, name: data.nome || '', classGroups: data.turmas || [], followGroup: !!saved?.groups?.length,
        title: saved?.title || data.nome || '', description: saved?.description ?? data.descricao ?? '', results: saved?.results || data.relatorio?.resultados || '',
        challenges: saved?.challenges ?? data.relatorio?.desafios ?? '', nextSteps: saved?.nextSteps ?? data.relatorio?.proximosPassos ?? '',
        assessment: saved?.assessment || '', rollIds: saved?.rollIds || (suggestions.get(doc.id) || []).slice(0, 100) }];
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
    const scores = await pedagogy(db, await selectedRolls(db, rollIds));
    const dimensions = scores.flatMap(({ label, value }) => value === null || label.startsWith('Frequência') ? [] : [{ label, value }]).sort((a, b) => b.value - a.value);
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
  const description = reviewed(input.description, 4000, false);
  const challenges = reviewed(input.challenges, 4000, false);
  const nextSteps = reviewed(input.nextSteps, 4000, false);
  await db.runTransaction(async tx => {
    const [activity, ...rolls] = await tx.getAll(db.collection('atividadesONG').doc(id),
      ...rollIds.map(key => db.collection('classAttendanceRolls').doc(key)));
    const { projectId = '', programId = '', status, relatorio } = activity.data() || {};
    if (status !== 'concluida' || (!projectId && !programId) || rolls.some(roll => roll.get('organization') !== 'ong')) {
      throw new https.HttpsError('failed-precondition', 'Confira a atividade concluída, o vínculo e as chamadas da ONG');
    }
    const count = relatorio?.beneficiariosAtendidos;
    const groups = input.followGroup === true ? [...new Set(rolls.map(r => r.get('classGroup')).filter(Boolean))] : [];
    tx.set(publication, { groups, title, description, results, challenges, nextSteps, assessment, rollIds, projectId, programId, uid, updatedAt: Timestamp.now(),
      participants: Number.isSafeInteger(count) && count >= 0 ? count : null });
  });
  logger.info('Activity report published to funding partners', { uid, id });
  return { saved: true };
});

async function selectedRolls(db: Db, keys: string[]) {
  if (!keys.length) return [];
  const rolls = await db.getAll(...keys.map(id => db.collection('classAttendanceRolls').doc(id)));
  return rolls.filter(roll => roll.get('organization') === 'ong');
}

async function pedagogy(db: Db, rolls: firestore.DocumentSnapshot[]) {
  const students = rolls.flatMap(roll => roll.get('students') || []).filter(student => typeof student?.present === 'boolean');
  const snapshots = await Promise.all(rolls.map(roll => db.collection('developmentEvaluations')
    .where('attendanceRollId', '==', roll.id).select('organization', 'studentId', 'answers').get()));
  const evaluations = snapshots.flatMap(s => s.docs.map(doc => doc.data())).filter(e => e.organization === 'ong' && e.studentId && e.answers);
  const metrics: Indicator[] = [];
  const attending = new Set(students.map(s => s.studentId || s.name).filter(Boolean)).size;
  if (attending) metrics.push({ label: 'Frequência nas chamadas (%)', value: attending < minimumGroup ? null
    : Math.round(1000 * students.filter(s => s.present).length / students.length) / 10 });
  for (const [id, label] of [['participation', 'Engajamento · participação (%)'], ['relationships', 'Interação e convivência (%)'],
    ['protagonism', 'Protagonismo (%)'], ['communication', 'Comunicação (%)']]) {
    const observed = evaluations.filter(e => ['A', 'B', 'C'].includes(e.answers[id]));
    if (!observed.length) continue;
    const few = new Set(observed.map(e => e.studentId)).size < minimumGroup;
    metrics.push({ label, value: few ? null : calculateIndices(observed.map(e => e.answers)).idd[id] });
  }
  return metrics;
}

const activityTypes: Record<string, string> = { educacional: 'Educacional', saude: 'Saúde', alimentacao: 'Alimentação', cultura: 'Cultura',
  esporte: 'Esporte', meio_ambiente: 'Meio ambiente', assistencia_social: 'Assistência social', administrativo: 'Administrativo',
  arrecadacao: 'Arrecadação', evento: 'Evento', outro: 'Outro' };

function activityDetails(activity: firestore.QueryDocumentSnapshot, publication: firestore.DocumentSnapshot, records: firestore.DocumentData[]) {
  const data = activity.get('relatorio') || {};
  const linked = records.filter(row => row.activities?.some((entry: { id: string }) => entry.id === activity.id));
  const distinct = new Set(linked.map(row => JSON.stringify([row.familyId, row.personId]))).size;
  const count = data.beneficiariosAtendidos;
  const safe = (value: unknown, size: number) => typeof value === 'string' ? value.trim().slice(0, size) : '';
  const start = isoDay(activity.get('dataInicio'));
  return {
    // Nome e descrição internos podem citar pessoas: só a cópia revisada chega ao parceiro.
    title: publication.get('title') || 'Atividade' + (start && ' · ' + start.split('-').reverse().join('/')),
    type: activityTypes[activity.get('tipo')] || '',
    description: publication.get('description') || '',
    reviewed: publication.exists,
    results: publication.get('results') || safe(data.resumoParceiros, 4000),
    challenges: publication.get('challenges') || '',
    nextSteps: publication.get('nextSteps') || '',
    assessment: publication.get('assessment') || safe(data.avaliacaoColetiva, 2000),
    participants: distinct || (Number.isSafeInteger(count) && count >= 0 ? count : null),
    source: distinct ? 'Presenças individuais' : 'Total informado',
    hours: Number.isFinite(data.horasRealizadas) ? data.horasRealizadas : null,
    start, end: isoDay(activity.get('dataFim'))
  };
}

type Inside = (link: firestore.DocumentSnapshot) => boolean;
const spanOf = (activity: firestore.DocumentSnapshot, group: string): Span[] => {
  const start = isoDay(activity.get('dataInicio'));
  const end = isoDay(activity.get('dataFim'));
  return start && end ? [{ group, start, end }] : [];
};

// Outras atividades e publicações fora do vínculo consultado que usam a mesma turma.
async function outsideClaims(db: Db, group: string, inside: Inside) {
  const [activities, publications] = await Promise.all([
    db.collection('atividadesONG').where('turmas', 'array-contains', group).select('projectId', 'programId', 'status', 'dataInicio', 'dataFim').get(),
    db.collection('activityPublications').where('groups', 'array-contains', group).select('projectId', 'programId').get()
  ]);
  const published = publications.docs.filter(doc => !inside(doc)).map(doc => db.collection('atividadesONG').doc(doc.id));
  const linked = published.length ? await db.getAll(...published) : [];
  return [...activities.docs.filter(doc => !inside(doc) && doc.get('status') !== 'cancelada'), ...linked].flatMap(doc => spanOf(doc, group));
}

async function linkedRolls(db: Db, docs: firestore.DocumentSnapshot[], unique: Map<string, firestore.QueryDocumentSnapshot>, inside: Inside) {
  const ids = new Set<string>(docs.flatMap(doc => doc.get('rollIds') || []));
  const own = docs.flatMap(doc => {
    const activity = unique.get(doc.id)!;
    return [...new Set<string>([...(doc.get('groups') || []), ...(activity.get('turmas') || [])])].flatMap(group => spanOf(activity, group));
  });
  await Promise.all([...new Set(own.map(span => span.group))].map(async group => {
    const [rolls, others] = await Promise.all([
      db.collection('classAttendanceRolls').where('classGroup', '==', group).select('sessionDate', 'organization', 'classGroup').get(),
      outsideClaims(db, group, inside)
    ]);
    const candidates = automaticRolls(rolls.docs.filter(roll => roll.get('organization') === 'ong').map(readRoll), own, others);
    const claimed = new Set<string>();
    for (let i = 0; i < candidates.length; i += 30) {
      const selected = await db.collection('activityPublications')
        .where('rollIds', 'array-contains-any', candidates.slice(i, i + 30)).select('projectId', 'programId', 'rollIds').get();
      for (const doc of selected.docs) if (!inside(doc)) for (const id of doc.get('rollIds')) claimed.add(id);
    }
    for (const id of candidates) if (!claimed.has(id)) ids.add(id);
  }));
  return selectedRolls(db, [...ids]);
}

export async function publishedReports(db: Db, activities: firestore.QueryDocumentSnapshot[], records: firestore.DocumentData[], inside: Inside) {
  const unique = new Map(activities.map(doc => [doc.id, doc]));
  if (!unique.size) return { articles: [], pedagogy: [], absences: null };
  const snapshots = await db.getAll(...Array.from(unique.keys(), id => db.collection('activityPublications').doc(id)));
  const accepted = snapshots.filter(doc => {
    const original = unique.get(doc.id)!;
    return !doc.exists || (!doc.get('hidden') && doc.get('projectId') === (original.get('projectId') || '')
      && doc.get('programId') === (original.get('programId') || ''));
  });
  const articles = accepted.map(doc => activityDetails(unique.get(doc.id)!, doc, records));
  const rolls = await linkedRolls(db, accepted, unique, inside);
  const scores = await pedagogy(db, rolls);
  for (const [key, label] of [['interesse', 'Interesse'], ['envolvimento', 'Envolvimento']]) {
    const ratings = accepted.map(doc => unique.get(doc.id)!.get('relatorio.' + key))
      .filter(n => Number.isInteger(n) && n >= 1 && n <= 5);
    if (ratings.length) scores.push({ label: label + ' da turma (% do máximo)', value: Math.round(20 * ratings.reduce((a, b) => a + b, 0) / ratings.length) });
  }
  return { articles, pedagogy: scores, absences: absenceSummary(rolls.map(readRoll)) };
}
