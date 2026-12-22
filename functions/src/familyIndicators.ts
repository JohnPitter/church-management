import { normalizeText, readBenefits } from './benefits';
import { Indicator, isolated, minimumGroup, suppress } from './smallGroups';

type Family = Record<string, any>;
type Option = readonly [id: string, label: string];
interface Dimension { title: string; options: readonly Option[]; pick: (family: Family) => unknown; unknownKey?: string }
export interface Breakdown { title: string; base: string; total: number | null; items: Indicator[] }
export interface Profile { label: string; families: number | null; items: { label: string; unit: string; value: number | null }[] }

const unknown: Option = ['', 'Não informado'];
const situations: Option[] = [['casado', 'Casada'], ['solteiro', 'Solteira'], ['divorciado', 'Divorciada'],
  ['viuvo', 'Viúva'], ['uniao_estavel', 'União estável'], unknown];
const education: Option[] = [['analfabeto', 'Não alfabetizado'], ['fundamental_incompleto', 'Fundamental incompleto'],
  ['fundamental_completo', 'Fundamental completo'], ['medio_incompleto', 'Médio incompleto'], ['medio_completo', 'Médio completo'],
  ['superior_incompleto', 'Superior incompleto'], ['superior_completo', 'Superior completo'], ['pos_graduacao', 'Pós-graduação'], unknown];
const needs: Option[] = [['alimentacao', 'Alimentação'], ['medicamento', 'Medicamento'], ['vestuario', 'Vestuário'], ['moradia', 'Moradia'],
  ['emprego', 'Emprego'], ['educacao', 'Educação'], ['saude', 'Saúde'], ['transporte', 'Transporte'], ['documentacao', 'Documentação'],
  ['juridico', 'Jurídico'], ['psicologico', 'Psicológico'], ['espiritual', 'Espiritual'], ['outros', 'Outros']];
const visitTypes: Option[] = [['cesta_basica', 'Cesta básica'], ['donativos', 'Donativos'], ['medicamento', 'Medicamento'],
  ['vestuario', 'Vestuário'], ['orientacao', 'Orientação'], ['encaminhamento_medico', 'Encaminhamento médico'],
  ['encaminhamento_juridico', 'Encaminhamento jurídico'], ['aconselhamento_espiritual', 'Aconselhamento espiritual'],
  ['auxilio_financeiro', 'Auxílio financeiro'], ['documentacao', 'Documentação'], ['outro', 'Outros']];
// O texto da profissão nunca sai daqui: só o grupo da primeira expressão reconhecida.
const occupations: [label: string, pattern: RegExp][] = [
  ['Sem ocupação', /desempreg|sem (trabalho|emprego|ocupacao|profissao)|nao trabalha/],
  ['Trabalho no próprio lar', /\bdo lar\b|dona de casa/],
  ['Aposentadoria ou pensão', /aposentad|pensionista/],
  ['Estudante', /estudante|aprendiz|estagiari/],
  ['Limpeza e serviços domésticos', /diarista|faxin|domestic|limpeza|servicos gerais|passadeira|lavadeira|baba\b|cuidador/],
  ['Construção e manutenção', /pedreir|pintor|eletric|encanador|servente|marceneir|carpinteir|serralheir|mecanic|manutencao|construcao/],
  ['Alimentação', /cozinh|garcom|garconete|padeir|confeit|salgad|merend|copeir|churrasq/],
  ['Comércio e atendimento', /vend|comerci|caixa|balconista|atendente|repositor|ambulante|feirante|lojista/],
  ['Transporte e entregas', /motorista|motoboy|entregador|taxista|cobrador|ajudante de carga/],
  ['Beleza e costura', /cabeleir|manicure|barbeir|esteticista|costur|artesa/],
  ['Educação e saúde', /profess|educador|pedagog|enferm|agente de saude|monitor/],
  ['Segurança e portaria', /vigia|vigilante|seguranca|porteir|zelador/],
  ['Administração e escritório', /administra|auxiliar de escritorio|secretari|recepcion|contab|escritorio/]
];

