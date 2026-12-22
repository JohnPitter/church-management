import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProjectExecutionModal } from '../ProjectExecutionModal';

const mockCall = jest.fn();
jest.mock('firebase/functions', () => ({ httpsCallable: () => mockCall }));
jest.mock('../../../config/firebase', () => ({ functions: {} }));

const execution = {
  requestedCents: 10000, contributionCents: 1, totalCents: 10001,
  basisPoints: [5000, 5000, 0, 0, 0, 0], totalBasisPoints: 10000,
  allocationCents: [5001, 5000, 0, 0, 0, 0]
};

beforeEach(() => {
  mockCall.mockReset();
  mockCall.mockImplementation(async ({ action }) => ({ data: { execution: action === 'get' ? null : execution } }));
});

it('carrega, calcula automaticamente e envia os valores de execução', async () => {
  render(<ProjectExecutionModal projectId="p1" projectName="Oficina" canEdit onClose={jest.fn()} />);
  const requested = await screen.findByLabelText('Valor solicitado');
  fireEvent.change(requested, { target: { value: '100.00' } });
  fireEvent.change(screen.getByLabelText('Contrapartida institucional'), { target: { value: '0.01' } });
  fireEvent.change(screen.getByLabelText('Recursos Humanos'), { target: { value: '50' } });
  fireEvent.change(screen.getByLabelText('Material de Consumo e Pedagógico'), { target: { value: '50' } });
  await waitFor(() => expect(mockCall).toHaveBeenCalledWith(expect.objectContaining({ action: 'preview', projectId: 'p1' })));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar valor de execução' }));
  await waitFor(() => expect(mockCall).toHaveBeenCalledWith({ action: 'save', projectId: 'p1', values: {
    requested: '100.00', contribution: '0.01', percentages: ['50', '50', '0', '0', '0', '0']
  } }));
  expect(await screen.findByText('Valor de execução salvo.')).toBeInTheDocument();
});

it('não libera edição após falha ao carregar os dados', async () => {
  mockCall.mockRejectedValue(new Error('indisponível'));
  render(<ProjectExecutionModal projectId="p1" projectName="Oficina" canEdit onClose={jest.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
  expect(screen.queryByRole('button', { name: 'Salvar valor de execução' })).not.toBeInTheDocument();
});
