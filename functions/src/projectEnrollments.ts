import { firestore } from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { enrollmentId, familyIdentificationIssues, familyPeople, familySummary, findFamilyPerson, normalizeName, readIdentifier } from './projectEnrollmentHelpers';
import { validateProjectCapacity } from './projectCapacity';
import { repairFamilyIdentifiers } from './repairFamilyIdentifiers';

interface EnrollmentRequest { page?: unknown; activityId?: unknown; action?: unknown; projectId?: unknown; projectIds?: unknown; familyId?: unknown; personId?: unknown; search?: unknown }
type Db = firestore.Firestore;
type Period = { startedAt: Timestamp; endedAt?: Timestamp };

function serializedPeriods(periods: unknown) {
  return Array.isArray(periods) ? periods.map((period: Period) => ({
    startedAt: period.startedAt?.toDate().toISOString(),
    endedAt: period.endedAt?.toDate().toISOString() ?? null
  })) : [];
}

async function searchPeople(db: Db, input: unknown, page: unknown) {
  const index = Number(page ?? 0);
  if (!Number.isSafeInteger(index) || index < 0) throw new https.HttpsError('invalid-argument', 'Página inválida');
  const offset = index * 50;
  if (typeof input !== 'string' || normalizeName(input).length < 2 || input.length > 120) {
    throw new https.HttpsError('invalid-argument', 'Digite pelo menos duas letras');
  }
  const search = normalizeName(input);
  const records = await db.collection('assistidos').select('nome', 'familiares').get();
  const issues: Array<{ familyId: string; familyName: string; name: string }> = [];
  const matches = records.docs.flatMap(doc => {
    const data = doc.data();
    const people = familyPeople(doc.id, data);
    const ownerMatches = typeof data.nome === 'string' && normalizeName(data.nome).includes(search);
    issues.push(...familyIdentificationIssues(doc.id, data).filter(person => ownerMatches || normalizeName(person.name).includes(search)));
    return ownerMatches ? people : people.filter(person => normalizeName(person.name).includes(search));
  });
  return { people: matches.slice(offset, offset + 50), issues: issues.slice(offset, offset + 50), truncated: Math.max(matches.length, issues.length) > offset + 50 };
}

interface ActivityEntry { id: string; name: string }

async function markAttendance(db: Db, reference: { familyId: string; personId: string; projectId: string }, activityId: string, present: boolean) {
  const record = db.collection('projectEnrollments').doc(enrollmentId(reference.projectId, reference));
  await db.runTransaction(async tx => {
    const [enrollment, project, activity] = await tx.getAll(record, db.collection('projects').doc(reference.projectId),
      db.collection('atividadesONG').doc(activityId));
    if (!enrollment.exists) throw new https.HttpsError('not-found', 'Matrícula não encontrada');
    const entries = ((enrollment.get('activities') || []) as ActivityEntry[]).filter(entry => entry.id !== activityId);
    if (present) {
      const linked = activity.get('projectId') === reference.projectId
        || (project.get('programId') && project.get('programId') === activity.get('programId'));
      if (!linked || activity.get('status') !== 'concluida' || enrollment.get('status') !== 'active') {
        throw new https.HttpsError('failed-precondition', 'Confira a matrícula ativa e o vínculo da atividade concluída');
      }
      entries.push({ id: activityId, name: String(activity.get('nome') || 'Atividade') });
    }
    tx.update(record, { activities: entries });
  });
  return { success: true };
}

async function getFamilyDetails(db: Db, familyId: string, personId: string, projectId: string) {
  const [family, records] = await Promise.all([
    db.collection('assistidos').doc(familyId).get(),
    db.collection('projectEnrollments').where('familyId', '==', familyId).get()
  ]);
  if (!family.exists) throw new https.HttpsError('not-found', 'Ficha de assistido não encontrada');
  const data = family.data() || {};
  const relevant = records.docs.filter(record => record.get('personId') === personId);
  const projects = await Promise.all(relevant.map(record => db.collection('projects').doc(record.get('projectId')).get()));
  const history = relevant.map((record, index) => ({ projectId: record.get('projectId'),
    projectName: projects[index].get('name') || 'Projeto indisponível', status: record.get('status'),
    activities: (record.get('activities') || []) as ActivityEntry[],
    periods: serializedPeriods(record.get('periods')) }));
  const index = relevant.findIndex(record => record.get('projectId') === projectId && record.get('status') === 'active');
  const options: ActivityEntry[] = [];
  if (index >= 0) {
    const programId = projects[index].get('programId');
    const links = [['projectId', projectId]];
    if (programId) links.push(['programId', programId]);
    for (const [field, id] of links) {
      const snapshot = await db.collection('atividadesONG').where(field, '==', id).select('status', 'nome').get();
      options.push(...snapshot.docs.filter(doc => doc.get('status') === 'concluida')
        .map(doc => ({ id: doc.id, name: String(doc.get('nome') || 'Atividade') })));
    }
  }
  return { options, person: findFamilyPerson(familyId, personId, data), family: familySummary(data), history };
}

async function listEnrollments(db: Db, projectId: string) {
  const records = await db.collection('projectEnrollments').where('projectId', '==', projectId).get();
  const ids = [...new Set(records.docs.map(doc => doc.get('familyId') as string))];
  const families = await Promise.all(ids.map(id => db.collection('assistidos').doc(id).get()));
  const familyData = new Map(families.map(family => [family.id, family.data()]));
  return { enrollments: records.docs.map(doc => {
    const data = doc.data();
    const family = familyData.get(data.familyId);
    const name = family ? familyPeople(data.familyId, family).find(person => person.personId === data.personId)?.name : undefined;
    return { familyId: data.familyId, personId: data.personId, name: name || data.name,
      status: data.status, periods: serializedPeriods(data.periods) };
  }) };
}

