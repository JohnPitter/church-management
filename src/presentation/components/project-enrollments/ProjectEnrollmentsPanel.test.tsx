import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProjectEnrollmentsPanel } from './ProjectEnrollmentsPanel';

const mockCall = jest.fn();
jest.mock('firebase/functions', () => ({ httpsCallable: () => mockCall }));
jest.mock('../../../config/firebase', () => ({ functions: {} }));
jest.mock('../ConfirmDialog', () => ({ useConfirmDialog: () => ({ confirm: async () => true }) }));

const person = { familyId: 'f1', personId: 'filho', name: 'Ana' };
const details = { person, options: [], family: { responsavel: 'João', situacaoFamiliar: 'casado', rendaFamiliar: 2000,
  escolaridade: '', necessidades: [],
  tipoMoradia: 'alugada', quantidadeComodos: 3, possuiCadUnico: true, qualBeneficio: 'Bolsa Família',
  familiares: [{ nome: 'Ana', parentesco: 'filho' }] }, history: [] };

beforeEach(() => mockCall.mockReset());

it('busca familiar, consulta ficha e matricula no projeto', async () => {
  let enrolled = false;
  mockCall.mockImplementation(async ({ action, projectId }) => {
    if (action === 'search') return { data: { people: [person], truncated: false } };
    if (action === 'list' && !projectId) return { data: { documents: [], kinds: ['Outro'], canDelete: false } };
    if (action === 'details') return { data: details };
    if (action === 'enroll') { enrolled = true; return { data: { success: true } }; }
    return { data: { enrollments: enrolled ? [{ ...person, status: 'active', periods: [{ startedAt: '2027-01-01T00:00:00Z', endedAt: null }] }] : [] } };
  });
  render(<ProjectEnrollmentsPanel projectId="p1" canEdit canRepair onChanged={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Buscar Assistido'), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Ana' }));
  expect(await screen.findByText(/Responsável familiar: João/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Matricular participante' }));
  expect(await screen.findByText('Matrícula realizada.')).toBeInTheDocument();
  await waitFor(() => expect(mockCall).toHaveBeenCalledWith({ action: 'enroll', projectId: 'p1', familyId: 'f1', personId: 'filho' }));
  expect(screen.getByText('Ativa')).toBeInTheDocument();
});

it('permite corrigir identificação ausente antes de selecionar o familiar', async () => {
  let repaired = false;
  mockCall.mockImplementation(async ({ action }) => {
    if (action === 'search') return { data: { people: repaired ? [person] : [],
      issues: repaired ? [] : [{ familyId: 'f1', name: 'Ana', familyName: 'João' }], truncated: false } };
    if (action === 'repair') { repaired = true; return { data: { updated: 1 } }; }
    return { data: { enrollments: [] } };
  });
  render(<ProjectEnrollmentsPanel projectId="p1" canEdit canRepair onChanged={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Buscar Assistido'), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Corrigir identificações' }));
  expect(await screen.findByRole('button', { name: 'Ana' })).toBeInTheDocument();
  expect(mockCall).toHaveBeenCalledWith({ action: 'repair', projectId: 'p1', familyId: 'f1' });
});

it('mantém consulta, documentos e desligamento de quem saiu da ficha, sem nova matrícula', async () => {
  const removed = { ...person, removed: true };
  mockCall.mockImplementation(async ({ action, projectId }) => {
    if (action === 'list' && !projectId) return { data: { documents: [{ id: 'd1', name: 'rg.pdf', kind: 'Outro' }], kinds: ['Outro'], canDelete: false } };
    if (action === 'details') return { data: { ...details, person: removed } };
    if (action === 'withdraw') return { data: { success: true } };
    return { data: { enrollments: [{ ...removed, status: 'active', periods: [{ startedAt: '2027-01-01T00:00:00Z', endedAt: null }] }] } };
  });
  render(<ProjectEnrollmentsPanel projectId="p1" canEdit canRepair onChanged={jest.fn()} />);
  expect(await screen.findByText('Não consta mais na ficha')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver ficha' }));
  expect(await screen.findByRole('note')).toHaveTextContent('não consta mais na ficha');
  expect(await screen.findByRole('button', { name: 'Baixar rg.pdf' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Anexar' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Matricular participante' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Desligar' }));
  expect(await screen.findByText('Participante desligado.')).toBeInTheDocument();
});
