const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const admin = require('firebase-admin');

const project = 'demo-finance';
admin.initializeApp({ projectId: project, storageBucket: `${project}.appspot.com` });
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
  return user.idToken;
}

async function call(name, data, token) {
  const response = await fetch(base + name, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ data }) });
  return { status: response.status, body: await response.json() };
}

async function main() {
  const [administrator, member] = await Promise.all([account('admin'), account('member')]);
  await db.doc('institutionalPrograms/program').set({ name: 'Programa' });
  await db.doc('projects/project').set({ name: 'Projeto', programId: 'program' });
  await db.doc('projects/other').set({ name: 'Outro' });
  await db.doc('ong_categories/income').set({ name: 'Receita', type: 'income', isActive: true });
  await db.doc('ong_categories/expense').set({ name: 'Despesa', type: 'expense', isActive: true });
  const direct = { action: 'create', requestId: randomUUID(), scope: { type: 'program', id: 'program' }, date: '2027-02-01',
    type: 'income', categoryId: 'income', description: 'Recebimento', amount: '100.00' };
  const expense = { ...direct, requestId: randomUUID(), scope: { type: 'project', id: 'project' }, date: '2027-02-02',
    type: 'expense', categoryId: 'expense', description: 'Material', amount: '30.01' };
  assert.equal((await call('projectFinance', direct, member)).status, 403);
  assert.equal((await call('projectFinance', { ...direct, amount: '-1' }, administrator)).status, 400);
  assert.equal((await call('projectFinance', { ...direct, categoryId: 'expense' }, administrator)).status, 400);
  assert.equal((await call('projectFinance', direct, administrator)).status, 200);
  const created = await call('projectFinance', expense, administrator);
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const transactionId = created.body.result.id;
  assert.equal((await call('projectFinance', expense, administrator)).body.result.id, transactionId);
  assert.equal((await call('projectFinance', { ...expense, amount: '99' }, administrator)).status, 409);
  await call('projectFinance', { ...expense, requestId: randomUUID(), scope: { type: 'project', id: 'other' } }, administrator);
  const consolidated = await call('projectFinance', { action: 'list', scope: direct.scope }, administrator);
  assert.deepEqual(consolidated.body.result.summary, { incomeCents: 10000, expenseCents: 3001, balanceCents: 6999 });
  assert.equal(consolidated.body.result.transactions.length, 2);
  const filtered = await call('projectFinance', { action: 'list', scope: direct.scope, filterType: 'expense' }, administrator);
  assert.equal(filtered.body.result.transactions.length, 1);
  assert.equal((await call('deleteProject', { projectId: 'project' }, administrator)).status, 400);
  const directWrite = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/ong_transactions/${transactionId}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${administrator}` }
  });
  assert.equal(directWrite.status, 403);
  const content = Buffer.from('%PDF-1.4\ncomprovante\n%%EOF');
  const upload = { action: 'upload', transactionId, name: 'nota.pdf', contentType: 'application/pdf', data: content.toString('base64') };
  assert.equal((await call('projectFinanceDocuments', upload, member)).status, 403);
  assert.equal((await call('projectFinanceDocuments', { ...upload, data: Buffer.from('invalido').toString('base64') }, administrator)).status, 400);
  const document = await call('projectFinanceDocuments', upload, administrator);
  assert.equal(document.status, 200, JSON.stringify(document.body));
  const documentId = document.body.result.id;
  const listed = await call('projectFinanceDocuments', { action: 'list', transactionId }, administrator);
  assert.equal(listed.body.result.documents[0].name, 'nota.pdf');
  const downloaded = await call('projectFinanceDocuments', { action: 'download', transactionId, documentId }, administrator);
  assert.deepEqual(Buffer.from(downloaded.body.result.data, 'base64'), content);
  const temporary = await call('projectFinance', { ...expense, requestId: randomUUID(), description: 'Compra cancelada', amount: '5.00' }, administrator);
  const reversedId = temporary.body.result.id;
  const evidence = await call('projectFinanceDocuments', { ...upload, transactionId: reversedId }, administrator);
  assert.equal(evidence.status, 200, JSON.stringify(evidence.body));
  const before = await call('projectFinance', { action: 'list', scope: expense.scope }, administrator);
  const { revision } = before.body.result.transactions.find(item => item.id === reversedId);
  const reverse = { action: 'reverse', id: reversedId, revision, scope: expense.scope, reason: 'Nota cancelada' };
  assert.equal((await call('projectFinance', reverse, administrator)).status, 200);
  const after = await call('projectFinance', { action: 'list', scope: direct.scope }, administrator);
  assert.deepEqual(after.body.result.summary, { incomeCents: 10000, expenseCents: 3001, balanceCents: 6999 });
  assert.equal(after.body.result.transactions.some(item => item.id === reversedId), false);
  assert.deepEqual(after.body.result.reversed.map(item => [item.id, item.reversed, item.evidenceCount]), [[reversedId, true, 1]]);
  const again = { ...reverse, revision: after.body.result.reversed[0].revision };
  assert.equal((await call('projectFinance', again, administrator)).status, 400);
  assert.equal((await call('projectFinance', { ...expense, ...again, action: 'correct' }, administrator)).status, 400);
  assert.equal((await call('projectFinanceDocuments', { ...upload, transactionId: reversedId }, administrator)).status, 400);
  const kept = await call('projectFinanceDocuments', { action: 'download', transactionId: reversedId, documentId: evidence.body.result.id }, administrator);
  assert.deepEqual(Buffer.from(kept.body.result.data, 'base64'), content);
  const financial = await account('finance');
  assert.equal((await call('projectFinance', { action: 'list', scope: direct.scope }, financial)).status, 200);
  assert.equal((await call('manageInstitutionalProgram', { action: 'create', name: 'Negado' }, financial)).status, 403);
  assert.equal((await call('projectEnrollments', { action: 'list', projectId: 'project' }, financial)).status, 403);
  const partner = await account('parceiro_it');
  const identity = await admin.auth().verifyIdToken(partner);
  await db.doc('customRoles/parceiro_it').set({ isActive: true, modules: [{ module: 'ong_reports', actions: ['view'] }] });
  await db.doc('partnerAccess/' + identity.uid).set({ scopes: [expense.scope] });
  for (const path of ['institutionalPrograms/program', 'partnerReportVersions/ong', 'ong_transactions/' + transactionId,
    'partnerAccess/' + identity.uid, 'projectRegistrations/other', 'assistidos/fam0']) {
    const response = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/${path}`,
      { headers: { Authorization: 'Bearer ' + partner } });
    assert.equal(response.status, 403, path);
  }
  const partnerCall = scope => call('fundedReports', { action: 'report', scope }, partner);
  assert.equal((await partnerCall(direct.scope)).status, 403);
  assert.equal((await partnerCall({ type: 'project', id: 'other' })).status, 403);
  assert.equal((await call('getPartnerReport', { report: 'ong' }, partner)).status, 403);
  assert.equal((await call('projectFinanceDocuments', { action: 'download', transactionId, documentId }, partner)).status, 403);
  assert.equal((await call('fundedReports', { action: 'grant', email: identity.email, scope: direct.scope }, partner)).status, 403);
  for (let i = 0; i < 10; i++) {
    const familyId = 'fam' + i;
    await db.doc('assistidos/' + familyId).set({ nome: 'NOME PRIVADO', tipoMoradia: i < 5 ? 'propria' : 'alugada',
      situacaoFamiliar: i === 1 ? 'viuvo' : 'casado', rendaFamiliar: 1000, dataNascimento: new Date(i < 5 ? 2020 : 1985, 0, 1) });
    await db.doc('projectEnrollments/' + familyId).set({ familyId, projectId: 'project', personId: 'responsavel', status: 'active' });
  }
  const restricted = await partnerCall(expense.scope);
  assert.equal(restricted.status, 200, JSON.stringify(restricted.body));
  assert.deepEqual(restricted.body.result.summary, { incomeCents: 0, expenseCents: 3001, balanceCents: -3001 });
  assert.equal(restricted.body.result.breakdowns.find(m => m.title === 'Moradia')
    .items.find(m => m.label === 'Própria').value, 5);
  // Uma única família viúva não aparece nem pode ser deduzida pela quantidade de casadas.
  assert.ok(restricted.body.result.breakdowns.find(m => m.title === 'Situação familiar').items
    .filter(m => ['Casada', 'Viúva'].includes(m.label)).every(m => m.value === null));
  assert.ok(!JSON.stringify(restricted.body).includes('NOME PRIVADO'));
  assert.ok(!JSON.stringify(restricted.body).includes('viuvo'));
  assert.ok(!JSON.stringify(restricted.body).includes('Material'));
  await db.doc('partnerAccess/' + identity.uid).update({ scopes: [] });
  assert.equal((await partnerCall(expense.scope)).status, 403);
  console.log('Gestor financeiro: consolidação, segurança e comprovantes verificados.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