async function participationCounts(db: Db, input: unknown) {
  if (!Array.isArray(input) || input.length > 50) throw new https.HttpsError('invalid-argument', 'Lista de projetos inválida');
  const ids = [...new Set(input.map(id => readIdentifier(id, 'Projeto')))];
  const counts = await Promise.all(ids.map(async projectId => {
    const [enrollments, registrations] = await Promise.all([
      db.collection('projectEnrollments').where('projectId', '==', projectId).select('status').get(),
      db.collection('projectRegistrations').where('projectId', '==', projectId).select('status').get()
    ]);
    return { projectId, enrollments: enrollments.docs.filter(doc => doc.get('status') === 'active').length,
      registrations: registrations.docs.filter(doc => doc.get('status') === 'approved').length,
      pending: registrations.docs.filter(doc => doc.get('status') === 'pending').length };
  }));
  return { counts };
}

async function saveEnrollment(db: Db, projectId: string, familyId: string, personId: string, uid: string) {
  const projectRef = db.collection('projects').doc(projectId);
  const familyRef = db.collection('assistidos').doc(familyId);
  const record = db.collection('projectEnrollments').doc(enrollmentId(projectId, { familyId, personId }));
  await db.runTransaction(async transaction => {
    const [project, family, current, enrollments, registrations] = await Promise.all([
      transaction.get(projectRef), transaction.get(familyRef), transaction.get(record),
      transaction.get(db.collection('projectEnrollments').where('projectId', '==', projectId)),
      transaction.get(db.collection('projectRegistrations').where('projectId', '==', projectId))
    ]);
    if (!project.exists || !family.exists) throw new https.HttpsError('not-found', 'Projeto ou ficha não encontrado');
    const data = project.data() || {};
    if (current.get('status') === 'active') throw new https.HttpsError('already-exists', 'Participante já matriculado');
    const active = enrollments.docs.filter(doc => doc.get('status') === 'active').length;
    const registered = registrations.docs.filter(doc => ['pending', 'approved'].includes(doc.get('status'))).length;
    validateProjectCapacity(data, active, registered);
    const person = findFamilyPerson(familyId, personId, family.data() || {});
    const periods = Array.isArray(current.get('periods')) ? current.get('periods') as Period[] : [];
    transaction.set(record, { projectId, familyId, personId, name: person.name, status: 'active',
      activities: current.get('activities') || [], periods: [...periods, { startedAt: Timestamp.now() }], updatedBy: uid });
    transaction.update(projectRef, { participationRevision: FieldValue.increment(1) });
  });
  logger.info('Project enrollment created', { projectId, uid });
}

async function endEnrollment(db: Db, projectId: string, familyId: string, personId: string, uid: string) {
  const ref = db.collection('projectEnrollments').doc(enrollmentId(projectId, { familyId, personId }));
  const projectRef = db.collection('projects').doc(projectId);
  await db.runTransaction(async transaction => {
    const [record, project] = await Promise.all([transaction.get(ref), transaction.get(projectRef)]);
    if (!project.exists) throw new https.HttpsError('not-found', 'Projeto não encontrado');
    if (!record.exists || record.get('status') !== 'active') {
      throw new https.HttpsError('failed-precondition', 'Matrícula ativa não encontrada');
    }
    const periods = record.get('periods') as Period[];
    if (!Array.isArray(periods) || !periods.length) throw new https.HttpsError('internal', 'Histórico de matrícula inválido');
    const updated = periods.map((period, index) => index === periods.length - 1 ? { ...period, endedAt: Timestamp.now() } : period);
    transaction.update(ref, { status: 'withdrawn', periods: updated, updatedBy: uid });
    transaction.update(projectRef, { participationRevision: FieldValue.increment(1) });
  });
  logger.info('Project enrollment ended', { projectId, uid });
}

export const projectEnrollments = region('southamerica-east1').https.onCall(async (input: EnrollmentRequest, context) => {
  const access = await loadAccess(context);
  const action = input?.action;
  if (!['search', 'details', 'list', 'counts', 'enroll', 'withdraw', 'repair', 'attend', 'unmark'].includes(action as string)) {
    throw new https.HttpsError('invalid-argument', 'Operação inválida');
  }
  const editing = action === 'attend' || action === 'unmark' || action === 'enroll' || action === 'withdraw' || action === 'repair';
  access.requireAction('projects', editing ? 'update' : 'view', access.account.role === 'admin');
  access.requireAction('assistidos', 'view', access.account.role === 'admin');
  if (action === 'search') return searchPeople(access.db, input.search, input.page);
  if (action === 'counts') return participationCounts(access.db, input.projectIds);
  const projectId = readIdentifier(input.projectId, 'Projeto');
  if (action === 'list') return listEnrollments(access.db, projectId);
  const familyId = readIdentifier(input.familyId, 'Ficha');
  if (action === 'repair') {
    access.requireAction('assistidos', 'update', access.account.role === 'admin');
    return repairFamilyIdentifiers(access.db, familyId, access.uid);
  }
  const personId = readIdentifier(input.personId, 'Participante');
  if (action === 'details') return getFamilyDetails(access.db, familyId, personId, projectId);
  if (action === 'attend' || action === 'unmark') {
    return markAttendance(access.db, { familyId, personId, projectId }, readIdentifier(input.activityId, 'Atividade'), action === 'attend');
  }
  if (action === 'enroll') await saveEnrollment(access.db, projectId, familyId, personId, access.uid);
  else await endEnrollment(access.db, projectId, familyId, personId, access.uid);
  return { success: true };
});
