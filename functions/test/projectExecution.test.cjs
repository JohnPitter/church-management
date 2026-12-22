const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateProjectExecution } = require('../lib/projectExecutionCalculation');

test('calcula valor de execução e distribui centavos sem perda', () => {
  const result = calculateProjectExecution({ requested: '100.00', contribution: '0.01',
    percentages: ['16.67', '16.67', '16.67', '16.67', '16.66', '16.66'] });
  assert.equal(result.totalCents, 10001);
  assert.equal(result.totalBasisPoints, 10000);
  assert.equal(result.allocationCents.reduce((sum, value) => sum + value, 0), 10001);
  assert.deepEqual(result.allocationCents, [1668, 1667, 1667, 1667, 1666, 1666]);
});

test('rejeita valores negativos, precisão excessiva e percentual inválido', () => {
  const valid = { requested: '0', contribution: '1', percentages: ['100', '0', '0', '0', '0', '0'] };
  for (const values of [
    { ...valid, requested: '-1' }, { ...valid, contribution: '1.001' },
    { ...valid, percentages: ['100.01', '0', '0', '0', '0', '0'] },
    { ...valid, percentages: ['100'] }
  ]) assert.throws(() => calculateProjectExecution(values));
});
