const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ageIndicators, familyIndicators } = require('../lib/familyIndicators');
const { readBenefits } = require('../lib/benefits');
const { isolated, suppress } = require('../lib/smallGroups');

const today = new Date('2027-06-15T12:00:00Z');
const many = (count, data) => Array.from({ length: count }, () => ({ ...data }));
const read = (families, title) => Object.fromEntries(familyIndicators(families, today).breakdowns
  .find(item => item.title === title).items.map(item => [item.label, item.value]));

test('mostra zero e total e oculta grupos e complementos de 1 a 4', () => {
  assert.deepEqual([[0, 10], [10, 10], [5, 10], [4, 10], [6, 10], [7, 10], [3, 3]].map(args => isolated(...args)),
    [0, 10, 5, null, null, null, null]);
  assert.deepEqual(read(many(6, { tipoMoradia: 'alugada' }), 'Moradia'), { Alugada: 6, 'Própria': 0, 'Não informado': 0 });
  assert.deepEqual(familyIndicators(many(4, { tipoMoradia: 'alugada' }), today), { averages: [], breakdowns: [], profiles: [] });
});

test('dados ausentes contam como não informados', () => {
  const families = [...many(5, { possuiCadUnico: true }), ...many(6, { possuiCadUnico: false }), ...many(7, {})];
  assert.deepEqual(read(families, 'Cadastro Único'), { 'Com cadastro': 5, 'Sem cadastro': 6, 'Não informado': 7 });
  assert.equal(read(families, 'Moradia')['Não informado'], 18);
  assert.equal(read(families, 'Cômodos')['Não informado'], 18);
  assert.equal(read(families, 'Pessoas por cômodo')['Não informado'], 18);
});

test('a supressão complementar impede dedução por subtração', () => {
  assert.deepEqual([...suppress({ a: 20, b: 8, c: 3 }, [{ keys: ['a', 'b', 'c'] }])].sort(), ['b', 'c']);
  assert.deepEqual([...suppress({ a: 20, b: 8, c: 1, d: 1 }, [{ keys: ['a', 'b', 'c', 'd'] }])].sort(), ['b', 'c', 'd']);
  // Cômodos e pessoas por cômodo compartilham o não informado e precisam ocultar juntos.
  const families = [...many(10, { quantidadeComodos: 5 }), ...many(12, { quantidadeComodos: 1 }),
    ...many(2, { quantidadeComodos: 1, familiares: [{}, {}] }), ...many(6, {})];
  assert.equal(read(families, 'Pessoas por cômodo')['Mais de duas'], null);
  assert.equal(read(families, 'Pessoas por cômodo')['Não informado'], null);
  assert.equal(read(families, 'Cômodos')['Não informado'], null);
});

test('classifica o texto livre de benefícios', () => {
  const cases = {
    nao: ['não', 'Nao', 'NÃO.', 'nenhum', 'Nenhum benefício', 'não recebe', 'não recebe nada', 'n/a', 'N.A.', 'sem benefício', 'Sem benefícios',
      'não possui', 'não tem nenhum', 'benefício: nenhum', 'não recebe BPC', 'não recebe BPC nem Bolsa Família', 'BPC não', 'BPC não recebe',
      'aguardando BPC', 'Bolsa Família cancelado', 'Bolsa Família (cancelado)', 'não recebe BPC, Bolsa Família', 'nenhum, solicitou BPC'],
    sim: ['Bolsa Família', 'sim', 'BPC/LOAS', 'não recebe BPC, recebe Bolsa Família', 'não recebe BPC mas recebe Bolsa Família',
      'Recebe Bolsa Família, não tem CadÚnico', 'recebe Bolsa Família não recebe BPC', 'BPC não, Bolsa Família sim', 'ajuda do município'],
    '': [undefined, '', '  ', '-', '--', '.', 'não informado', 'não sei']
  };
  for (const [status, texts] of Object.entries(cases)) {
    for (const text of texts) assert.equal(readBenefits(text).status, status, String(text));
  }
  assert.ok(!readBenefits('não recebe BPC, recebe Bolsa Família').text.includes('bpc'));
  const families = [...many(6, { qualBeneficio: 'não recebe BPC, recebe Bolsa Família' }), ...many(7, { qualBeneficio: 'nenhum' })];
  assert.deepEqual(read(families, 'Programas sociais'), { 'Famílias beneficiárias': 6, 'Não recebem benefício': 7, 'Não informado': 0 });
  assert.equal(read(families, 'Benefícios recebidos')['Bolsa Família'], 6);
  assert.equal(read(families, 'Benefícios recebidos').BPC, 0);
});

test('agrega escolaridade, ocupação e necessidades sem expor texto livre', () => {
  const families = [...many(6, { profissao: 'Diarista', escolaridade: 'medio_completo', necessidades: ['emprego', 'saude'] }),
    ...many(5, { profissao: 'Domador de leões', escolaridade: 'superior_completo', necessidades: [] })];
  assert.equal(read(families, 'Ocupação do responsável')['Limpeza e serviços domésticos'], 6);
  assert.equal(read(families, 'Ocupação do responsável')['Outras ocupações'], 5);
  assert.equal(read(families, 'Escolaridade do responsável')['Médio completo'], 6);
  assert.equal(read(families, 'Necessidades e vulnerabilidades').Emprego, 6);
  assert.equal(read(families, 'Necessidades e vulnerabilidades')['Não informado'], 5);
  assert.doesNotMatch(JSON.stringify(familyIndicators(families, today)), /leões|Diarista/i);
});

test('arredonda o tamanho médio quando há tamanhos omitidos', () => {
  const size = families => familyIndicators(families, today).averages.find(item => item.label.startsWith('Tamanho')).value;
  assert.equal(size([...many(10, {}), ...many(5, { familiares: [{}] })]), 1.3);
  assert.equal(size([...many(10, {}), ...many(3, { familiares: [{}] })]), 1);
});

