import { firestore, storage } from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { enrollmentId, findEnrolledPerson, findFamilyPerson, readIdentifier } from './projectEnrollmentHelpers';

interface DocumentRequest { kind?: unknown; retainUntil?: unknown; reason?: unknown; replaces?: unknown; familyId?: unknown; personId?: unknown; action?: unknown; transactionId?: unknown; documentId?: unknown; name?: unknown; contentType?: unknown; data?: unknown }
const maxBytes = 5 * 1024 * 1024;

function readFile(input: DocumentRequest) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 120 || /[\\/\x00-\x1f]/.test(name)) throw new https.HttpsError('invalid-argument', 'Nome de arquivo inválido');
  const contentType = input.contentType;
  if (contentType !== 'application/pdf' && contentType !== 'image/jpeg' && contentType !== 'image/png') {
    throw new https.HttpsError('invalid-argument', 'Use PDF, JPEG ou PNG');
  }
  if (typeof input.data !== 'string' || input.data.length > Math.ceil(maxBytes / 3) * 4 + 4
    || input.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.data)) {
    throw new https.HttpsError('invalid-argument', 'Arquivo inválido ou maior que 5 MB');
  }
  const bytes = Buffer.from(input.data, 'base64');
  if (!bytes.length || bytes.length > maxBytes) throw new https.HttpsError('invalid-argument', 'Arquivo inválido ou maior que 5 MB');
  const valid = contentType === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-'
    : contentType === 'image/jpeg' ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
      : bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!valid) throw new https.HttpsError('invalid-argument', 'O conteúdo não corresponde ao tipo informado');
  const extension = contentType === 'application/pdf' ? 'pdf' : contentType === 'image/jpeg' ? 'jpg' : 'png';
  const base = name.replace(/\.(pdf|jpe?g|png)$/i, '').replace(/[<>:"|?*\u202a-\u202e\u2066-\u2069]/g, '_');
  return { name: (base || 'arquivo') + '.' + extension, contentType, bytes };
}

async function scopedTransaction(db: firestore.Firestore, id: string) {
  const ref = db.collection('ong_transactions').doc(id);
  const doc = await ref.get();
  const scope = doc.get('projectScope');
  if (!doc.exists || !scope || !['program', 'project'].includes(scope.type)) {
    throw new https.HttpsError('not-found', 'Lançamento vinculado não encontrado');
  }
  return ref;
}

const kinds = ['CPF', 'Registro de nascimento', 'Residência', 'Autorização', 'Outro'];
function retention(input: DocumentRequest) {
  const kind = input.kind || 'Outro';
  if (typeof kind !== 'string' || !kinds.includes(kind)) throw new https.HttpsError('invalid-argument', 'Tipo de documento inválido');
  const until = input.retainUntil || '';
  if (until && (typeof until !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(until)
    || !Number.isFinite(Date.parse(until)) || new Date(until).toISOString().slice(0, 10) !== until
    || until < new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }))) {
    throw new https.HttpsError('invalid-argument', 'Prazo de guarda inválido');
  }
  return { kind, retainUntil: until };
}

async function removeFile(ref: firestore.DocumentReference, input: DocumentRequest, uid: string) {
  const id = readIdentifier(input.documentId, 'Documento');
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!reason || reason.length > 300) throw new https.HttpsError('invalid-argument', 'Informe a justificativa');
  const doc = ref.collection('evidence').doc(id);
  await ref.firestore.runTransaction(async tx => {
    const snapshot = await tx.get(doc);
    if (!snapshot.exists) throw new https.HttpsError('not-found', 'Documento não encontrado');
    const until = snapshot.get('retainUntil');
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    if (until && until >= today) throw new https.HttpsError('failed-precondition', 'Prazo de guarda em vigor');
    tx.update(doc, { deleting: true });
  });
  await storage().bucket().file(directory(ref) + '/' + ref.id + '/' + id).delete({ ignoreNotFound: true });
  const batch = ref.firestore.batch();
  batch.set(ref.collection('deletions').doc(id), { reason, uid, at: Timestamp.now() });
  batch.delete(doc);
  await batch.commit();
  logger.info('Participant file removed', { uid, documentId: id });
  return { removed: true };
}

async function listDocuments(ref: firestore.DocumentReference, canDelete = false) {
  const snapshot = await ref.collection('evidence').orderBy('createdAt', 'desc').get();
  return { canDelete, kinds, documents: snapshot.docs.map(doc => ({ id: doc.id, kind: doc.get('kind') || 'Outro',
    retainUntil: doc.get('retainUntil') || '', name: doc.get('name'),
    previous: Boolean(doc.get('replacedBy')), contentType: doc.get('contentType'), size: doc.get('size') })) };
}

interface Target { ref: firestore.DocumentReference; family?: firestore.DocumentReference; personId?: string }
function directory(ref: firestore.DocumentReference) {
  return ref.parent.id === 'participantFiles' ? 'participant-files' : 'project-finance-evidence';
}

