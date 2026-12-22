import { firestore } from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { editableEntry } from './financeChanges';
import { readIdentifier } from './projectEnrollmentHelpers';
import { readScope } from './projectFinance';

const sources = { projects: 'projects', activities: 'atividadesONG', finance: 'ong_transactions' };
type Kind = keyof typeof sources;
interface Request { action?: unknown; kind?: unknown; scope?: unknown; items?: unknown; reason?: unknown }
const invalid = (message: string) => new https.HttpsError('invalid-argument', message);

function candidate(doc: firestore.DocumentSnapshot, kind: Kind) {
  if (!doc.exists) return null;
  const revision = doc.updateTime!.seconds + '.' + doc.updateTime!.nanoseconds;
  if (kind === 'finance') {
    const item = editableEntry(doc);
    if (!item || item.scope) return null;
    const amount = (item.amountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    return { id: doc.id, revision, label: [item.date, item.description, item.type === 'income' ? 'Entrada' : 'Saída', amount].join(' · ') };
  }
  if (doc.get('programId') || (kind === 'activities' && doc.get('projectId'))) return null;
  return { id: doc.id, revision, label: String(doc.get(kind === 'projects' ? 'name' : 'nome') || doc.id) };
}

function selection(input: Request) {
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 200) throw invalid('Selecione de 1 a 200 registros');
  const items = input.items.map(item => ({ id: readIdentifier(item?.id, 'Registro'), revision: item?.revision }));
  if (new Set(items.map(i => i.id)).size !== items.length) throw invalid('Seleção duplicada');
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!reason || reason.length > 300) throw invalid('Informe uma justificativa de até 300 caracteres');
  return { items, reason };
}

export const bulkLinks = region('southamerica-east1').https.onCall(async (input: Request, context) => {
  const { db, uid, account, requireAction } = await loadAccess(context);
  if (account.role !== 'admin') throw new https.HttpsError('permission-denied', 'Acesso administrativo necessário');
  const kind = input?.kind as Kind;
  if (typeof kind !== 'string' || !Object.hasOwnProperty.call(sources, kind)) throw invalid('Origem inválida');
  const module = { projects: 'projects', finance: 'ong_finance', activities: 'ong' }[kind];
  requireAction(module, 'view', true);
  requireAction(module, 'update', true);
  const source = db.collection(sources[kind]);
  if (input.action === 'list') {
    const snapshot = await source.get();
    return { items: snapshot.docs.map(doc => candidate(doc, kind)).filter(Boolean) };
  }
  if (input.action !== 'apply') throw invalid('Operação inválida');
  const scope = readScope(input.scope);
  if (kind === 'projects' && scope.type !== 'program') throw invalid('Escolha um programa');
  const target = db.collection(scope.type === 'program' ? 'institutionalPrograms' : 'projects').doc(scope.id);
  const { items, reason } = selection(input);
  const log = db.collection('bulkLinkHistory').doc();
  const at = Timestamp.now();
  await db.runTransaction(async tx => {
    const [destination, ...docs] = await tx.getAll(target, ...items.map(i => source.doc(i.id)));
    if (!destination.exists) throw invalid('Destino indisponível');
    for (const [index, doc] of docs.entries()) {
      const current = candidate(doc, kind);
      if (!current || current.revision !== items[index].revision) {
        throw new https.HttpsError('failed-precondition', 'Seleção desatualizada. Nenhum vínculo aplicado. Recarregue a lista.');
      }
      if (kind === 'finance') {
        tx.update(doc.ref, { projectScope: scope, updatedAt: at, updatedBy: uid });
        tx.create(db.collection('projectFinanceHistory').doc(), { action: 'link', scope, reason, uid, at,
          before: editableEntry(doc), after: scope, batchId: log.id });
      } else tx.update(doc.ref, { [scope.type + 'Id']: scope.id });
    }
    tx.update(target, { linkRevision: FieldValue.increment(1) });
    tx.create(log, { uid, scope, kind, reason, at, ids: items.map(i => i.id) });
  });
  logger.info('Bulk links applied', { uid, kind, count: items.length, batchId: log.id });
  return { count: items.length };
});
