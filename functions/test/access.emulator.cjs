const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const admin = require('firebase-admin');

const project = 'demo-rbac';
assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
admin.initializeApp({ projectId: project });
const db = admin.firestore();
const base = 'http://127.0.0.1:5001/' + project + '/southamerica-east1/';

async function account(role, options = {}) {
  const email = randomUUID() + '@example.test';
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Local-test-123!', returnSecureToken: true })
  });
  const result = await response.json();
  assert.ok(result.localId, JSON.stringify(result));
  await db.collection('users').doc(result.localId).set({ role, email, status: 'approved', ...options });
  return { ...result, email };
}

async function callable(name, data, user) {
  const response = await fetch(base + name, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(user && { Authorization: 'Bearer ' + user.idToken }) },
    body: JSON.stringify({ data })
  });
  return { status: response.status, body: await response.json() };
}

async function document(path, user, fields) {
  const response = await fetch('http://127.0.0.1:8080/v1/projects/' + project + '/databases/(default)/documents/' + path, {
    ...(fields && { method: 'PATCH', body: JSON.stringify({ fields }) }),
    headers: { 'Content-Type': 'application/json', ...(user && { Authorization: 'Bearer ' + user.idToken }) }
  });
  return response.status;
}

const string = value => ({ stringValue: value });
const grant = (module, ...actions) => ({ module, actions });

async function storageAccess(administrator, secretary) {
  const firebaseApp = require('firebase/app');
  const { connectAuthEmulator, getAuth, signInWithEmailAndPassword } = require('firebase/auth');
  const { connectStorageEmulator, getStorage, ref, uploadBytes } = require('firebase/storage');
  const app = firebaseApp.initializeApp({ apiKey: 'demo-key', projectId: project, storageBucket: project + '.appspot.com' });
  try {
    const auth = getAuth(app);
    const storage = getStorage(app);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectStorageEmulator(storage, '127.0.0.1', 9199);
    const logo = new Uint8Array([137, 80, 78, 71]);
    const upload = name => uploadBytes(ref(storage, name), logo, { contentType: 'image/png' });
    await signInWithEmailAndPassword(auth, administrator.email, 'Local-test-123!');
    await upload('church/test-logo.png');
    await upload('ong/test-logo.png');
    await signInWithEmailAndPassword(auth, secretary.email, 'Local-test-123!');
    await assert.rejects(upload('ong/secretary-logo.png'), { code: 'storage/unauthorized' });
  } finally {
    await firebaseApp.deleteApp(app);
  }
}

