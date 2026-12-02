// Unit Tests - Forgot Password Page

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ForgotPasswordPage } from '../ForgotPasswordPage';

const mockSendPasswordReset = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    sendPasswordReset: (...args: any[]) => mockSendPasswordReset(...args)
  })
}));

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    mockSendPasswordReset.mockResolvedValue(undefined);
  });

  const renderPage = (state?: any) =>
    render(
      <MemoryRouter initialEntries={[{ pathname: '/esqueci-senha', state }]}>
        <ForgotPasswordPage />
      </MemoryRouter>
    );

  it('mostra mensagem genérica de sucesso após enviar', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText(/email/i), 'pessoa@example.com');
    await userEvent.click(screen.getByRole('button', { name: /enviar link/i }));

    await waitFor(() => {
      expect(screen.getByText(/Se houver uma conta com esse e-mail/)).toBeInTheDocument();
    });
    expect(mockSendPasswordReset).toHaveBeenCalledWith('pessoa@example.com');
    expect(screen.getByRole('link', { name: /voltar para o login/i })).toHaveAttribute('href', '/login');
  });

  it('mostra erro em PT quando o envio falha (e-mail inválido)', async () => {
    mockSendPasswordReset.mockRejectedValue(new Error('E-mail inválido. Verifique o endereço digitado.'));
    renderPage();
    await userEvent.type(screen.getByLabelText(/email/i), 'pessoa@example.com');
    await userEvent.click(screen.getByRole('button', { name: /enviar link/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('E-mail inválido. Verifique o endereço digitado.');
    });
    expect(screen.queryByText(/Se houver uma conta/)).not.toBeInTheDocument();
  });

  it('preenche o e-mail vindo do estado da rota', () => {
    renderPage({ email: 'vindo@login.com' });
    expect(screen.getByLabelText(/email/i)).toHaveValue('vindo@login.com');
  });
});
