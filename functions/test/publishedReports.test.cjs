const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Timestamp } = require('firebase-admin/firestore');
const { publishedReports } = require('../lib/activityPublication');

const at = day => Timestamp.fromDate(new Date(day + 'T12:00:00Z'));
const compare = { '==': (a, b) => a === b, 'array-contains': (a, b) => Boolean(a?.includes(b)),
  'array-contains-any': (a, b) => Boolean(a?.some(item => b.includes(item))) };

function memory(data) {
  const snapshot = (name, id) => {
    const value = data[name]?.[id];
    return { id, exists: value !== undefined, data: () => value, get: path => path.split('.').reduce((item, key) => item?.[key], value) };
  };
  const query = (name, filters) => ({ select: () => query(name, filters),
    where: (field, operator, expected) => query(name, [...filters, item => compare[operator](item.get(field), expected)]),
    get: async () => ({ docs: Object.keys(data[name] || {}).map(id => snapshot(name, id)).filter(item => filters.every(match => match(item))) }) });
  return { snapshot, collection: name => ({ ...query(name, []), doc: id => ({ name, id }) }),
    getAll: async (...refs) => refs.map(({ name, id }) => snapshot(name, id)) };
}

const roll = (classGroup, day, present = true) => ({ organization: 'ong', classGroup, sessionDate: at(day),
  students: Array.from({ length: 6 }, (_, i) => ({ name: 'Nome privado ' + i, present })) });
const activity = (extra) => ({ projectId: 'a', status: 'concluida', nome: 'Interno N', tipo: 'cultura', descricao: 'Interno O',
  dataInicio: at('2027-03-01'), dataFim: at('2027-03-31'), turmas: ['Música'],
  relatorio: { resultados: 'Interno R', desafios: 'Interno D', proximosPassos: 'Interno P', horasRealizadas: 4, beneficiariosAtendidos: 8 }, ...extra });

async function run(data, ids = ['um']) {
  const db = memory({ classAttendanceRolls: { r1: roll('Música', '2027-03-02'), r2: roll('Música', '2027-03-03', false), fora: roll('Música', '2027-04-03', false) }, ...data });
  return publishedReports(db, ids.map(id => db.snapshot('atividadesONG', id)), [], doc => doc.get('projectId') === 'a');
}
const frequency = report => report.pedagogy.find(item => item.label.startsWith('Frequência'))?.value;

test('sem publicação usa título neutro e as turmas, sem expor textos internos', async () => {
  const report = await run({ atividadesONG: { um: activity() } });
  const [article] = report.articles;
  assert.deepEqual([article.title, article.type, article.description, article.reviewed, article.results, article.hours, article.participants, article.start, article.end],
    ['Atividade · 01/03/2027', 'Cultura', '', false, '', 4, 8, '2027-03-01', '2027-03-31']);
  assert.equal(frequency(report), 50);
  assert.deepEqual(report.absences, { total: 6, value: 0 });
  assert.doesNotMatch(JSON.stringify(report), /Interno|privado/);
});

test('publicação antiga sem descrição revisada não expõe o texto interno', async () => {
  const report = await run({ atividadesONG: { um: activity() }, activityPublications: { um: { projectId: 'a', programId: '',
    title: 'Mostra', results: 'R', rollIds: [] } } });
  assert.deepEqual([report.articles[0].title, report.articles[0].description, report.articles[0].reviewed], ['Mostra', '', true]);
  assert.doesNotMatch(JSON.stringify(report), /Interno/);
});

test('publicação envia somente a cópia revisada, em campos separados', async () => {
  const { articles: [article] } = await run({ atividadesONG: { um: activity() }, activityPublications: { um: { projectId: 'a', programId: '',
    title: 'Mostra', description: 'O', results: 'R', challenges: 'D', nextSteps: 'P', assessment: '', rollIds: [], groups: [] } } });
  assert.deepEqual([article.title, article.description, article.reviewed, article.results, article.challenges, article.nextSteps], ['Mostra', 'O', true, 'R', 'D', 'P']);
});

test('não conta turma e data também usadas por outro vínculo', async () => {
  const other = { projectId: 'b', programId: '' };
  const claims = [
    { atividadesONG: { um: activity(), dois: activity({ ...other, dataFim: at('2027-03-02') }) } },
    { atividadesONG: { um: activity(), dois: activity({ ...other, turmas: [], dataFim: at('2027-03-02') }) }, activityPublications: { dois: { ...other, groups: ['Música'] } } },
    { atividadesONG: { um: activity() }, activityPublications: { dois: { ...other, rollIds: ['r1'] } } }
  ];
  for (const data of claims) assert.equal(frequency(await run(data)), 0);
  const cancelled = { atividadesONG: { um: activity(), dois: activity({ ...other, status: 'cancelada' }) } };
  assert.equal(frequency(await run(cancelled)), 50);
  const inside = { atividadesONG: { um: activity(), dois: activity() } };
  assert.equal(frequency(await run(inside, ['um', 'dois'])), 50);
});

test('atividade ocultada continua oculta', async () => {
  const report = await run({ atividadesONG: { um: activity() }, activityPublications: { um: { hidden: true } } });
  assert.deepEqual(report, { articles: [], pedagogy: [], absences: null });
});

test('poucos participantes chegam marcados como omitidos', async () => {
  const few = roll('Música', '2027-03-02');
  few.students = few.students.slice(0, 3);
  const report = await run({ atividadesONG: { um: activity() }, classAttendanceRolls: { few } });
  assert.equal(frequency(report), null);
  assert.deepEqual(report.absences, { total: 3, value: null });
});
