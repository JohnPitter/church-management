import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';

export const deleteProject = region('southamerica-east1').https.onCall(async (input: { projectId?: unknown }, context) => {
  const access = await loadAccess(context);
  access.requireAction('projects', 'delete', access.account.role === 'admin');
  const id = input?.projectId;
  if (typeof id !== 'string' || !id || id.includes('/')) {
    throw new https.HttpsError('invalid-argument', 'Projeto inválido');
  }
  const project = access.db.collection('projects').doc(id);
  await access.db.runTransaction(async transaction => {
    const [record, activities, registrations, execution, enrollments, transactions] = await Promise.all([
      transaction.get(project),
      transaction.get(access.db.collection('atividadesONG').where('projectId', '==', id).limit(1)),
      transaction.get(access.db.collection('projectRegistrations').where('projectId', '==', id).limit(1)),
      transaction.get(access.db.collection('projectExecution').doc(id)),
      transaction.get(access.db.collection('projectEnrollments').where('projectId', '==', id).limit(1)),
      transaction.get(access.db.collection('ong_transactions').where('projectScope.id', '==', id))
    ]);
    if (!record.exists) throw new https.HttpsError('not-found', 'Projeto não encontrado');
    if (!activities.empty) throw new https.HttpsError('failed-precondition', 'O projeto possui atividades vinculadas');
    if (!registrations.empty) throw new https.HttpsError('failed-precondition', 'O projeto possui inscrições vinculadas');
    if (!enrollments.empty) throw new https.HttpsError('failed-precondition', 'O projeto possui matrículas vinculadas');
    if (execution.exists) throw new https.HttpsError('failed-precondition', 'O projeto possui dados de execução financeira');
    if (transactions.docs.some(item => item.get('projectScope.type') === 'project')) {
      throw new https.HttpsError('failed-precondition', 'O projeto possui lançamentos financeiros vinculados');
    }
    transaction.delete(project);
  });
  logger.info('Project deleted', { projectId: id, uid: access.uid });
  return { success: true };
});
