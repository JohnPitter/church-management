import { auth, firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { participationTimeline } from './participationTimeline';
import { publishedReports } from './activityPublication';
import { ageIndicators, familyIndicators } from './familyIndicators';
import { loadAccess } from './access';
import { listFinance, readScope, Scope } from './projectFinance';

type Access = Awaited<ReturnType<typeof loadAccess>>;
type Db = firestore.Firestore;
interface Input { action?: unknown; email?: unknown; scope?: unknown }
const roleId = 'parceiro_it';
const denied = () => new https.HttpsError('permission-denied', 'Financiamento não autorizado');
const same = (a: Scope, b: Scope) => a.type === b.type && a.id === b.id;
const target = (db: Db, scope: Scope) => db.collection(scope.type === 'program' ? 'institutionalPrograms' : 'projects').doc(scope.id);

async function manage(access: Access, input: Input) {
  if (access.account.role !== 'admin') throw denied();
  const { db, uid } = access;
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!email) throw new https.HttpsError('invalid-argument', 'Informe o e-mail');
  const identity = await auth().getUserByEmail(email).catch(() => {
    throw new https.HttpsError('not-found', 'Não foi possível identificar a conta');
  });
  const user = db.collection('users').doc(identity.uid);
  const scope = readScope(input.scope);
  const grant = input.action === 'grant';
  const ref = db.collection('partnerAccess').doc(user.id);
  const role = db.collection('customRoles').doc(roleId);
  await db.runTransaction(async tx => {
    const [profile, stored, custom, funded] = await tx.getAll(user, ref, role, target(db, scope));
    if (grant && (profile.get('email') !== email || ![roleId, 'member'].includes(profile.get('role')))
      || (grant && (profile.get('status') !== 'approved' || profile.get('customPermissions.granted')?.length))) {
      throw new https.HttpsError('failed-precondition', 'Utilize uma conta de membro aprovada e sem permissões extras ou um parceiro IT');
    }
    if (grant && custom.exists && (!custom.get('managedFunding') || !custom.get('isActive'))) throw new https.HttpsError('failed-precondition', 'Identificador de perfil já utilizado');
    if (grant && !funded.exists) throw new https.HttpsError('not-found', 'Vínculo inexistente');
    const scopes = ((stored.get('scopes') || []) as Scope[]).filter(item => !same(item, scope));
    if (grant) {
      if (!custom.exists) tx.create(role, { roleId, displayName: 'Parceiro IT', managedFunding: true, isActive: true,
        modules: [{ module: 'ong_reports', actions: ['view'] }], createdAt: Timestamp.now(), createdBy: uid });
      tx.update(user, { role: roleId });
      scopes.push(scope);
    }
    tx.set(ref, { scopes, updatedBy: uid, updatedAt: Timestamp.now() });
    tx.create(ref.collection('history').doc(), { scope, grant, uid, at: Timestamp.now() });
  });
  logger.info('Partner funding changed', { uid, partner: user.id, grant, scope });
  return { saved: true };
}

function birthDates(active: firestore.DocumentData[], families: firestore.DocumentSnapshot[]) {
  const lookup = new Map(families.map(f => [f.id, f.data()]));
  return [...new Map(active.map(row => {
    const family = lookup.get(row.familyId);
    const person = row.personId === 'responsavel' ? family : family?.familiares?.find((m: { id: string }) => m.id === row.personId);
    return [JSON.stringify([row.familyId, row.personId]), person?.dataNascimento as unknown];
  })).values()];
}

async function report(db: Db, scope: Scope) {
  const projects = scope.type === 'project' ? [scope.id]
    : (await db.collection('projects').where('programId', '==', scope.id).get()).docs.map(doc => doc.id);
  const enrollments = await Promise.all(projects.map(id => db.collection('projectEnrollments').where('projectId', '==', id).get()));
  const registrations = await Promise.all(projects.map(id => db.collection('projectRegistrations')
    .where('projectId', '==', id).select('status', 'registrationDate').get()));
  const requests = registrations.flatMap(snapshot => snapshot.docs);
  const records = enrollments.flatMap(snapshot => snapshot.docs.map(doc => doc.data()));
  const active = records.filter(row => row.status === 'active');
  const ids = [...new Set(active.map(row => row.familyId as string))];
  const families = ids.length ? await db.getAll(...ids.map(id => db.collection('assistidos').doc(id))) : [];
  const links = projects.map(id => ({ field: 'projectId', id }));
  if (scope.type === 'program') links.push({ field: 'programId', id: scope.id });
  const activities = await Promise.all(links.map(link => db.collection('atividadesONG').where(link.field, '==', link.id)
    .select('status', 'programId', 'projectId', 'relatorio', 'dataInicio', 'dataFim', 'nome', 'descricao', 'tipo', 'turmas').get()));
  const completed = activities.flatMap(s => s.docs.filter(doc => doc.get('status') === 'concluida'));
  const inside = (doc: firestore.DocumentSnapshot) => links.some(link => doc.get(link.field) === link.id);
  const { articles, pedagogy, absences } = await publishedReports(db, completed, records, inside);
  const months = participationTimeline(records.flatMap(row => row.periods || []), requests.map(doc => doc.get('registrationDate')));
  const { summary, comparison } = await listFinance(db, scope, {});
  const retention = records.length ? Math.round(100 * active.length / records.length) : null;
  const births = birthDates(active, families);
  const { averages, breakdowns, profiles } = familyIndicators(families.filter(f => f.exists).map(f => f.data()!));
  return { summary, comparison, retention, articles, pedagogy, absences, averages, profiles,
    breakdowns: [...ageIndicators(births), ...breakdowns], registrations: {
    total: requests.length, approved: requests.filter(doc => doc.get('status') === 'approved').length,
    pending: requests.filter(doc => doc.get('status') === 'pending').length
  }, metrics: [
    { label: 'Pessoas matriculadas no histórico', value: new Set(records.map(r => JSON.stringify([r.familyId, r.personId]))).size },
    { label: 'Participantes ativos distintos', value: births.length },
    { label: 'Famílias com matrícula ativa', value: ids.length },
    { label: 'Atividades concluídas', value: new Set(completed.map(doc => doc.id)).size }
  ], months };
}

export const fundedReports = region('southamerica-east1').https.onCall(async (input: Input, context) => {
  const access = await loadAccess(context);
  if (input?.action === 'partners') {
    if (access.account.role !== 'admin') throw denied();
    const grants = await access.db.collection('partnerAccess').get();
    const partners = await Promise.all(grants.docs.map(async doc => {
      const profile = await auth().getUser(doc.id).catch(error => {
        if (error.code !== 'auth/user-not-found') throw error;
        return null;
      });
      return { id: doc.id, email: profile?.email || '', scopes: doc.get('scopes') || [] };
    }));
    return { partners };
  }
  if (input?.action === 'grant' || input?.action === 'revoke') return manage(access, input);
  if (access.account.role !== roleId) throw denied();
  access.requireAction('ong_reports', 'view');
  const stored = await access.db.collection('partnerAccess').doc(access.uid).get();
  const scopes = (stored.get('scopes') || []) as Scope[];
  if (input?.action === 'list') {
    const docs = await Promise.all(scopes.map(scope => target(access.db, scope).get()));
    return { options: docs.flatMap((doc, index) => doc.exists ? [{ ...scopes[index], name: doc.get('name') }] : []) };
  }
  const scope = readScope(input?.scope);
  if (input?.action !== 'report' || !scopes.some(item => same(item, scope))) throw denied();
  return report(access.db, scope);
});
