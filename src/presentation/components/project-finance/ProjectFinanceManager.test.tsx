import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ProjectFinanceWorkspace } from './ProjectFinanceManager';

const mockCall = jest.fn();
const mockReport = jest.fn();
jest.mock('firebase/functions', () => ({ httpsCallable: () => mockCall }));
jest.mock('../../../config/firebase', () => ({ functions: {} }));
jest.mock('../ReportDownloads', () => ({ ReportDownloads: (props: object) => { mockReport(props); return null; } }));

const entry = (id: string, description: string, amountCents: number) => ({ id, revision: '1', date: '2027-02-02', type: 'expense',
  description, categoryId: 'c', categoryName: 'Material', amountCents, evidenceCount: 1, scope: { type: 'project', id: 'p1' } });

it('identifica estornados, abre os comprovantes e os mantém fora dos totais e da prestação de contas', async () => {
  mockCall.mockImplementation(async ({ action, transactionId }) => {
    if (transactionId) return { data: { documents: [{ id: 'd1', name: 'nota.pdf' }], kinds: [], canDelete: false } };
    if (action === 'categories') return { data: { categories: [] } };
    return { data: { transactions: [entry('t1', 'Tinta', 1000)], reversed: [{ ...entry('t2', 'Papel', 700), reversed: true }],
      summary: { incomeCents: 0, expenseCents: 1000, balanceCents: -1000 }, comparison: { planned: 0, remaining: 0, plans: 0, projects: 1 } } };
  });
  render(<ProjectFinanceWorkspace programs={[]} projects={[{ id: 'p1', name: 'Oficina' }]} canCreate canUpload />);
  fireEvent.change(screen.getByLabelText('Ambiente'), { target: { value: 'project' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Projeto' }), { target: { value: 'p1' } });

  const reversed = (await screen.findByText('Papel')).closest('li')!;
  expect(within(reversed).getByText('Estornado (fora dos totais)')).toBeInTheDocument();
  expect(within(reversed).queryByText('Corrigir')).not.toBeInTheDocument();
  expect(within(reversed).queryByText('Estornar')).not.toBeInTheDocument();
  expect(within(screen.getByText('Tinta').closest('li')!).getByText('Estornar')).toBeInTheDocument();
  fireEvent.click(within(reversed).getByRole('button', { name: 'Comprovantes (1)' }));
  expect(await within(reversed).findByRole('button', { name: 'Baixar nota.pdf' })).toBeInTheDocument();
  expect(within(reversed).queryByRole('button', { name: 'Anexar' })).not.toBeInTheDocument();
  const report = JSON.stringify(mockReport.mock.calls);
  expect(report).toContain('Tinta');
  expect(report).not.toContain('Papel');
});
