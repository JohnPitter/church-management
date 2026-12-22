import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ActivityPublication } from '../ActivityPublication';

const mockCall = jest.fn();
jest.mock('firebase/functions', () => ({ httpsCallable: () => (data: object) => mockCall(data) }));
jest.mock('../../../config/firebase', () => ({ functions: {} }));

it('leva os textos internos para revisão e publica os campos separados', async () => {
  mockCall.mockImplementation(async ({ action }) => ({ data: action === 'choices' ? { alerts: [], rolls: [], activities: [{ id: 'a', name: 'Oficina',
    title: 'Oficina', description: 'O interno', results: 'R interno', challenges: 'D interno', nextSteps: 'P interno', assessment: '', rollIds: [], classGroups: ['Música'] }] } : { saved: true } }));
  render(<ActivityPublication />);
  fireEvent.click(screen.getByText('Carregar atividades concluídas'));
  fireEvent.change(await screen.findByLabelText('Atividade vinculada'), { target: { value: 'a' } });
  expect(screen.getByLabelText('Título público')).toHaveValue('Oficina');
  expect(screen.getByLabelText('Objetivos e descrição para parceiros')).toHaveValue('O interno');
  fireEvent.change(screen.getByLabelText('Objetivos e descrição para parceiros'), { target: { value: 'O revisado' } });
  expect(screen.getByLabelText('Desafios para parceiros')).toHaveValue('D interno');
  expect(screen.getByLabelText('Próximos passos para parceiros')).toHaveValue('P interno');
  expect(screen.getByText(/Turmas da atividade · Música/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Desafios para parceiros'), { target: { value: 'D revisado' } });
  fireEvent.click(screen.getByLabelText(/Revisei o conteúdo/));
  fireEvent.click(screen.getByText('Publicar relatório'));
  await waitFor(() => expect(mockCall).toHaveBeenCalledWith(expect.objectContaining({
    action: 'publish', title: 'Oficina', description: 'O revisado', results: 'R interno', challenges: 'D revisado', nextSteps: 'P interno' })));
});
