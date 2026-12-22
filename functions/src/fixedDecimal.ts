import { https } from 'firebase-functions/v1';

export function parseFixedDecimal(value: unknown, maxWholeDigits: number): number {
  if (typeof value !== 'string' || !new RegExp(`^\\d{1,${maxWholeDigits}}(?:[.,]\\d{1,2})?$`).test(value)) {
    throw new https.HttpsError('invalid-argument', 'Informe valores válidos com até duas casas decimais');
  }
  const [whole, fraction = ''] = value.replace(',', '.').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
