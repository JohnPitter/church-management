// Unit Tests - Reset Password Page

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ResetPasswordPage } from '../ResetPasswordPage';

const mockVerify = jest.fn();
const mockConfirm = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    verifyResetCode: (...args: any[]) => mockVerify(...args),
    confirmPasswordReset: (...args: any[]) => mockConfirm(...args)
  })
}));

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    mockVerify.mockResolvedValue('pessoa@example.com');
    mockConfirm.mockResolvedValue(undefined);
  });

  const renderPage = (search = '?mode=resetPassword&oobCode=abc') =>
    render(
      <MemoryRouter initialEntries={[`/redefinir-senha${search}`]}>
        <ResetPasswordPage />
      </MemoryRouter>
    );

  it('mostra o e-mail da conta, redefine a senha e exibe sucesso', async () => {
    renderPage();
    expect(await screen.findByText(/pessoa@example.com/)).toBeInTheDocument();
    expect(mockVerify).toHaveBeenCalledWith('abc');

    await userEvent.type(screen.getByLabelText('Nova senha'), 'segredo123');
    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));

    await waitFor(() => expect(screen.getByText(/alterada com sucesso/)).toBeInTheDocument());
    expect(mockConfirm).toHaveBeenCalledWith('abc', 'segredo123');
    expect(screen.getByRole('link', { name: /ir para o login/i })).toHaveAttribute('href', '/login');
  });

  it('mostra erro de link expirado com atalho para novo link', async () => {
    mockVerify.mockRejectedValue(
      Object.assign(new Error('Este link expirou. Solicite um novo link de redefinição de senha.'), {
        code: 'auth/expired-action-code'
      })
    );
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/expirou/);
    expect(screen.getByRole('link', { name: /solicitar novo link/i })).toHaveAttribute('href', '/esqueci-senha');
  });

  it('valida confirmação de senha diferente', async () => {
    renderPage();
    await screen.findByText(/pessoa@example.com/);
    await userEvent.type(screen.getByLabelText('Nova senha'), 'segredo123');
    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'outra1234');
    await userEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('As senhas não coincidem.');
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it('exige no mínimo 6 caracteres', async () => {
    renderPage();
    await screen.findByText(/pessoa@example.com/);
    await userEvent.type(screen.getByLabelText('Nova senha'), '123');
    await userEvent.type(screen.getByLabelText('Confirmar nova senha'), '123');
    await userEvent.click(screen.getByRole('button', { name: /redefinir senha/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/pelo menos 6/);
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it('sem oobCode mostra link inválido', () => {
    renderPage('?mode=resetPassword');
    expect(screen.getByText(/Link inválido/)).toBeInTheDocument();
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('modo diferente de resetPassword mostra link inválido', () => {
    renderPage('?mode=verifyEmail&oobCode=abc');
    expect(screen.getByText(/Link inválido/)).toBeInTheDocument();
    expect(mockVerify).not.toHaveBeenCalled();
  });
});
