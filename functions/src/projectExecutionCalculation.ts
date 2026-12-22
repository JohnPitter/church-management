import { https } from 'firebase-functions/v1';
import { parseFixedDecimal } from './fixedDecimal';

export interface ExecutionInput {
  requested: string;
  contribution: string;
  percentages: string[];
}

export function calculateProjectExecution(input: ExecutionInput) {
  if (!input || !Array.isArray(input.percentages) || input.percentages.length !== 6) {
    throw new https.HttpsError('invalid-argument', 'Informe as seis categorias de investimento');
  }
  const requestedCents = parseFixedDecimal(input.requested, 9);
  const contributionCents = parseFixedDecimal(input.contribution, 9);
  const basisPoints = input.percentages.map(value => parseFixedDecimal(value, 3));
  if (basisPoints.some(value => value > 10000)) {
    throw new https.HttpsError('invalid-argument', 'Cada percentual deve estar entre 0 e 100');
  }
  const totalCents = requestedCents + contributionCents;
  const totalBasisPoints = basisPoints.reduce((sum, value) => sum + value, 0);
  const products = basisPoints.map(value => totalCents * value);
  const allocationCents = products.map(value => Math.floor(value / 10000));
  if (totalBasisPoints === 10000) {
    let remaining = totalCents - allocationCents.reduce((sum, value) => sum + value, 0);
    const order = products.map((value, index) => ({ index, remainder: value % 10000 }))
      .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (const item of order) {
      if (remaining-- <= 0) break;
      allocationCents[item.index]++;
    }
  }
  return { requestedCents, contributionCents, totalCents, basisPoints, totalBasisPoints, allocationCents };
}
