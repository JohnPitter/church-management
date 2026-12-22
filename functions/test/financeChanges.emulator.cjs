const assert = require('node:assert/strict');
const admin = require('firebase-admin');
if (!process.env.FIRESTORE_EMULATOR_HOST?.startsWith('127.0.0.1:')) throw Error('Use o emulador local.');
admin.initializeApp({ projectId: 'demo-scale' });
const db = admin.firestore();
const { projectFinance } = require('../lib/projectFinance');
const scope = { type: 'project', id: 'office' };
const call = (data, uid = 'manager') => projectFinance.run({ scope, ...data }, { auth: { uid } });

async function main() {
  await db.doc('users/manager').set({ role: 'admin', status: 'approved' });
  await db.doc('users/viewer').set({ role: 'member', status: 'approved',
    customPermissions: { granted: [{ module: 'ong_finance', actions: ['view'] }] } });
  await db.doc('projects/office').set({ name: 'Oficina' });
  await db.doc('projects/other').set({ name: 'Outro' });
  await db.doc('ong_categories/food').set({ name: 'Alimentos', type: 'expense', isActive: true });
  await db.doc('ong_transactions/old').set({ amount: 2, description: 'Anterior', type: 'expense', category: { id: 'food' },
    date: new Date('2027-03-20'), status: 'approved' });
  const [item] = (await call({ action: 'unlinked' })).transactions;
  const link = { action: 'link', id: item.id, revision: item.revision, reason: 'Conferência' };
  await assert.rejects(call(link, 'viewer'), { code: 'permission-denied' });
  await call(link);
  await assert.rejects(call(link), { code: 'failed-precondition' });
  const [current] = (await call({ action: 'list' })).transactions;
  const correct = { ...link, action: 'correct', revision: current.revision, description: 'Ajustado',
    date: '2027-03-20', type: 'expense', categoryId: 'food', amount: '3.51' };
  await assert.rejects(call({ ...correct, reason: '' }), { code: 'invalid-argument' });
  await assert.rejects(call({ ...correct, scope: { type: 'project', id: 'other' } }), { code: 'failed-precondition' });
  const changes = await Promise.allSettled([call(correct), call(correct)]);
  assert.equal(changes.filter(r => r.status === 'fulfilled').length, 1);
  const listing = await call({ action: 'list', filterCategory: 'food', filterType: 'expense', start: '2027-03-01', end: '2027-03-31' });
  assert.equal(listing.summary.balanceCents, -351);
  const reverse = { ...link, action: 'reverse', revision: listing.transactions[0].revision };
  await assert.rejects(call(reverse, 'viewer'), { code: 'permission-denied' });
  await call(reverse);
  await assert.rejects(call(reverse), { code: 'failed-precondition' });
  assert.equal((await call({ action: 'list' })).summary.balanceCents, 0);
  assert.equal((await call({ action: 'history' })).events.length, 3);
  assert.equal((await call({ action: 'unlinked' })).transactions.length, 0);
  console.log('OK · autorização, vínculo, concorrência, filtros, estorno e auditoria');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
