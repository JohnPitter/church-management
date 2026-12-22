const assert = require('node:assert/strict');
const admin = require('firebase-admin');
if (!process.env.FIRESTORE_EMULATOR_HOST?.startsWith('127.0.0.1:')) throw Error('Use o emulador local.');
admin.initializeApp({ projectId: 'demo-scale' });
const db = admin.firestore();
const { projectEnrollments } = require('../lib/projectEnrollments');
const { fundedReports } = require('../lib/fundedReports');

async function main() {
  await db.doc('users/manager').set({ role: 'admin', status: 'approved' });
  await db.doc('users/partner').set({ role: 'parceiro_it', status: 'approved' });
  await db.doc('customRoles/parceiro_it').set({ isActive: true, modules: [{ module: 'ong_reports', actions: ['view'] }] });
  const scope = { type: 'project', id: 'p' };
  await db.doc('partnerAccess/partner').set({ scopes: [scope] });
  await db.doc('projects/p').set({ name: 'Oficina' });
  for (let page = 0; page < 25; page++) {
    const batch = db.batch();
    for (let i = 0; i < 200; i++) {
      const familyId = String(page * 200 + i);
      batch.set(db.doc('assistidos/' + familyId), { nome: 'Pessoa ' + familyId, rendaFamiliar: 1000,
        familiares: [{ id: 'child', nome: 'Criança ' + familyId }] });
      batch.set(db.doc('projectEnrollments/' + familyId), { projectId: 'p', personId: 'child', familyId, status: 'active' });
    }
    await batch.commit();
  }
  const start = Date.now();
  const search = await projectEnrollments.run({ action: 'search', search: 'crianca 4999' }, { auth: { uid: 'manager' } });
  assert.equal(search.people[0].familyId, '4999');
  const midpoint = Date.now();
  const report = await fundedReports.run({ action: 'report', scope }, { auth: { uid: 'partner' } });
  assert.equal(report.metrics.find(m => m.label === 'Participantes ativos distintos').value, 5000);
  assert.ok(!JSON.stringify(report).includes('Criança'));
  console.log({ families: 5000, searchMs: midpoint - start, reportMs: Date.now() - midpoint });
}
main().catch(error => { console.error(error); process.exitCode = 1; });
