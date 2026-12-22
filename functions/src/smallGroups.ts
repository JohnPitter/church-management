export const minimumGroup = 5;
export interface Indicator { label: string; value: number | null }

interface Line { keys: string[]; total?: string }
type Counts = Record<string, number>;
const small = (value: number) => value > 0 && value < minimumGroup;

// Recorte isolado: oculta de 1 a 4 dentro ou fora do grupo e permite zero e o total.
export function isolated(value: number, total: number) {
  return total < minimumGroup || small(value) || small(total - value) ? null : value;
}

// Supressão complementar: nenhuma linha pode revelar por subtração uma célula ou soma oculta de 1 a 4.
export function suppress(counts: Counts, lines: Line[], forced: string[] = []) {
  const hidden = new Set([...forced, ...Object.keys(counts).filter(key => small(counts[key]))]);
  for (let changed = true; changed;) {
    changed = false;
    for (const { keys, total } of lines) {
      const omitted = keys.filter(key => hidden.has(key));
      const sum = omitted.reduce((value, key) => value + counts[key], 0);
      const unknownTotal = total !== undefined && hidden.has(total);
      const exposed = unknownTotal ? !omitted.length : omitted.length === 1 || (omitted.length > 1 && small(sum));
      if (!exposed) continue;
      const order = (key: string) => counts[key] || Number.MAX_SAFE_INTEGER;
      const [next] = keys.filter(key => !hidden.has(key)).sort((a, b) => order(a) - order(b));
      if (next === undefined) continue;
      hidden.add(next);
      changed = true;
    }
  }
  return hidden;
}