async function matrix() {
  const [administrator, secretary, finance, member, professional, leader, educator, coordinator, suspended] = await Promise.all([
    'admin', 'secretary', 'finance', 'member', 'professional', 'leader', 'educator', 'pedagogical_coordinator', 'admin'
  ].map((role, index) => account(role, index === 8 ? { status: 'pending' } : {})));
  const custom = db.collection('customRoles').doc('parceiros');
  const reportModules = ['assistidos_reports', 'ong_reports', 'pedagogy_ong_reports'];
  const indexedModules = [...Array.from({ length: 14 }, (_, i) => 'fixture_' + i), ...reportModules];
  await custom.set({
    isActive: true,
    modules: indexedModules.map(module => grant(module, 'view')),
    moduleActions: Object.fromEntries(indexedModules.map(module => [module, ['view']]))
  });
  const partner = await account('parceiros');
  const readonly = await account('member', { customPermissions: { granted: [grant('pedagogy', 'view'), grant('blog', 'view')] } });

  await Promise.all([
    db.doc('assistidos/familia').set({ nome: 'Informação privada', familiares: [{ nome: 'Pessoa' }], atendimentos: [{ tipo: 'visita', valorDoacao: 25 }] }),
    db.doc('profissionaisAssistencia/p1').set({ name: 'Interno' }),
    db.doc('professional_help_request_comments/c1').set({ conteudo: 'Interno' }),
    db.doc('members/membro').set({ name: 'Informação privada' }),
    db.doc('ong_transactions/t1').set({ amount: 20 }),
    db.doc('church_transactions/t1').set({ amount: 20 }),
    db.doc('fichasAcompanhamento/f1').set({ notes: 'Privado' }),
    db.doc('voluntarios/v1').set({ nome: 'Interno', status: 'ativo' }),
    db.doc('doacoesONG/d1').set({ doador: { nome: 'Doador privado' }, valor: 50, status: 'recebida', tipo: 'dinheiro' }),
    db.doc('classRosters/ong').set({ organization: 'ong', name: 'Turma ONG' }),
    db.doc('classRosters/church').set({ organization: 'church', name: 'Turma Igreja' })
  ]);

  for (const [path, user, expected] of [
    ['assistidos/familia', partner, 403], ['members/membro', partner, 403],
    ['profissionaisAssistencia/p1', partner, 403], ['professional_help_request_comments/c1', partner, 403],
    ['voluntarios/v1', partner, 403], ['voluntarios/v1', secretary, 403],
    ['ong_transactions/t1', secretary, 403], ['ong_transactions/t1', finance, 200],
    ['church_transactions/t1', finance, 200], ['church_transactions/t1', suspended, 403],
    ['church_transactions/t1', member, 403], ['fichasAcompanhamento/f1', professional, 200],
    ['fichasAcompanhamento/f1', leader, 403], ['classRosters/ong', educator, 200],
    ['classRosters/ong', coordinator, 200], ['classRosters/ong', readonly, 200],
    ['classRosters/ong', partner, 403]
  ]) assert.equal(await document(path, user), expected, path);

  assert.equal(await document('classRosters/novo', readonly, { organization: string('ong') }), 403);
  assert.equal(await document('blogPosts/novo', readonly, { title: string('Teste') }), 403);
  const timestamp = { timestampValue: new Date().toISOString() };
  const registration = {
    nome: string('Voluntário novo'), status: string('pendente'), createdBy: string(secretary.email),
    email: string('voluntario@example.test'), telefone: string('11900000000'), cpf: string('52998224725'),
    dataNascimento: timestamp, dataInicio: timestamp, createdAt: timestamp, updatedAt: timestamp,
    emergencia: { mapValue: { fields: { nome: string('Contato'), telefone: string('11900000000') } } }
  };
  assert.equal(await document('voluntarios/novo', secretary, registration), 200);
  assert.equal(await document('voluntarios/falha', secretary, { ...registration, status: string('ativo') }), 403);
  assert.equal(await document('voluntarios/novo', secretary, { nome: string('Alteração') }), 403);
  assert.equal((await callable('createUserAccount', { role: 'admin' }, secretary)).status, 403);
  assert.equal((await callable('createUserAccount', { role: 'member' }, suspended)).status, 403);
  const created = await callable('createUserAccount', {
    role: 'member', email: 'new-member@example.test', password: 'Local-test-123!', displayName: 'Novo Membro'
  }, secretary);
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal((await db.doc('users/' + created.body.result.userId).get()).get('role'), 'member');
  await storageAccess(administrator, secretary);
  assert.equal((await callable('uploadStreamThumbnail', {}, partner)).status, 403);
  assert.equal((await callable('uploadStreamThumbnail', {
    fileData: 'aGVsbG8=', fileName: 'arquivo.txt', contentType: 'text/plain'
  }, administrator)).status, 400);

  for (const report of ['assistidos', 'ong', 'pedagogia_ong']) {
    const result = await callable('getPartnerReport', { report }, partner);
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.ok(result.body.result.metrics.length > 0);
    assert.doesNotMatch(JSON.stringify(result.body), /Informação privada|Doador privado|Pessoa/);
  }
  const cached = await callable('getPartnerReport', { report: 'assistidos' }, partner);
  const reused = await callable('getPartnerReport', { report: 'assistidos' }, partner);
  assert.deepEqual(reused.body.result, cached.body.result, 'O relatório deve reaproveitar o resumo da mesma versão');
  const pedagogy = (await callable('getPartnerReport', { report: 'pedagogia_ong' }, partner)).body.result.metrics;
  assert.equal(pedagogy.find(metric => metric.label === 'Turmas cadastradas').value, 1);
  assert.equal((await callable('getPartnerReport', { report: 'pedagogia_igreja' }, partner)).status, 403);
  assert.equal((await callable('getPartnerReport', { report: 'assistidos' }, member)).status, 403);

  const signal = db.doc('partnerReportVersions/assistidos');
  for (let wait = 0; wait < 30 && !(await signal.get()).exists; wait++) {
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.equal((await signal.get()).exists, true, 'A atualização dos assistidos deve publicar o sinal do relatório');
  assert.equal(await document('partnerReportVersions/assistidos', partner), 200);
  const beforeUpdate = await callable('getPartnerReport', { report: 'assistidos' }, partner);
  await db.doc('assistidos/familia-adicional').set({ familiares: [], atendimentos: [] });
  let afterUpdate;
  for (let attempt = 0; attempt < 20; attempt++) {
    afterUpdate = await callable('getPartnerReport', { report: 'assistidos' }, partner);
    if (afterUpdate.body.result.sourceVersion !== beforeUpdate.body.result.sourceVersion) break;
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  assert.notEqual(afterUpdate.body.result.sourceVersion, beforeUpdate.body.result.sourceVersion);
  assert.equal(afterUpdate.body.result.metrics.find(item => item.label === 'Total de assistidos').value, 2);
  await db.doc('users/' + partner.localId).update({ customPermissions: {
    revoked: [grant('assistidos_reports', 'view')], revokedByModule: { assistidos_reports: ['view'] }
  } });
  assert.equal(await document('partnerReportVersions/assistidos', partner), 403);
  assert.equal((await callable('getPartnerReport', { report: 'assistidos' }, partner)).status, 403);
  await custom.update({ isActive: false });
  assert.equal((await callable('getPartnerReport', { report: 'ong' }, partner)).status, 403);

  return { administrator, finance, member };
}

async function ledger({ member, finance }) {
  const version = require('firebase-admin/firestore').Timestamp.now();
  await db.doc('church_departments/main').set({ currentBalance: 100 });
  await db.doc('church_department_transactions/deposit').set({
    type: 'deposit', departmentId: 'main', status: 'approved', amount: 100, description: 'Original', updatedAt: version
  });
  const correct = (params, user = finance) => callable('correctDepartmentTransaction', params, user);
  const edit = { id: 'deposit', version: version.toMillis(), reason: 'Conferência', amount: 75, description: 'Corrigido' };
  assert.equal((await correct(edit, member)).status, 403);
  assert.equal(await document('church_department_transactions/deposit', finance, { description: string('Alteração direta') }), 403);
  const edited = await correct(edit);
  assert.equal(edited.status, 200, JSON.stringify(edited.body));
  assert.equal((await correct(edit)).status, 400);
  assert.equal((await db.doc('church_departments/main').get()).get('currentBalance'), 75);
  const updatedAt = (await db.doc('church_department_transactions/deposit').get()).get('updatedAt');
  const cancel = { id: 'deposit', version: updatedAt.toDate().getTime(), reason: 'Lançamento duplicado' };
  assert.equal((await correct(cancel)).status, 200);
  assert.equal((await correct(cancel)).status, 200);
  assert.equal((await db.doc('church_departments/main').get()).get('currentBalance'), 0);
  assert.equal((await db.doc('church_department_transactions/deposit').get()).get('status'), 'cancelled');
  assert.equal((await db.collection('departmentTransactionCorrections').get()).size, 2);

  await db.doc('church_departments/cash-source').set({ currentBalance: 80 });
  await db.doc('church_departments/cash-target').set({ currentBalance: 20 });
  await db.doc('church_department_transfers/pair').set({
    fromDepartmentId: 'cash-source', toDepartmentId: 'cash-target', amount: 20, status: 'approved', reference: 'PAIR', updatedAt: version
  });
  await Promise.all([['out', 'cash-source'], ['in', 'cash-target']].map(([side, departmentId]) =>
    db.doc('church_department_transactions/transfer-' + side).set({
      type: 'transfer_' + side, departmentId, status: 'approved', amount: 20, reference: 'PAIR', updatedAt: version
    })));
  assert.equal((await correct({ id: 'transfer-in', version: version.toMillis(), reason: 'Estorno' })).status, 200);
  assert.equal((await db.doc('church_departments/cash-source').get()).get('currentBalance'), 100);
  assert.equal((await db.doc('church_departments/cash-target').get()).get('currentBalance'), 0);
  assert.equal((await db.doc('church_department_transactions/transfer-out').get()).get('status'), 'cancelled');
  assert.equal((await db.doc('church_department_transfers/pair').get()).get('status'), 'cancelled');
}

matrix().then(ledger).then(() => console.log('Matriz de perfis, relatórios e correções validada no Firebase Emulator.'))
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => admin.app().delete());

