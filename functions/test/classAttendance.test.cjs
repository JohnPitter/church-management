const { test } = require('node:test');
const assert = require('node:assert/strict');
const { absenceSummary, attendanceSequences, automaticRolls } = require('../lib/classAttendance');

const roll = (day, present, group = 'Música') => ({ id: group + day, group, day,
  students: Array.from({ length: 10 }, (_, i) => ({ name: 'Aluno ' + i, present: i >= 5 || present })) });

test('três faltas consecutivas saem apenas em quantidade e respeitam grupos pequenos', () => {
  const rolls = ['2027-03-01', '2027-03-02', '2027-03-03'].map(day => roll(day, false));
  assert.deepEqual(absenceSummary(rolls), { total: 10, value: 5 });
  assert.equal(attendanceSequences(rolls).filter(item => item.away).length, 5);
  assert.deepEqual(absenceSummary([...rolls, roll('2027-03-04', true)]), { total: 10, value: 0 });
  assert.deepEqual(absenceSummary(rolls.map(item => ({ ...item, students: item.students.slice(3) }))), { total: 7, value: null });
  assert.deepEqual(absenceSummary(rolls.map(item => ({ ...item, students: item.students.slice(0, 4) }))), { total: 4, value: null });
  assert.equal(absenceSummary([]), null);
});

test('chamadas automáticas respeitam período e turma de outro vínculo', () => {
  const rolls = [roll('2027-02-28', true), roll('2027-03-01', true), roll('2027-03-10', true), roll('2027-03-10', true, 'Dança')];
  const own = [{ group: 'Música', start: '2027-03-01', end: '2027-03-31' }];
  assert.deepEqual(automaticRolls(rolls, own, []), ['Música2027-03-01', 'Música2027-03-10']);
  assert.deepEqual(automaticRolls(rolls, own, [{ group: 'Música', start: '2027-03-05', end: '2027-04-01' }]), ['Música2027-03-01']);
  assert.deepEqual(automaticRolls(rolls, [], []), []);
});
