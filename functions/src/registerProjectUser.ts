import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { validateProjectCapacity } from './projectCapacity';
import { readIdentifier } from './projectEnrollmentHelpers';

export const registerProjectUser = region('southamerica-east1').https.onCall(async (input: { projectId?: unknown; userId?: unknown }, context) => {
  const access = await loadAccess(context);
  access.requireAction('projects', 'view', true);
  const projectId = readIdentifier(input?.projectId, 'Projeto');
  if (input.userId !== access.uid) throw new https.HttpsError('permission-denied', 'Inscrição permitida apenas para sua conta');
  const projectRef = access.db.collection('projects').doc(projectId);
  const newRegistration = access.db.collection('projectRegistrations').doc();
  const result = await access.db.runTransaction(async transaction => {
    const [project, enrollments, registrations] = await Promise.all([
      transaction.get(projectRef),
      transaction.get(access.db.collection('projectEnrollments').where('projectId', '==', projectId)),
      transaction.get(access.db.collection('projectRegistrations').where('projectId', '==', projectId))
    ]);
    if (!project.exists) throw new https.HttpsError('not-found', 'Projeto não encontrado');
    if (registrations.docs.some(record => record.get('userId') === access.uid)) {
      throw new https.HttpsError('already-exists', 'Você já está inscrito neste projeto');
    }
    const data = project.data() || {};
    const active = enrollments.docs.filter(record => record.get('status') === 'active').length;
    const registered = registrations.docs.filter(record => ['pending', 'approved'].includes(record.get('status'))).length;
    validateProjectCapacity(data, active, registered);
    const now = Timestamp.now();
    const status = data.requiresApproval ? 'pending' : 'approved';
    const userName = typeof context.auth?.token.email === 'string' ? context.auth.token.email : access.account.displayName || 'Usuário';
    const registration = { projectId, userId: access.uid, userName, status, registrationDate: now,
      notes: status === 'pending' ? 'Aguardando aprovação' : 'Aprovado automaticamente',
      ...(status === 'approved' ? { approvedBy: 'auto', approvedAt: now } : {}) };
    transaction.create(newRegistration, registration);
    transaction.update(projectRef, { participationRevision: FieldValue.increment(1) });
    return { ...registration, registrationDate: now.toDate().toISOString(),
      ...(status === 'approved' ? { approvedAt: now.toDate().toISOString() } : {}) };
  });
  logger.info('Project user registration created', { projectId, uid: access.uid });
  return { registration: { id: newRegistration.id, ...result } };
});
