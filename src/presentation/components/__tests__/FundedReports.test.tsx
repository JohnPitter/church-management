import React from 'react';
import { render, screen } from '@testing-library/react';
import { FundedReports } from '../FundedReports';

const mockCall = jest.fn();
const mockDownloads = jest.fn();
jest.mock('firebase/functions', () => ({ httpsCallable: () => mockCall }));
jest.mock('../../../config/firebase', () => ({ functions: {} }));
jest.mock('../ReportDownloads', () => ({ ReportDownloads: (props: object) => { mockDownloads(props); return null; } }));

const omitted = 'Grupo pequeno, omitido por privacidade';
const article = { title: 'Atividade · 01/03/2027', type: 'Cultura', description: '', reviewed: false, results: '', challenges: '', nextSteps: '',
  assessment: '', participants: 8, source: 'Total informado', hours: 4, start: '2027-03-01', end: '2027-03-31' };
const report = {
  retention: null, comparison: { planned: 0, remaining: 0, plans: 0, projects: 1 }, registrations: { total: 0, approved: 0, pending: 0 },
  summary: { incomeCents: 0, expenseCents: 0, balanceCents: 0 }, months: [], metrics: [{ label: 'Famílias com matrícula ativa', value: 30 }],
  averages: [{ label: 'Renda média declarada (R$)', value: null }],
  breakdowns: [{ title: 'Moradia', base: 'famílias', total: 30, items: [{ label: 'Alugada', value: 30 }, { label: 'Própria', value: 0 }] },
    { title: 'Atendimentos por mês', base: 'atendimentos', total: null, items: [] }],
  profiles: [
    { label: 'Casada', families: 20, items: [{ label: 'Renda média declarada', unit: 'R$', value: 1500 }, { label: 'Moradia · Alugada', unit: 'famílias', value: 5 }] },
    { label: 'Viúva', families: null, items: [] }
  ],
  pedagogy: [{ label: 'Frequência nas chamadas (%)', value: 82.5 }], absences: { total: 12, value: null },
  articles: [article, { ...article, title: 'Mostra', description: 'Objetivo revisado', reviewed: true, results: 'Resultado', challenges: 'Desafio', nextSteps: 'Passo' }]
};

it('mostra e exporta recortes, comparação de perfis e atividades', async () => {
  mockCall.mockImplementation(async ({ action }) => ({ data: action === 'list' ? { options: [{ type: 'project', id: 'p', name: 'Oficina' }] } : report }));
  render(<FundedReports />);
  expect(await screen.findByText('Alugada · 30')).toBeInTheDocument();
  expect(screen.getByText('Própria · 0')).toBeInTheDocument();
  expect(screen.getByText('Casada · 5 famílias (25%)')).toBeInTheDocument();
  expect(screen.getAllByText('Viúva · ' + omitted)).toHaveLength(2);
  expect(screen.getByText('Participantes com três faltas consecutivas · ' + omitted)).toBeInTheDocument();
  expect(screen.getAllByText('O detalhamento desta atividade aguarda revisão da equipe.')).toHaveLength(1);
  expect(screen.getAllByText('Cultura · 01/03/2027 a 31/03/2027 · 4 h')).toHaveLength(2);
  expect(screen.getAllByText('Objetivos e descrição')).toHaveLength(1);
  expect(screen.getByText('Desafio')).toBeInTheDocument();
  const { rows } = mockDownloads.mock.calls[0][0];
  for (const row of [['Moradia · Alugada', 30], ['Moradia · Própria', 0], ['Atendimentos por mês', omitted], ['Renda média declarada (R$)', omitted],
    ['Famílias por perfil · Viúva', omitted], ['Moradia · Alugada · Casada', '5 famílias (25%)'], ['Frequência nas chamadas (%)', 82.5],
    ['Participantes com três faltas consecutivas', omitted], ['Atividade', 'Atividade · 01/03/2027'], ['Objetivos e descrição', 'Objetivo revisado'], ['Desafios', 'Desafio'], ['Próximos passos', 'Passo']]) {
    expect(rows).toContainEqual(row);
  }
});
