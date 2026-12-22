import { FieldValue } from 'firebase-admin/firestore';
import { firestore } from 'firebase-admin';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';

type Correction = { id: string; reason: string; amount?: number; description?: string; version: number };
type LedgerEntry = firestore.QueryDocumentSnapshot | firestore.DocumentSnapshot;

function validate(input: unknown): Correction {
  const data = input as Partial<Correction> | null;
  if (!data || typeof data.id !== 'string' || !/^[\w-]{1,120}$/.test(data.id)
    || typeof data.reason !== 'string' || !data.reason.trim() || data.reason.length > 300
    || typeof data.version !== 'number' || !Number.isFinite(data.version)) {
    throw new https.HttpsError('invalid-argument', 'Informe o lançamento e o motivo da correção');
  }
  if (data.amount !== undefined && (typeof data.amount !== 'number' || !Number.isFinite(data.amount)
    || data.amount < 0.01 || data.amount > 1e9 || typeof data.description !== 'string'
    || !data.description.trim() || data.description.length > 250)) {
    throw new https.HttpsError('invalid-argument', 'Informe valor e descrição válidos');
  }
  return { id: data.id, reason: data.reason.trim(), version: data.version,
    amount: data.amount === undefined ? undefined : Math.round(data.amount * 100) / 100,
    description: data.description?.trim() };
}

function invalidTransfer(): never {
  throw new https.HttpsError('failed-precondition', 'Não foi possível associar as duas partes da transferência');
}

async function transferEntries(transaction: firestore.Transaction, db: firestore.Firestore, source: LedgerEntry) {
  const entry = source.data()!;
  if (!entry.reference) return invalidTransfer();
  const [transfers, related] = await Promise.all([
    transaction.get(db.collection('church_department_transfers').where('reference', '==', entry.reference)),
    transaction.get(source.ref.parent.where('reference', '==', entry.reference))
  ]);
  if (transfers.size !== 1 || related.size !== 2) return invalidTransfer();
  const transfer = transfers.docs[0];
  const { fromDepartmentId, toDepartmentId, amount, status } = transfer.data();
  const outgoing = related.docs.find(doc => doc.get('type') === 'transfer_out' && doc.get('departmentId') === fromDepartmentId);
  const incoming = related.docs.find(doc => doc.get('type') === 'transfer_in' && doc.get('departmentId') === toDepartmentId);
  if (!outgoing || !incoming || ![outgoing.id, incoming.id].includes(source.id)
    || ![outgoing, incoming].every(doc => doc.get('amount') === amount && doc.get('status') === status)) {
    return invalidTransfer();
  }
  return { entries: [outgoing, incoming], transfer };
}

async function applyCorrection(access: Awaited<ReturnType<typeof loadAccess>>, change: Correction) {
  const { db, uid } = access;
  const source = db.collection('church_department_transactions').doc(change.id);
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(source);
    if (!snapshot.exists) throw new https.HttpsError('not-found', 'Lançamento não encontrado');
    if (snapshot.get('status') === 'cancelled' && change.amount === undefined) return;
    if (!['approved', 'pending'].includes(snapshot.get('status'))
      || snapshot.get('updatedAt')?.toDate().getTime() !== change.version) {
      throw new https.HttpsError('failed-precondition', 'O lançamento mudou. Atualize o histórico e tente novamente');
    }

    const linked = ['transfer_in', 'transfer_out'].includes(snapshot.get('type'))
      ? await transferEntries(transaction, db, snapshot) : { entries: [snapshot], transfer: undefined };
    const departments = await Promise.all(linked.entries.map(entry => transaction.get(
      db.collection('church_departments').doc(entry.get('departmentId'))
    )));
    const replacement = change.amount === undefined ? { status: 'cancelled' }
      : { amount: change.amount, description: change.description };
    const updatedAt = FieldValue.serverTimestamp();

    linked.entries.forEach((entry, index) => {
      updateDepartmentBalance(transaction, departments[index], entry, change.amount ?? 0, updatedAt);
      transaction.update(entry.ref, { ...replacement, updatedAt });
    });
    if (linked.transfer) transaction.update(linked.transfer.ref, { ...replacement, updatedAt });

    transaction.create(db.collection('departmentTransactionCorrections').doc(), {
      transactionIds: linked.entries.map(entry => entry.id), userId: uid, reason: change.reason,
      before: snapshot.get('amount'), previousDescription: snapshot.get('description') ?? '',
      after: change.amount ?? 0, action: change.amount === undefined ? 'cancel' : 'edit', createdAt: updatedAt
    });
  });
}

function updateDepartmentBalance(transaction: firestore.Transaction, department: firestore.DocumentSnapshot,
  entry: LedgerEntry, newAmount: number, updatedAt: FieldValue) {
  if (!department.exists) throw new https.HttpsError('failed-precondition', 'Caixa não encontrado');
  if (entry.get('status') !== 'approved') return;
  const sign = ['deposit', 'transfer_in'].includes(entry.get('type')) ? 1 : -1;
  const currentBalance = department.get('currentBalance');
  const previous = entry.get('amount');
  if (!Number.isFinite(currentBalance) || !Number.isFinite(previous)) {
    throw new https.HttpsError('failed-precondition', 'O saldo do caixa precisa ser conferido');
  }
  const cents = Math.round(currentBalance * 100) + sign * (Math.round(newAmount * 100) - Math.round(previous * 100));
  if (cents < 0) throw new https.HttpsError('failed-precondition', 'A correção deixaria o caixa com saldo negativo');
  transaction.update(department.ref, { currentBalance: cents / 100, updatedAt });
}

export const correctDepartmentTransaction = region('southamerica-east1').https.onCall(async (input: unknown, context) => {
  const change = validate(input);
  const access = await loadAccess(context);
  access.requireAction('finance', change.amount === undefined ? 'delete' : 'update',
    ['admin', 'finance'].includes(access.account.role));
  await applyCorrection(access, change);
  logger.info('Department transaction corrected', { uid: access.uid, transactionId: change.id, cancel: change.amount === undefined });
  return { ok: true };
});

