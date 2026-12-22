import { FieldValue } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { calculateProjectExecution, ExecutionInput } from './projectExecutionCalculation';

interface ExecutionRequest { ids?: unknown; action?: unknown; projectId?: unknown; values?: ExecutionInput }

export const projectExecution = region('southamerica-east1').https.onCall(async (input: ExecutionRequest, context) => {
  const access = await loadAccess(context);
  const action = input?.action;
  if (action === 'totals') {
    const ids = input.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => typeof id !== 'string' || !id || id.includes('/'))) {
      throw new https.HttpsError('invalid-argument', 'Projetos inválidos');
    }
    if (!access.allowed('ong_finance', 'view', ['admin', 'finance'].includes(access.account.role))) return { totals: {} };
    const docs = await access.db.getAll(...ids.map(id => access.db.collection('projectExecution').doc(id)));
    return { totals: Object.fromEntries(docs.filter(doc => doc.exists).map(doc => [doc.id, doc.get('values.totalCents')])) };
  }
  if (action !== 'get' && action !== 'preview' && action !== 'save') {
    throw new https.HttpsError('invalid-argument', 'Operação inválida');
  }
  access.requireAction('ong_finance', action === 'save' ? 'update' : 'view',
    access.account.role === 'admin' || access.account.role === 'finance');
  const id = input.projectId;
  if (typeof id !== 'string' || !id || id.includes('/')) {
    throw new https.HttpsError('invalid-argument', 'Projeto inválido');
  }
  const project = access.db.collection('projects').doc(id);
  const execution = access.db.collection('projectExecution').doc(id);
  if (!(await project.get()).exists) throw new https.HttpsError('not-found', 'Projeto não encontrado');
  if (action === 'get') {
    const snapshot = await execution.get();
    return { execution: snapshot.exists ? snapshot.data()?.values : null };
  }
  const result = calculateProjectExecution(input.values as ExecutionInput);
  if (action === 'preview') return { execution: result };
  if (result.totalBasisPoints !== 10000) {
    throw new https.HttpsError('invalid-argument', 'A soma dos percentuais deve ser 100%');
  }
  await access.db.runTransaction(async transaction => {
    if (!(await transaction.get(project)).exists) throw new https.HttpsError('not-found', 'Projeto não encontrado');
    transaction.set(execution, { values: result, updatedBy: access.uid, updatedAt: FieldValue.serverTimestamp() });
  });
  logger.info('Project execution updated', { projectId: id, uid: access.uid });
  return { execution: result };
});
