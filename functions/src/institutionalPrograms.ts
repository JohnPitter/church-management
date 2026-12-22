import { FieldValue } from 'firebase-admin/firestore';
import { https, region } from 'firebase-functions/v1';
import { loadAccess } from './access';

interface ProgramRequest { action?: unknown; id?: unknown; name?: unknown }

export const manageInstitutionalProgram = region('southamerica-east1').https.onCall(async (input: ProgramRequest, context) => {
  const access = await loadAccess(context);
  const action = input?.action;
  if (action !== 'create' && action !== 'update' && action !== 'delete') {
    throw new https.HttpsError('invalid-argument', 'Operação inválida');
  }
  access.requireAction('projects', action, access.account.role === 'admin');
  const id = input.id;
  if (action !== 'create' && (typeof id !== 'string' || !id || id.includes('/'))) {
    throw new https.HttpsError('invalid-argument', 'Programa inválido');
  }
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (action !== 'delete' && (!name || name.length > 120)) {
    throw new https.HttpsError('invalid-argument', 'Informe um nome de até 120 caracteres');
  }
  const programs = access.db.collection('institutionalPrograms');
  const ref = action === 'create' ? programs.doc() : programs.doc(id as string);
  await access.db.runTransaction(async transaction => {
    const existing = await transaction.get(ref);
    if (action !== 'create' && !existing.exists) {
      throw new https.HttpsError('not-found', 'Programa não encontrado');
    }
    if (action === 'delete') {
      const linked = await transaction.get(access.db.collection('projects').where('programId', '==', ref.id).limit(1));
      if (!linked.empty) throw new https.HttpsError('failed-precondition', 'O programa possui projetos vinculados');
      const activities = await transaction.get(access.db.collection('atividadesONG').where('programId', '==', ref.id).limit(1));
      if (!activities.empty) throw new https.HttpsError('failed-precondition', 'O programa possui atividades vinculadas');
      const financial = await transaction.get(access.db.collection('ong_transactions').where('projectScope.id', '==', ref.id));
      if (financial.docs.some(item => item.get('projectScope.type') === 'program')) {
        throw new https.HttpsError('failed-precondition', 'O programa possui lançamentos financeiros vinculados');
      }
      transaction.delete(ref);
      return;
    }
    const now = FieldValue.serverTimestamp();
    if (action === 'create') transaction.create(ref, { name, createdAt: now, updatedAt: now });
    else transaction.update(ref, { name, updatedAt: now });
  });
  return { id: ref.id };
});
