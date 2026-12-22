import { auth, firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { participationTimeline } from './participationTimeline';
import { publishedReports } from './activityPublication';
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

function familyMetrics(families: firestore.DocumentData[]) {
  const metrics: { label: string; value: number }[] = [];
  if (families.length < 5) return metrics;
  const benefits = ['Bolsa Família', 'BPC', 'Auxílio Gás', 'Auxílio Brasil', 'Tarifa Social', 'LOAS'];
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  for (const benefit of benefits) {
    const value = families.filter(f => typeof f.qualBeneficio === 'string' && normalize(f.qualBeneficio).includes(normalize(benefit))).length;
    if (value >= 5 && families.length - value >= 5) metrics.push({ label: 'Benefício · ' + benefit, value });
  }
  const groups = [
    ['Famílias sem renda declarada positiva', families.filter(f => f.rendaFamiliar === 0).length],
    ['Mais de duas pessoas por cômodo', families.filter(f => f.quantidadeComodos > 0 && 1 + (f.familiares?.length || 0) > 2 * f.quantidadeComodos).length],
    ['Moradia alugada', families.filter(f => f.tipoMoradia === 'alugada').length],
    ['Moradia própria', families.filter(f => f.tipoMoradia === 'propria').length],
    ['Cadastro Único', families.filter(f => f.possuiCadUnico === true).length],
    ['Até três cômodos', families.filter(f => f.quantidadeComodos > 0 && f.quantidadeComodos <= 3).length],
    ['Benefício informado', families.filter(f => typeof f.qualBeneficio === 'string' && f.qualBeneficio.trim()).length]
  ] as const;
  for (const [label, value] of groups) {
    if (value >= 5 && families.length - value >= 5) metrics.push({ label, value });
  }
  const categories = [
    ['Situação familiar', ['casado', 'solteiro', 'divorciado', 'viuvo', 'uniao_estavel']],
    ['Atendimento', ['cesta_basica', 'donativos', 'medicamento', 'vestuario', 'orientacao', 'encaminhamento_medico',
      'encaminhamento_juridico', 'aconselhamento_espiritual', 'auxilio_financeiro', 'documentacao', 'outro']]
  ] as const;
  for (const [label, values] of categories) {
    for (const item of values) {
      const value = families.filter(f => label === 'Situação familiar' ? f.situacaoFamiliar === item
        : Array.isArray(f.atendimentos) && f.atendimentos.some((a: { tipo: string }) => a?.tipo === item)).length;
      if (value >= 5 && families.length - value >= 5) metrics.push({ label: label + ' · ' + item.replace(/_/g, ' '), value });
    }
  }
  for (let size = 1; size <= 5; size++) {
    const value = families.filter(f => Math.min(5, 1 + (f.familiares?.length || 0)) === size).length;
    if (value >= 5 && families.length - value >= 5) metrics.push({ label: 'Integrantes · ' + size + (size === 5 ? '+' : ''), value });
  }
  const incomes = families.map(f => f.rendaFamiliar).filter(n => typeof n === 'number' && Number.isFinite(n) && n >= 0);
  if (incomes.length >= 5) metrics.push({ label: 'Renda média declarada (R$)', value: Math.round(incomes.reduce((a, b) => a + b, 0) / incomes.length) });
  return metrics;
}

function ageMetrics(active: firestore.DocumentData[], families: firestore.DocumentSnapshot[]) {
  const lookup = new Map(families.map(f => [f.id, f.data()]));
  const ages = new Map<string, number>();
  const today = new Date();
  for (const row of active) {
    const family = lookup.get(row.familyId);
    const person = row.personId === 'responsavel' ? family : family?.familiares?.find((m: { id: string }) => m.id === row.personId);
    const birth = person?.dataNascimento;
    const date = birth instanceof Timestamp ? birth.toDate() : new Date(typeof birth === 'string' ? birth : NaN);
    const beforeBirthday = today.toISOString().slice(5, 10) < (Number.isFinite(date.getTime()) ? date.toISOString().slice(5, 10) : '');
    const age = today.getUTCFullYear() - date.getUTCFullYear() - Number(beforeBirthday);
    if (age >= 0 && age <= 120) ages.set(JSON.stringify([row.familyId, row.personId]), age);
  }
  return [[0, 11], [12, 17], [18, 29], [30, 59], [60, 120]].flatMap(([min, max]) => {
    const value = [...ages.values()].filter(age => age >= min && age <= max).length;
    return value >= 5 && ages.size - value >= 5 ? [{ label: 'Idade · ' + (min === 60 ? '60+' : min + ' a ' + max), value }] : [];
  });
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
  const activities = await Promise.all(links.map(link => db.collection('atividadesONG').where(link.field, '==', link.id).select('status', 'programId', 'projectId', 'relatorio', 'dataInicio', 'dataFim').get()));
  const completed = activities.flatMap(s => s.docs.filter(doc => doc.get('status') === 'concluida'));
  const { articles, pedagogy } = await publishedReports(db, completed, records);
  const months = participationTimeline(records.flatMap(row => row.periods || []), requests.map(doc => doc.get('registrationDate')));
  const { summary, comparison } = await listFinance(db, scope, {});
  const retention = records.length ? Math.round(100 * active.length / records.length) : null;
  return { summary, comparison, retention, articles, pedagogy, registrations: {
    total: requests.length, approved: requests.filter(doc => doc.get('status') === 'approved').length,
    pending: requests.filter(doc => doc.get('status') === 'pending').length
  }, metrics: [
    { label: 'Pessoas matriculadas no histórico', value: new Set(records.map(r => JSON.stringify([r.familyId, r.personId]))).size },
    { label: 'Participantes ativos distintos', value: new Set(active.map(r => JSON.stringify([r.familyId, r.personId]))).size },
    { label: 'Famílias com matrícula ativa', value: ids.length },
    { label: 'Atividades concluídas', value: new Set(completed.map(doc => doc.id)).size },
    ...ageMetrics(active, families),
    ...familyMetrics(families.filter(f => f.exists).map(f => f.data()!))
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