const members = (family: Family) => 1 + (Array.isArray(family.familiares) ? family.familiares.length : 0);
const rooms = (family: Family) => family.quantidadeComodos > 0 ? Number(family.quantidadeComodos) : 0;
const income = (family: Family) => Number.isFinite(family.rendaFamiliar) && family.rendaFamiliar >= 0 ? family.rendaFamiliar as number : null;
const list = (value: unknown) => Array.isArray(value) ? value : [];
const yesNo = (value: unknown) => value === true ? 'sim' : value === false ? 'nao' : '';
const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

function occupation(family: Family) {
  const text = normalizeText(family.profissao);
  if (!text.replace(/[^a-z]/g, '') || /^(nao informad|n\/?a$)/.test(text)) return '';
  return occupations.find(([, pattern]) => pattern.test(text))?.[0] || 'outras';
}

const situation: Dimension = { title: 'Situação familiar', options: situations, pick: f => f.situacaoFamiliar };
const compared: Dimension[] = [
  { title: 'Moradia', options: [['alugada', 'Alugada'], ['propria', 'Própria'], unknown], pick: f => f.tipoMoradia },
  { title: 'Cadastro Único', options: [['sim', 'Com cadastro'], ['nao', 'Sem cadastro'], unknown], pick: f => yesNo(f.possuiCadUnico) },
  { title: 'Programas sociais', options: [['sim', 'Famílias beneficiárias'], ['nao', 'Não recebem benefício'], unknown],
    pick: f => readBenefits(f.qualBeneficio).status }
];
const sizes: Dimension = { title: 'Integrantes por família', pick: f => String(Math.min(5, members(f))),
  options: [['1', '1 pessoa'], ['2', '2 pessoas'], ['3', '3 pessoas'], ['4', '4 pessoas'], ['5', '5 ou mais']] };
const dimensions: Dimension[] = [situation, ...compared, sizes,
  { title: 'Renda declarada', options: [['zero', 'Sem renda'], ['positiva', 'Com renda'], unknown],
    pick: f => income(f) === null ? '' : income(f) ? 'positiva' : 'zero' },
  { title: 'Cômodos', options: [['3', 'Até três cômodos'], ['4', 'Quatro ou mais'], unknown], pick: f => rooms(f) && (rooms(f) <= 3 ? '3' : '4') },
  { title: 'Pessoas por cômodo', options: [['ate', 'Até duas'], ['mais', 'Mais de duas'], unknown], unknownKey: 'Cômodos:',
    pick: f => rooms(f) && (members(f) > 2 * rooms(f) ? 'mais' : 'ate') },
  { title: 'Escolaridade do responsável', options: education, pick: f => f.escolaridade },
  { title: 'Ocupação do responsável', pick: occupation,
    options: [...occupations.map(([label]) => [label, label] as const), ['outras', 'Outras ocupações'], unknown] }
];

const key = (dimension: Dimension, id: string) => id || !dimension.unknownKey ? dimension.title + ':' + id : dimension.unknownKey;
function choice({ options, pick }: Dimension, family: Family) {
  const id = pick(family);
  return options.some(option => option[0] === id) ? id as string : '';
}

function partitions(families: Family[]) {
  const counts: Record<string, number> = {};
  const lines = dimensions.map(dimension => ({ keys: dimension.options.map(([id]) => key(dimension, id)) }));
  for (const dimension of dimensions) {
    for (const [id] of dimension.options) counts[key(dimension, id)] = families.filter(f => choice(dimension, f) === id).length;
  }
  return { counts, hidden: suppress(counts, lines) };
}

// Com tamanhos omitidos, a média sai em passos de meia pessoa para não permitir recalcular as contagens.
function averageSize(families: Family[], hidden: Set<string>) {
  const steps = sizes.options.some(([id]) => hidden.has(key(sizes, id))) ? 2 : 10;
  return Math.round(steps * average(families.map(members))) / steps;
}

