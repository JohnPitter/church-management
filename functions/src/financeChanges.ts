import { firestore } from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { https, logger } from 'firebase-functions/v1';
import { readIdentifier } from './projectEnrollmentHelpers';
import type { FinanceRequest, Scope } from './projectFinance';

type Db = firestore.Firestore;
type Snapshot = firestore.DocumentSnapshot;
export function ledgerEntry(doc: Snapshot) {
  const data = doc.data();
  if (!data || !['approved', 'cancelled'].includes(data.status) || !(data.date instanceof Timestamp) || !['income', 'expense'].includes(data.type)
    || typeof data.amount !== 'number' || data.amount <= 0 || !Number.isSafeInteger(Math.round(data.amount * 100))
    || !data.category?.id) return null;
  return { id: doc.id, revision: doc.updateTime!.toMillis().toString() + '-' + doc.updateTime!.nanoseconds,
    date: data.date.toDate().toISOString().slice(0, 10), type: data.type, description: String(data.description || ''),
    categoryId: data.category.id, categoryName: String(data.category.name || ''), amountCents: Math.round(data.amount * 100),
    scope: data.projectScope || null, evidenceCount: typeof data.evidenceCount === 'number' ? data.evidenceCount : 0 };
}

export function editableEntry(doc: Snapshot) {
  return doc.get('status') === 'approved' ? ledgerEntry(doc) : null;
}

export async function unlinked(db: Db) {
  const docs = await db.collection('ong_transactions').where('status', '==', 'approved').get();
  return { transactions: docs.docs.flatMap(doc => {
    const item = editableEntry(doc);
    return item && !item.scope ? [item] : [];
  }) };
}

export async function history(db: Db, scope: Scope) {
  const docs = await db.collection('projectFinanceHistory').where('scope.id', '==', scope.id).get();
  return { events: docs.docs.filter(doc => doc.get('scope.type') === scope.type).map(doc => {
    const { action, reason, uid, at, before, after } = doc.data();
    return { id: doc.id, action, reason, uid, at: at.toDate().toISOString(), before, after };
  }).sort((a, b) => b.at.localeCompare(a.at)) };
}

export async function change(db: Db, scope: Scope, input: FinanceRequest, actor: string) {
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!reason || reason.length > 300) throw new https.HttpsError('invalid-argument', 'Informe o motivo da operação');
  const ref = db.collection('ong_transactions').doc(readIdentifier(input.id, 'Lançamento'));
  const target = db.collection(scope.type === 'program' ? 'institutionalPrograms' : 'projects').doc(scope.id);
  const action = input.action;
  await db.runTransaction(async tx => {
    const [entry, destination] = await tx.getAll(ref, target);
    const before = editableEntry(entry);
    if (!destination.exists || !before || before.revision !== input.revision) {
      throw new https.HttpsError('failed-precondition', 'Registro alterado ou indisponível. Atualize a consulta.');
    }
    const matches = before.scope?.type === scope.type && before.scope?.id === scope.id;
    if (action === 'link' ? before.scope : !matches) throw new https.HttpsError('failed-precondition', 'Vínculo incompatível');
    let patch: firestore.DocumentData;
    if (action === 'correct') {
      const fields = input.correction!;
      const category = await tx.get(db.collection('ong_categories').doc(fields.categoryId));
      if (!category.exists || category.get('isActive') === false || category.get('type') !== fields.type) {
        throw new https.HttpsError('failed-precondition', 'Categoria incompatível');
      }
      patch = { type: fields.type, amount: fields.amountCents / 100, description: fields.description,
        date: Timestamp.fromDate(new Date(fields.date + 'T12:00:00Z')), category: { ...category.data(), id: category.id } };
    } else patch = action === 'link' ? { projectScope: scope } : { status: 'cancelled' };
    const at = Timestamp.now();
    tx.update(ref, { ...patch, updatedAt: at, updatedBy: actor });
    tx.create(db.collection('projectFinanceHistory').doc(), { before, action, reason, scope, at, uid: actor,
      after: action === 'correct' ? input.correction : action === 'link' ? scope : { status: 'cancelled' } });
    tx.update(target, { financeRevision: FieldValue.increment(1) });
  });
  logger.info('Finance entry revised', { uid: actor, action, id: ref.id, scope });
  return { saved: true };
}
