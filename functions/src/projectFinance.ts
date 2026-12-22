import { firestore } from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { change, history, ledgerEntry, unlinked } from './financeChanges';
import { loadAccess } from './access';
import { parseFixedDecimal } from './fixedDecimal';
import { readIdentifier } from './projectEnrollmentHelpers';

type Db = firestore.Firestore;
export interface Scope { type: 'program' | 'project'; id: string }
export interface FinanceRequest {
  id?: unknown; revision?: unknown; reason?: unknown; correction?: ReturnType<typeof entryFields>;
  requestId?: unknown;
  action?: unknown; scope?: unknown; date?: unknown; type?: unknown; description?: unknown;
  categoryId?: unknown; amount?: unknown; start?: unknown; end?: unknown; filterType?: unknown; filterCategory?: unknown;
}

export function readScope(value: unknown): Scope {
  const scope = value as { type?: unknown; id?: unknown } | null;
  if (!scope || (scope.type !== 'program' && scope.type !== 'project')) throw new https.HttpsError('invalid-argument', 'Selecione um programa ou projeto');
  return { type: scope.type, id: readIdentifier(scope.id, 'Vínculo') };
}

function readDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new https.HttpsError('invalid-argument', 'Data inválida');
  const date = new Date(`${value}T12:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new https.HttpsError('invalid-argument', 'Data inválida');
  return value;
}

async function ensureScope(db: Db, scope: Scope) {
  const ref = db.collection(scope.type === 'program' ? 'institutionalPrograms' : 'projects').doc(scope.id);
  if (!(await ref.get()).exists) throw new https.HttpsError('not-found', 'Programa ou projeto não encontrado');
  return ref;
}

async function categories(db: Db) {
  const snapshot = await db.collection('ong_categories').get();
  return { categories: snapshot.docs.flatMap(doc => {
    const data = doc.data();
    return data.isActive !== false && typeof data.name === 'string' && ['income', 'expense'].includes(data.type)
      ? [{ id: doc.id, name: data.name, type: data.type }] : [];
  }) };
}

async function transactionsForScope(db: Db, scope: Scope) {
  const targets: Scope[] = [scope];
  if (scope.type === 'program') {
    const projects = await db.collection('projects').where('programId', '==', scope.id).get();
    targets.push(...projects.docs.map(doc => ({ type: 'project' as const, id: doc.id })));
  }
  const result: firestore.QueryDocumentSnapshot[] = [];
  for (let index = 0; index < targets.length; index += 20) {
    const snapshots = await Promise.all(targets.slice(index, index + 20).map(target =>
      db.collection('ong_transactions').where('projectScope.id', '==', target.id).get().then(snapshot =>
        snapshot.docs.filter(doc => doc.get('projectScope.type') === target.type))));
    result.push(...snapshots.flat());
  }
  return result;
}

export async function listFinance(db: Db, scope: Scope, input: FinanceRequest) {
  await ensureScope(db, scope);
  const start = input.start ? readDate(input.start) : '';
  const end = input.end ? readDate(input.end) : '';
  if (start && end && start > end) throw new https.HttpsError('invalid-argument', 'Período inválido');
  if (input.filterType && input.filterType !== 'income' && input.filterType !== 'expense') throw new https.HttpsError('invalid-argument', 'Tipo inválido');
  const categoryId = input.filterCategory ? readIdentifier(input.filterCategory, 'Categoria') : '';
  const docs = await transactionsForScope(db, scope);
  const entries = docs.flatMap(doc => {
    const entry = ledgerEntry(doc);
    if (!entry || (start && entry.date < start) || (end && entry.date > end)
      || (input.filterType && entry.type !== input.filterType) || (categoryId && entry.categoryId !== categoryId)) return [];
    return [{ ...entry, reversed: doc.get('status') === 'cancelled' }];
  }).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const transactions = entries.filter(entry => !entry.reversed);
  const reversed = entries.filter(entry => entry.reversed);
  const incomeCents = transactions.filter(item => item.type === 'income').reduce((sum, item) => sum + item.amountCents, 0);
  const expenseCents = transactions.filter(item => item.type === 'expense').reduce((sum, item) => sum + item.amountCents, 0);
  if (!Number.isSafeInteger(incomeCents) || !Number.isSafeInteger(expenseCents) || !Number.isSafeInteger(incomeCents - expenseCents)) {
    throw new https.HttpsError('out-of-range', 'Total financeiro excede o limite suportado');
  }
  const ids = scope.type === 'project' ? [scope.id]
    : (await db.collection('projects').where('programId', '==', scope.id).select().get()).docs.map(doc => doc.id);
  const plans = ids.length ? await db.getAll(...ids.map(id => db.collection('projectExecution').doc(id))) : [];
  const values = plans.map(doc => doc.get('values.totalCents')).filter(value => Number.isSafeInteger(value));
  const planned = values.reduce((total, value) => total + value, 0);
  if (!Number.isSafeInteger(planned)) throw new https.HttpsError('out-of-range', 'Planejamento excede o limite');
  const comparison = { planned, remaining: planned - expenseCents, plans: values.length, projects: ids.length };
  return { transactions, reversed, comparison, summary: { incomeCents, expenseCents, balanceCents: incomeCents - expenseCents } };
}

function entryFields(input: FinanceRequest) {
  const type = input.type;
  if (type !== 'income' && type !== 'expense') throw new https.HttpsError('invalid-argument', 'Tipo inválido');
  const date = readDate(input.date);
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!description || description.length > 300) throw new https.HttpsError('invalid-argument', 'Informe uma descrição de até 300 caracteres');
  const amountCents = parseFixedDecimal(input.amount, 9);
  if (amountCents <= 0) throw new https.HttpsError('invalid-argument', 'O valor deve ser maior que zero');
  const categoryId = readIdentifier(input.categoryId, 'Categoria');
  return { type, date, description, amountCents, categoryId };
}

async function createTransaction(db: Db, scope: Scope, input: FinanceRequest, uid: string) {
  const { type, date, description, amountCents, categoryId } = entryFields(input);
  const scopeRef = db.collection(scope.type === 'program' ? 'institutionalPrograms' : 'projects').doc(scope.id);
  const categoryRef = db.collection('ong_categories').doc(categoryId);
  const requestId = input.requestId;
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{20,60}$/.test(requestId))) {
    throw new https.HttpsError('invalid-argument', 'Identificador de envio inválido');
  }
  const ledger = db.collection('ong_transactions');
  const ref = requestId ? ledger.doc(Buffer.from(JSON.stringify([uid, requestId])).toString('base64url')) : ledger.doc();
  await db.runTransaction(async transaction => {
    const prior = await transaction.get(ref);
    if (prior.exists) {
      if (prior.get('createdBy') === uid && prior.get('projectScope.id') === scope.id && prior.get('projectScope.type') === scope.type
        && prior.get('category.id') === categoryId && prior.get('type') === type && prior.get('amount') === amountCents / 100
        && prior.get('description') === description && prior.get('date').toDate().toISOString().slice(0, 10) === date) return;
      throw new https.HttpsError('already-exists', 'Envio já registrado com outros dados. Confira os lançamentos.');
    }
    const [scopeDoc, category] = await Promise.all([transaction.get(scopeRef), transaction.get(categoryRef)]);
    if (!scopeDoc.exists) throw new https.HttpsError('not-found', 'Programa ou projeto não encontrado');
    const data = category.data();
    if (!data || data.isActive === false || data.type !== type || typeof data.name !== 'string') {
      throw new https.HttpsError('failed-precondition', 'Categoria indisponível para este tipo de lançamento');
    }
    const now = Timestamp.now();
    transaction.create(ref, { projectScope: scope, type, amount: amountCents / 100, description,
      date: Timestamp.fromDate(new Date(`${date}T12:00:00.000Z`)), paymentMethod: 'other', status: 'approved',
      category: { id: categoryId, name: data.name, type, color: data.color || '#6B7280', icon: data.icon || '📄',
        isActive: true, createdAt: data.createdAt || now, updatedAt: data.updatedAt || now },
      createdBy: uid, createdAt: now, updatedAt: now });
    transaction.update(scopeRef, { financeRevision: FieldValue.increment(1) });
  });
  logger.info('Project finance transaction created', { uid, scopeType: scope.type, scopeId: scope.id, transactionId: ref.id });
  return { id: ref.id };
}

export const projectFinance = region('southamerica-east1').https.onCall(async (input: FinanceRequest, context) => {
  const access = await loadAccess(context);
  const action = input?.action;
  if (!['categories', 'list', 'create', 'correct', 'reverse', 'link', 'history', 'unlinked'].includes(action as string)) throw new https.HttpsError('invalid-argument', 'Operação inválida');
  const modifying = action === 'link' || action === 'correct' || action === 'reverse';
  const permission = action === 'create' ? 'create' : modifying || action === 'unlinked' ? 'update' : 'view';
  access.requireAction('ong_finance', permission, access.account.role === 'admin' || access.account.role === 'finance');
  try {
    if (action === 'categories') return await categories(access.db);
    if (action === 'unlinked') return await unlinked(access.db);
    const scope = readScope(input.scope);
    if (action === 'history') return await history(access.db, scope);
    if (modifying) return await change(access.db, scope, { ...input,
      correction: action === 'correct' ? entryFields(input) : undefined }, access.uid);
    return action === 'list' ? await listFinance(access.db, scope, input) : await createTransaction(access.db, scope, input, access.uid);
  } catch (error) {
    logger.warn('Project finance operation failed', { action, uid: access.uid, code: error instanceof https.HttpsError ? error.code : 'internal' });
    throw error;
  }
});
