const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const admin = require('firebase-admin');

const project = 'demo-programs';
admin.initializeApp({ projectId: project });
const db = admin.firestore();
const endpoint = `http://127.0.0.1:5001/${project}/southamerica-east1/manageInstitutionalProgram`;

async function account(role) {
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${randomUUID()}@example.test`, password: 'Local-test-123!', returnSecureToken: true })
  });
  const user = await response.json();
  assert.ok(user.localId, JSON.stringify(user));
  await db.doc(`users/${user.localId}`).set({ role, status: 'approved' });
  return user.idToken;
}

async function call(data, token, url = endpoint) {
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ data })
  });
  return { status: response.status, body: await response.json() };
}

async function writeProject(id, programId, token) {
  const response = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/projects/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ fields: { programId: { stringValue: programId } } })
  });
  return response.status;
}

async function writeActivity(id, fields, token) {
  const response = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/atividadesONG/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, { stringValue: value }])) })
  });
  return response.status;
}

async function main() {
  const [adminToken, memberToken] = await Promise.all([account('admin'), account('member')]);
  assert.equal((await call({ action: 'create', name: 'Negado' }, memberToken)).status, 403);
  assert.equal((await call({ action: 'create', name: '  ' }, adminToken)).status, 400);
  const created = await call({ action: 'create', name: ' Programa Social ' }, adminToken);
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const id = created.body.result.id;
  assert.equal((await db.doc(`institutionalPrograms/${id}`).get()).get('name'), 'Programa Social');
  assert.equal((await call({ action: 'update', id, name: 'Transformar' }, adminToken)).status, 200);
  assert.equal(await writeProject('invalid', 'inexistente', adminToken), 403);
  assert.equal(await writeProject('linked', id, adminToken), 200);
  assert.equal((await call({ action: 'delete', id }, adminToken)).status, 400);
  assert.equal((await db.doc(`institutionalPrograms/${id}`).get()).get('name'), 'Transformar');
  await db.doc('projects/linked').delete();
  assert.equal(await writeActivity('empty', { programId: '', projectId: '' }, adminToken), 403);
  assert.equal(await writeActivity('bad', { programId: 'inexistente', projectId: '' }, adminToken), 403);
  assert.equal(await writeActivity('activity', { programId: id, projectId: '' }, adminToken), 200);
  assert.equal(await writeActivity('activity', { programId: '', projectId: '' }, adminToken), 403);
  await db.doc('atividadesONG/legacy').set({ nome: 'Atividade antiga' });
  assert.equal(await writeActivity('legacy', { nome: 'Histórico atualizado' }, adminToken), 200);
  await db.doc('atividadesONG/legacy').delete();
  assert.equal((await call({ action: 'delete', id }, adminToken)).status, 400);
  await db.doc('atividadesONG/activity').delete();
  assert.equal((await call({ action: 'delete', id }, adminToken)).status, 200);
  assert.equal((await db.doc(`institutionalPrograms/${id}`).get()).exists, false);
  await db.doc('projects/finance').set({ name: 'Projeto financeiro' });
  const executionUrl = endpoint.replace('manageInstitutionalProgram', 'projectExecution');
  const values = { requested: '100.00', contribution: '0.01', percentages: ['50', '50', '0', '0', '0', '0'] };
  assert.equal((await call({ action: 'save', projectId: 'finance', values }, memberToken, executionUrl)).status, 403);
  assert.equal((await call({ action: 'save', projectId: 'finance', values: { ...values, percentages: ['1', '0', '0', '0', '0', '0'] } }, adminToken, executionUrl)).status, 400);
  const saved = await call({ action: 'save', projectId: 'finance', values }, adminToken, executionUrl);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.result.execution.totalCents, 10001);
  assert.deepEqual(saved.body.result.execution.allocationCents, [5001, 5000, 0, 0, 0, 0]);
  const loaded = await call({ action: 'get', projectId: 'finance' }, adminToken, executionUrl);
  assert.equal(loaded.body.result.execution.totalCents, 10001);
  const totals = token => call({ action: 'totals' }, token, executionUrl);
  assert.deepEqual((await totals(adminToken)).body.result.totals, { finance: 10001 });
  assert.deepEqual((await totals(await account('finance'))).body.result.totals, { finance: 10001 });
  assert.deepEqual((await totals(memberToken)).body.result.totals, {});
  assert.equal((await call({ action: 'preview', values }, adminToken, executionUrl)).body.result.execution.totalCents, 10001);
  assert.equal((await call({ action: 'preview', values }, memberToken, executionUrl)).status, 403);
  assert.equal((await call({ action: 'create', name: 'Negado' }, await account('secretary'))).status, 403);
  const privateResponse = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/projectExecution/finance`, {
    headers: { Authorization: `Bearer ${memberToken}` }
  });
  assert.equal(privateResponse.status, 403);
  const deleteUrl = endpoint.replace('manageInstitutionalProgram', 'deleteProject');
  await db.doc('projects/deletable').set({ name: 'Projeto vinculado' });
  assert.equal(await writeActivity('linkedActivity', { projectId: 'deletable', programId: '' }, adminToken), 200);
  assert.equal((await call({ projectId: 'deletable' }, memberToken, deleteUrl)).status, 403);
  assert.equal((await call({ projectId: 'deletable' }, adminToken, deleteUrl)).status, 400);
  const directDelete = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/projects/deletable`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(directDelete.status, 403);
  await db.doc('atividadesONG/linkedActivity').delete();
  assert.equal((await call({ projectId: 'deletable' }, adminToken, deleteUrl)).status, 200);
  assert.equal((await db.doc('projects/deletable').get()).exists, false);
  assert.equal((await call({ projectId: 'finance' }, adminToken, deleteUrl)).status, 400);
  await db.doc('projects/registered').set({ name: 'Projeto com inscrições' });
  await db.doc('projectRegistrations/r1').set({ projectId: 'registered' });
  assert.equal((await call({ projectId: 'registered' }, adminToken, deleteUrl)).status, 400);
  assert.equal((await db.doc('projects/registered').get()).exists, true);
  console.log('Programas: criação, edição, vínculo, exclusão e permissões verificados.');
  console.log('Execução financeira: cálculo, persistência e permissões verificados.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