async function uploadDocument({ ref, family, personId }: Target, input: DocumentRequest, uid: string) {
  const file = readFile(input);
  const policy = family ? retention(input) : {};
  const prior = family && input.replaces ? ref.collection('evidence').doc(readIdentifier(input.replaces, 'Documento')) : null;
  const evidence = ref.collection('evidence').doc();
  const path = `${directory(ref)}/${ref.id}/${evidence.id}`;
  const object = storage().bucket().file(path);
  await object.save(file.bytes, { resumable: false, metadata: { contentType: file.contentType } });
  try {
    await ref.firestore.runTransaction(async transaction => {
      const current = await transaction.get(family || ref);
      if (family && personId) findFamilyPerson(family.id, personId, current.data() || {});
      else if (!current.exists || !current.get('projectScope')) throw new https.HttpsError('not-found', 'Lançamento não encontrado');
      else if (current.get('status') === 'cancelled') throw new https.HttpsError('failed-precondition', 'Lançamento estornado não aceita novos comprovantes');
      if (prior) {
        const previous = await transaction.get(prior);
        if (!previous.exists || previous.get('deleting') || previous.get('replacedBy')) throw new https.HttpsError('failed-precondition', 'Recarregue os documentos antes de atualizar');
        transaction.update(prior, { replacedBy: evidence.id });
      }
      transaction.create(evidence, { ...policy, name: file.name, contentType: file.contentType, size: file.bytes.length,
        storagePath: path, createdAt: Timestamp.now(), createdBy: uid });
      if (!family) transaction.update(ref, { evidenceCount: FieldValue.increment(1) });
    });
  } catch (error) {
    await object.delete({ ignoreNotFound: true }).catch(cleanupError => logger.error('Evidence cleanup failed', { collection: ref.parent.id, cleanupError }));
    throw error;
  }
  logger.info('Private document uploaded', { collection: ref.parent.id, documentId: evidence.id, uid });
  return { id: evidence.id };
}

async function downloadDocument(ref: firestore.DocumentReference, documentId: string) {
  const doc = await ref.collection('evidence').doc(documentId).get();
  if (!doc.exists || doc.get('deleting')) throw new https.HttpsError('not-found', 'Documento não encontrado');
  const path = doc.get('storagePath');
  if (typeof path !== 'string' || path !== `${directory(ref)}/${ref.id}/${doc.id}`) {
    throw new https.HttpsError('internal', 'Documento inválido');
  }
  const [bytes] = await storage().bucket().file(path).download();
  if (bytes.length > maxBytes) throw new https.HttpsError('resource-exhausted', 'Documento excede o tamanho permitido');
  return { name: doc.get('name'), contentType: doc.get('contentType'), data: bytes.toString('base64') };
}

export const projectFinanceDocuments = region('southamerica-east1').https.onCall(async (input: DocumentRequest, context) => {
  const access = await loadAccess(context);
  const action = input?.action;
  if (action !== 'list' && action !== 'upload' && action !== 'download') throw new https.HttpsError('invalid-argument', 'Operação inválida');
  access.requireAction('ong_finance', action === 'upload' ? 'update' : 'view', access.account.role === 'admin' || access.account.role === 'finance');
  try {
    const ref = await scopedTransaction(access.db, readIdentifier(input.transactionId, 'Lançamento'));
    if (action === 'list') return await listDocuments(ref);
    if (action === 'upload') return await uploadDocument({ ref }, input, access.uid);
    return await downloadDocument(ref, readIdentifier(input.documentId, 'Documento'));
  } catch (error) {
    logger.warn('Project finance evidence operation failed', { action, uid: access.uid, code: error instanceof https.HttpsError ? error.code : 'internal' });
    throw error;
  }
});

export const participantDocuments = region('southamerica-east1').https.onCall(async (input: DocumentRequest, context) => {
  const access = await loadAccess(context);
  const action = input?.action;
  const admin = access.account.role === 'admin';
  access.requireAction('projects', 'view', admin);
  access.requireAction('assistidos', 'view', admin);
  if (action === 'upload') access.requireAction('assistidos', 'update', admin);
  const familyId = readIdentifier(input?.familyId, 'Família');
  const personId = readIdentifier(input?.personId, 'Participante');
  const family = access.db.collection('assistidos').doc(familyId);
  const ref = access.db.collection('participantFiles').doc(enrollmentId('individual', { familyId, personId }));
  try {
    const data = (await family.get()).data() || {};
    if (action === 'upload') findFamilyPerson(familyId, personId, data);
    else {
      const enrollments = await access.db.collection('projectEnrollments').where('familyId', '==', familyId).get();
      findEnrolledPerson(familyId, personId, data, enrollments.docs);
    }
    if (action === 'list') return await listDocuments(ref, access.allowed('assistidos', 'delete', admin));
    if (action === 'delete') {
      access.requireAction('assistidos', 'delete', admin);
      return await removeFile(ref, input, access.uid);
    }
    if (action === 'upload') return await uploadDocument({ ref, family, personId }, input, access.uid);
    if (action !== 'download') throw new https.HttpsError('invalid-argument', 'Operação inválida');
    const file = await downloadDocument(ref, readIdentifier(input.documentId, 'Documento'));
    logger.info('Participant document accessed', { uid: access.uid, documentId: input.documentId });
    return file;
  } catch (error) {
    logger.warn('Participant document operation failed', { uid: access.uid, code: error instanceof https.HttpsError ? error.code : 'internal' });
    throw error;
  }
});
