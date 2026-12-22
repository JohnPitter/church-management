const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const admin = require('firebase-admin');

const project = 'demo-enrollments';
admin.initializeApp({ projectId: project });
const db = admin.firestore();
const base = `http://127.0.0.1:5001/${project}/southamerica-east1/`;

async function account(role) {
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${randomUUID()}@example.test`, password: 'Local-test-123!', returnSecureToken: true })
  });
  const user = await response.json();
  assert.ok(user.localId, JSON.stringify(user));
  await db.doc(`users/${user.localId}`).set({ role, status: 'approved' });
  return user;
}

async function call(name, data, token) {
  const response = await fetch(base + name, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ data }) });
  return { status: response.status, body: await response.json() };
}

async function main() {
  const [adminUser, memberUser] = await Promise.all([account('admin'), account('member')]);
  const adminToken = adminUser.idToken;
  const memberToken = memberUser.idToken;
  await db.doc('assistidos/f1').set({ nome: 'João Silva', situacaoFamiliar: 'casado', rendaFamiliar: 2500,
    tipoMoradia: 'alugada', quantidadeComodos: 3, possuiCadUnico: true, qualBeneficio: 'Bolsa Família',
    familiares: [{ id: 'familiar1', nome: 'Ana Silva', parentesco: 'filho' }] });
  for (const id of ['p1', 'p2']) await db.doc(`projects/${id}`).set({ name: id, status: 'active', endDate: new Date('2099-01-01') });
  const person = { projectId: 'p1', familyId: 'f1', personId: 'familiar1' };
  assert.equal((await call('projectEnrollments', { action: 'search', search: 'Ana' }, memberToken)).status, 403);
  assert.equal((await call('projectEnrollments', { action: 'search', search: 'a' }, adminToken)).status, 400);
  const search = await call('projectEnrollments', { action: 'search', search: 'joao' }, adminToken);
  assert.equal(search.body.result.people[0].name, 'João Silva');
  assert.equal(search.body.result.people[1].name, 'Ana Silva');
  const details = await call('projectEnrollments', { action: 'details', ...person }, adminToken);
  assert.equal(details.body.result.person.name, 'Ana Silva');
  assert.equal(details.body.result.family.rendaFamiliar, 2500);
  assert.equal(details.body.result.family.qualBeneficio, 'Bolsa Família');
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...person }, adminToken)).status, 200);
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...person }, adminToken)).status, 409);
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...person, projectId: 'p2' }, adminToken)).status, 200);
  const history = await call('projectEnrollments', { action: 'details', ...person }, adminToken);
  assert.equal(history.body.result.history.length, 2);
  assert.equal((await call('deleteProject', { projectId: 'p1' }, adminToken)).status, 400);
  assert.equal((await call('projectEnrollments', { action: 'withdraw', ...person }, adminToken)).status, 200);
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...person }, adminToken)).status, 200);
  const listed = await call('projectEnrollments', { action: 'list', projectId: 'p1' }, adminToken);
  assert.equal(listed.body.result.enrollments[0].periods.length, 2);
  assert.ok(listed.body.result.enrollments[0].periods[0].endedAt);
  const counts = await call('projectEnrollments', { action: 'counts', projectIds: ['p1', 'p2'] }, adminToken);
  assert.deepEqual(counts.body.result.counts.map(item => item.enrollments), [1, 1]);
  assert.equal((await call('projectEnrollments', { action: 'counts', projectIds: ['p1'] }, memberToken)).status, 403);
  assert.equal((await call('projectEnrollments', { action: 'counts', projectIds: Array(51).fill('p1') }, adminToken)).status, 400);
  const privateRead = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/projectEnrollments`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(privateRead.status, 403);
  await db.doc('assistidos/legacy').set({ nome: 'Família Antiga', familiares: [{ nome: 'Bia', parentesco: 'filho' }] });
  const beforeRepair = await call('projectEnrollments', { action: 'search', search: 'Bia' }, adminToken);
  assert.equal(beforeRepair.body.result.issues[0].name, 'Bia');
  assert.equal((await call('projectEnrollments', { action: 'repair', projectId: 'p1', familyId: 'legacy' }, memberToken)).status, 403);
  assert.equal((await call('projectEnrollments', { action: 'repair', projectId: 'p1', familyId: 'legacy' }, adminToken)).status, 200);
  const afterRepair = await call('projectEnrollments', { action: 'search', search: 'Bia' }, adminToken);
  assert.ok(afterRepair.body.result.people[0].personId);
  await db.doc('assistidos/duplicates').set({ nome: 'Família Duplicada', familiares: [{ id: 'dup', nome: 'Cris' }, { id: 'dup', nome: 'Dani' }] });
  await db.doc('projectEnrollments/ambiguous').set({ projectId: 'p1', familyId: 'duplicates', personId: 'dup', status: 'active' });
  assert.equal((await call('projectEnrollments', { action: 'repair', projectId: 'p1', familyId: 'duplicates' }, adminToken)).status, 400);
  const ambiguous = await call('projectEnrollments', { action: 'search', search: 'Cris' }, adminToken);
  assert.equal(ambiguous.body.result.people.length, 0);
  assert.equal(ambiguous.body.result.issues.length, 1);
  await db.doc('projects/full').set({ status: 'active', maxParticipants: 1, endDate: new Date('2099-01-01') });
  await db.doc('projectRegistrations/r1').set({ projectId: 'full', status: 'pending' });
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...person, projectId: 'full' }, adminToken)).status, 429);
  await db.doc('assistidos/f2').set({ nome: 'Maria', familiares: [] });
  await db.doc('projects/race').set({ status: 'active', maxParticipants: 1, endDate: new Date('2099-01-01') });
  const racing = await Promise.all([
    call('projectEnrollments', { action: 'enroll', ...person, projectId: 'race' }, adminToken),
    call('projectEnrollments', { action: 'enroll', projectId: 'race', familyId: 'f2', personId: 'responsavel' }, adminToken)
  ]);
  assert.deepEqual(racing.map(result => result.status).sort(), [200, 429]);
  await db.doc('projects/mixed').set({ status: 'active', maxParticipants: 1, endDate: new Date('2099-01-01') });
  assert.equal((await call('registerProjectUser', { projectId: 'mixed', userId: adminUser.localId }, memberToken)).status, 403);
  const mixed = await Promise.all([
    call('projectEnrollments', { action: 'enroll', ...person, projectId: 'mixed' }, adminToken),
    call('registerProjectUser', { projectId: 'mixed', userId: memberUser.localId }, memberToken)
  ]);
  assert.deepEqual(mixed.map(result => result.status).sort(), [200, 429]);
  const directCreate = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/projectRegistrations/fake`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ fields: { userId: { stringValue: memberUser.localId }, status: { stringValue: 'approved' } } })
  });
  assert.equal(directCreate.status, 403);
  await db.doc('projects/member').set({ status: 'active', requiresApproval: true, endDate: new Date('2099-01-01') });
  const registration = await call('registerProjectUser', { projectId: 'member', userId: memberUser.localId }, memberToken);
  assert.equal(registration.status, 200, JSON.stringify(registration.body));
  assert.equal(registration.body.result.registration.status, 'pending');
  const registrationId = registration.body.result.registration.id;
  const updateStatus = status => fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/projectRegistrations/${registrationId}?updateMask.fieldPaths=status`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ fields: { status: { stringValue: status } } })
  });
  assert.equal((await updateStatus('approved')).status, 403);
  assert.equal((await updateStatus('withdrawn')).status, 200);
  await db.doc('projects/left').set({ name: 'Saída', status: 'active', endDate: new Date('2099-01-01') });
  await db.doc('assistidos/left').set({ nome: 'Rosa', familiares: [{ id: 'neto', nome: 'Caio' }, { id: 'neta', nome: 'Lia' }] });
  const left = { projectId: 'left', familyId: 'left', personId: 'neto' };
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...left }, adminToken)).status, 200);
  const fileRef = db.collection('participantFiles').doc(Buffer.from(JSON.stringify(['individual', 'left', 'neto'])).toString('base64url'));
  await fileRef.collection('evidence').doc('d1').set({ name: 'rg.pdf', contentType: 'application/pdf', size: 1, createdAt: new Date() });
  await db.doc('assistidos/left').update({ familiares: [] });
  const gone = await call('projectEnrollments', { action: 'details', ...left }, adminToken);
  assert.equal(gone.status, 200, JSON.stringify(gone.body));
  assert.equal(gone.body.result.person.name, 'Caio');
  assert.equal(gone.body.result.person.removed, true);
  assert.equal(gone.body.result.history.length, 1);
  const goneList = await call('projectEnrollments', { action: 'list', projectId: 'left' }, adminToken);
  assert.deepEqual(goneList.body.result.enrollments.map(item => [item.name, item.removed]), [['Caio', true]]);
  const documents = { familyId: 'left', personId: 'neto' };
  const files = await call('participantDocuments', { action: 'list', ...documents }, adminToken);
  assert.equal(files.status, 200, JSON.stringify(files.body));
  assert.equal(files.body.result.documents[0].name, 'rg.pdf');
  assert.equal((await call('participantDocuments', { action: 'list', ...documents }, memberToken)).status, 403);
  assert.equal((await call('participantDocuments', { action: 'list', ...documents, personId: 'neta' }, adminToken)).status, 404);
  assert.equal((await call('participantDocuments', { action: 'upload', ...documents }, adminToken)).status, 404);
  assert.equal((await call('projectEnrollments', { action: 'withdraw', ...left }, adminToken)).status, 200);
  assert.equal((await call('projectEnrollments', { action: 'enroll', ...left }, adminToken)).status, 404);
  const secretary = await account('secretary');
  assert.equal((await call('projectEnrollments', { action: 'list', projectId: 'left' }, secretary.idToken)).status, 403);
  console.log('Matrículas: pesquisa, ficha, histórico, limite e permissões verificados.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
