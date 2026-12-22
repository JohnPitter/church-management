const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Timestamp } = require('firebase-admin/firestore');
const { findEnrolledPerson, findFamilyPerson } = require('../lib/projectEnrollmentHelpers');
const { editableEntry, ledgerEntry } = require('../lib/financeChanges');

const doc = data => ({ id: 'x', updateTime: Timestamp.now(), data: () => data, get: field => data[field] });
const family = { nome: 'Responsável', familiares: [{ id: 'a', nome: 'Presente' }, { id: 'dup', nome: 'Um' }, { id: 'dup', nome: 'Dois' }] };
const enrollments = ['a', 'dup', 'saiu', 'responsavel'].map(personId => doc({ personId, name: 'Nome na matrícula' }));

test('usa a matrícula só para quem saiu da ficha', () => {
  assert.deepEqual(findEnrolledPerson('f', 'a', family, enrollments), { familyId: 'f', personId: 'a', name: 'Presente', familyName: 'Responsável', removed: false });
  assert.deepEqual(findEnrolledPerson('f', 'saiu', family, enrollments), { familyId: 'f', personId: 'saiu', name: 'Nome na matrícula', familyName: 'Responsável', removed: true });
  assert.equal(findEnrolledPerson('f', 'responsavel', {}, enrollments).removed, true);
});

test('nega quem nunca foi matriculado, identificador duplicado e nova matrícula de quem saiu', () => {
  assert.throws(() => findEnrolledPerson('f', 'estranho', family, enrollments), { code: 'not-found' });
  assert.throws(() => findEnrolledPerson('f', 'dup', family, enrollments), { code: 'not-found' });
  assert.throws(() => findFamilyPerson('f', 'saiu', family), { code: 'not-found' });
});

test('lançamento estornado é consultável, mas não editável', () => {
  const data = { status: 'cancelled', date: Timestamp.now(), type: 'expense', amount: 2, category: { id: 'c' } };
  assert.equal(ledgerEntry(doc(data)).amountCents, 200);
  assert.equal(editableEntry(doc(data)), null);
  assert.equal(editableEntry(doc({ ...data, status: 'approved' })).amountCents, 200);
  assert.equal(ledgerEntry(doc({ ...data, status: 'pending' })), null);
});