function comparison(families: Family[], marginal: ReturnType<typeof partitions>): Profile[] {
  const counts = { ...marginal.counts };
  const forced = [...marginal.hidden];
  const lines: Parameters<typeof suppress>[1] = [];
  const groups = situations.map(([id, label]) => ({ id, label, row: key(situation, id), families: families.filter(f => choice(situation, f) === id) }));
  const incomes = (rows: Family[]) => rows.map(income).filter((n): n is number => n !== null);
  counts.renda = incomes(families).length;
  for (const group of groups) {
    counts[group.row + '|renda'] = incomes(group.families).length;
    if (marginal.hidden.has(group.row)) forced.push(group.row + '|renda');
    for (const dimension of compared) {
      const keys = dimension.options.map(([id]) => group.row + '|' + key(dimension, id));
      dimension.options.forEach(([id], index) => { counts[keys[index]] = group.families.filter(f => choice(dimension, f) === id).length; });
      if (marginal.hidden.has(group.row)) forced.push(...keys);
      lines.push({ keys, total: group.row });
    }
  }
  for (const total of ['renda', ...compared.flatMap(dimension => dimension.options.map(([id]) => key(dimension, id)))]) {
    lines.push({ keys: groups.map(group => group.row + '|' + total), total });
  }
  const hidden = suppress(counts, lines, forced);
  return groups.filter(group => group.families.length).map(({ row, label, families: rows }) => {
    if (hidden.has(row)) return { label, families: null, items: [] };
    const declared = hidden.has(row + '|renda') || counts[row + '|renda'] < minimumGroup ? null : Math.round(average(incomes(rows)));
    return { label, families: rows.length, items: [
      { label: 'Renda média declarada', unit: 'R$', value: declared },
      { label: 'Tamanho médio da família', unit: 'pessoas', value: averageSize(rows, marginal.hidden) },
      ...compared.flatMap(dimension => dimension.options.map(([id, name]) => {
        const cell = row + '|' + key(dimension, id);
        return { label: dimension.title + ' · ' + name, unit: 'famílias', value: hidden.has(cell) ? null : counts[cell] };
      }))
    ] };
  });
}

function benefits(families: Family[], beneficiaries: number | null): Indicator[] {
  const names = ['Bolsa Família', 'BPC', 'Auxílio Gás', 'Auxílio Brasil', 'Tarifa Social', 'LOAS'];
  const texts = families.map(f => readBenefits(f.qualBeneficio)).filter(item => item.status === 'sim').map(item => item.text);
  const show = (value: number) => value && (beneficiaries === null || isolated(value, families.length) === null) ? null
    : value ? isolated(value, texts.length) : 0;
  return [...names.map(label => ({ label, value: show(texts.filter(text => text.includes(normalizeText(label))).length) })),
    { label: 'Outros benefícios', value: show(texts.filter(text => !names.some(name => text.includes(normalizeText(name)))).length) }];
}