test('compara perfis familiares com supressão nas duas direções', () => {
  const families = [
    ...many(20, { situacaoFamiliar: 'casado', tipoMoradia: 'alugada', rendaFamiliar: 2000, possuiCadUnico: true, familiares: [{}] }),
    ...many(10, { situacaoFamiliar: 'solteiro', tipoMoradia: 'propria', rendaFamiliar: 1000, possuiCadUnico: true }),
    ...many(8, { situacaoFamiliar: 'solteiro', tipoMoradia: 'alugada', possuiCadUnico: true }),
    ...many(3, { situacaoFamiliar: 'viuvo', tipoMoradia: 'alugada', rendaFamiliar: 9999, possuiCadUnico: true }),
    ...many(6, { situacaoFamiliar: 'divorciado', tipoMoradia: 'propria', possuiCadUnico: true })
  ];
  const { profiles } = familyIndicators(families, today);
  const profile = label => profiles.find(item => item.label === label);
  const item = (label, name) => profile(label).items.find(entry => entry.label === name).value;
  assert.deepEqual(profile('Viúva'), { label: 'Viúva', families: null, items: [] });
  assert.deepEqual(profile('Divorciada'), { label: 'Divorciada', families: null, items: [] });
  assert.equal(profile('União estável'), undefined);
  assert.equal(profile('Casada').families, 20);
  assert.equal(item('Casada', 'Tamanho médio da família'), 2);
  // As três rendas das famílias viúvas não podem ser obtidas pela diferença entre as médias.
  assert.equal(item('Solteira', 'Renda média declarada'), null);
  assert.equal(item('Casada', 'Renda média declarada'), 2000);
  assert.equal(item('Casada', 'Moradia · Alugada'), 20);
  // Oito solteiras em moradia alugada revelariam as três viúvas e dez em moradia própria revelariam as oito.
  assert.equal(item('Solteira', 'Moradia · Alugada'), null);
  assert.equal(item('Solteira', 'Moradia · Própria'), null);
  assert.equal(item('Solteira', 'Cadastro Único · Com cadastro'), 18);
  assert.doesNotMatch(JSON.stringify(profiles), /9999/);
});

test('nenhuma linha da comparação revela célula oculta', () => {
  let seed = 7;
  const random = limit => (seed = (seed * 48271) % 2147483647) % limit;
  for (let round = 0; round < 300; round++) {
    const families = Array.from({ length: 5 + random(60) }, () => ({
      situacaoFamiliar: ['casado', 'casado', 'casado', 'solteiro', 'solteiro', 'viuvo', 'divorciado', undefined][random(8)],
      tipoMoradia: ['alugada', 'alugada', 'propria', undefined][random(4)], possuiCadUnico: [true, true, false][random(3)] }));
    const { breakdowns, profiles } = familyIndicators(families, today);
    const check = (values, total) => {
      assert.ok(values.every(value => value === null || value === 0 || value >= 5));
      const rest = total - values.reduce((sum, value) => sum + value, 0);
      const omitted = values.filter(value => value === null).length;
      assert.ok(omitted !== 1 && (!omitted || rest === 0 || rest >= 5), JSON.stringify({ values, total }));
    };
    for (const title of ['Situação familiar', 'Moradia', 'Cadastro Único']) {
      const { items, total } = breakdowns.find(item => item.title === title);
      check(items.map(item => item.value), total);
      if (title === 'Situação familiar') continue;
      for (const { families: size, items: cells } of profiles.filter(item => item.families !== null)) {
        check(cells.filter(cell => cell.label.startsWith(title)).map(cell => cell.value), size);
      }
      for (const option of items.filter(item => item.value !== null)) {
        check(profiles.map(item => item.items.find(cell => cell.label === title + ' · ' + option.label)?.value ?? null), option.value);
      }
    }
  }
});

test('atendimentos mostram famílias, totais e meses com cinco famílias distintas', () => {
  const visit = (tipo, data) => ({ tipo, data, descricao: 'relato privado' });
  const families = [
    ...many(6, { atendimentos: [visit('cesta_basica', '2027-05-10T12:00:00Z'), visit('cesta_basica', '2027-06-01T12:00:00Z')] }),
    { atendimentos: Array.from({ length: 9 }, () => visit('medicamento', '2027-04-10T12:00:00Z')) },
    ...many(5, { atendimentos: [visit('orientacao', '2027-05-20T12:00:00Z')] }), ...many(5, {})
  ];
  assert.equal(read(families, 'Famílias por tipo de atendimento')['Cesta básica'], 6);
  assert.equal(read(families, 'Famílias por tipo de atendimento')['Sem atendimento registrado'], 5);
  const totals = read(families, 'Total de atendimentos por tipo');
  assert.equal(totals['Cesta básica'], 12);
  assert.equal(totals.Medicamento, null);
  assert.equal(totals['Orientação'], null);
  const months = read(families, 'Atendimentos por mês');
  assert.deepEqual(months, { '04/2027': null, '05/2027': 11, '06/2027': null, 'Sem data válida': 0 });
  assert.doesNotMatch(JSON.stringify(familyIndicators(families, today)), /relato/);
});

test('faixa etária inclui não informados e exige cinco participantes', () => {
  const births = [...many(6, {}).map(() => '2020-01-01'), ...many(5, {}).map(() => undefined)];
  const [age] = ageIndicators(births, today);
  assert.deepEqual(age.items.map(item => item.value), [6, 0, 0, 0, 0, 5]);
  assert.deepEqual(ageIndicators(births.slice(0, 4), today), []);
});