const month = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' });
function toDate(value: any): Date | null {
  const date = typeof value?.toDate === 'function' ? value.toDate() : value instanceof Date ? value : typeof value === 'string' ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

function visitTotals(families: Family[], names: readonly Option[], pick: (visit: Family) => string): Indicator[] {
  const totals: Record<string, number> = Object.fromEntries(names.map(([id]) => [id, 0]));
  const served = new Map<string, Set<number>>();
  families.forEach((family, index) => {
    for (const visit of list(family.atendimentos).filter(Boolean)) {
      const id = pick(visit);
      totals[id]++;
      served.set(id, (served.get(id) || new Set()).add(index));
    }
  });
  const few = names.map(([id]) => id).filter(id => served.has(id) && served.get(id)!.size < minimumGroup);
  const hidden = suppress(totals, [{ keys: names.map(([id]) => id) }], few);
  return names.map(([id, label]) => ({ label, value: hidden.has(id) ? null : totals[id] }));
}

function visits(families: Family[], today: Date): Breakdown[] {
  const served = families.filter(f => list(f.atendimentos).some(Boolean));
  const type = (visit: Family) => visitTypes.some(([id]) => id === visit.tipo) ? visit.tipo as string : 'outro';
  const byFamily = visitTypes.map(([id, label]) => ({ label,
    value: isolated(families.filter(f => list(f.atendimentos).some(v => v && type(v) === id)).length, families.length) }));
  const total = served.reduce((sum, family) => sum + list(family.atendimentos).filter(Boolean).length, 0);
  const few = served.length > 0 && served.length < minimumGroup;
  const dates = served.flatMap(f => list(f.atendimentos).map(v => toDate(v?.data))).filter((d): d is Date => d !== null && d <= today);
  const current = month.format(today);
  const oldest = dates.length ? month.format(new Date(Math.min(...dates.map(Number)))) : current;
  const months: Option[] = [];
  for (let i = 23; i >= 0; i--) {
    const [year, number] = current.split('-').map(Number);
    const id = new Date(Date.UTC(year, number - 1 - i, 1)).toISOString().slice(0, 7);
    if (id >= oldest) months.push([id, id.slice(5) + '/' + id.slice(0, 4)]);
  }
  const first = months[0][0];
  const period = (visit: Family) => {
    const date = toDate(visit.data);
    if (!date || date > today) return '';
    const id = month.format(date);
    return id < first ? 'antes' : id;
  };
  const periods: Option[] = [...(oldest < first ? [['antes', 'Meses anteriores'] as const] : []), ...months, ['', 'Sem data válida']];
  const none = isolated(families.length - served.length, families.length);
  return [
    { title: 'Famílias por tipo de atendimento', base: 'famílias', total: families.length,
      items: [...byFamily, { label: 'Sem atendimento registrado', value: none }] },
    { title: 'Total de atendimentos por tipo', base: 'atendimentos', total: few ? null : total,
      items: few ? [] : visitTotals(served, visitTypes, type) },
    { title: 'Atendimentos por mês', base: 'atendimentos', total: few ? null : total, items: few ? [] : visitTotals(served, periods, period) }
  ];
}

export function familyIndicators(families: Family[], today = new Date()) {
  if (families.length < minimumGroup) return { averages: [], breakdowns: [], profiles: [] };
  const marginal = partitions(families);
  const total = families.length;
  const incomes = families.map(income).filter((n): n is number => n !== null);
  const value = (dimension: Dimension, id: string) => marginal.hidden.has(key(dimension, id)) ? null : marginal.counts[key(dimension, id)];
  const breakdowns: Breakdown[] = dimensions.map(dimension => ({ title: dimension.title, base: 'famílias', total,
    items: dimension.options.map(([id, label]) => ({ label, value: value(dimension, id) })) }));
  const received = value(compared[2], 'sim');
  const informed = families.map(f => new Set(list(f.necessidades)));
  breakdowns.push(
    { title: 'Benefícios recebidos', base: 'famílias', total, items: benefits(families, received) },
    { title: 'Necessidades e vulnerabilidades', base: 'famílias', total, items: [
      ...needs.map(([id, label]) => ({ label, value: isolated(informed.filter(set => set.has(id)).length, total) })),
      { label: 'Não informado', value: isolated(informed.filter(set => !set.size).length, total) }] },
    ...visits(families, today)
  );
  return { averages: [
    { label: 'Renda média declarada (R$)', value: incomes.length < minimumGroup ? null : Math.round(average(incomes)) },
    { label: 'Tamanho médio da família', value: averageSize(families, marginal.hidden) }
  ] as Indicator[], breakdowns, profiles: comparison(families, marginal) };
}

const ageRanges: Option[] = [['11', '0 a 11'], ['17', '12 a 17'], ['29', '18 a 29'], ['59', '30 a 59'], ['120', '60 ou mais'], unknown];
export function ageIndicators(births: unknown[], today = new Date()): Breakdown[] {
  if (births.length < minimumGroup) return [];
  const counts: Record<string, number> = Object.fromEntries(ageRanges.map(([id]) => [id, 0]));
  for (const birth of births) {
    const date = toDate(birth);
    const age = date ? today.getUTCFullYear() - date.getUTCFullYear()
      - Number(today.toISOString().slice(5, 10) < date.toISOString().slice(5, 10)) : -1;
    counts[ageRanges.find(([id]) => id && age >= 0 && age <= Number(id))?.[0] || '']++;
  }
  const hidden = suppress(counts, [{ keys: ageRanges.map(([id]) => id) }]);
  return [{ title: 'Faixa etária dos participantes', base: 'participantes', total: births.length,
    items: ageRanges.map(([id, label]) => ({ label, value: hidden.has(id) ? null : counts[id] })) }];
}
