// Presentation Page - Reset Password
// Public page reached from the Firebase reset e-mail (action URL): /redefinir-senha?mode=resetPassword&oobCode=...

import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AuthPageShell, useBranding } from '../components/AuthPageShell';

type Status = 'verifying' | 'ready' | 'invalid' | 'success';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode');
  const oobCode = searchParams.get('oobCode');
  const { verifyResetCode, confirmPasswordReset } = useAuth();
  const { primaryColor } = useBranding();

  const hasValidParams = mode === 'resetPassword' && !!oobCode;
  const [status, setStatus] = useState<Status>(hasValidParams ? 'verifying' : 'invalid');
  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!hasValidParams || !oobCode) return;
    let cancelled = false;
    verifyResetCode(oobCode)
      .then((email) => {
        if (cancelled) return;
        setAccountEmail(email);
        setStatus('ready');
      })
      .catch((err: any) => {
        if (cancelled) return;
        setError(err?.message || 'Este link é inválido ou expirou. Solicite um novo link.');
        setStatus('invalid');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasValidParams, oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }
    setSubmitting(true);
    try {
      await confirmPasswordReset(oobCode as string, password);
      setStatus('success');
    } catch (err: any) {
      const code = err?.code;
      if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') {
        setError(err.message);
        setStatus('invalid');
      } else {
        setError(err?.message || 'Não foi possível redefinir a senha. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const primaryButton = 'w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  const inputClass = 'mt-1 appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 sm:text-sm';

  if (status === 'verifying') {
    return (
      <AuthPageShell title="Redefinir senha">
        <p role="status" className="mt-8 text-center text-sm text-gray-600">Verificando link...</p>
      </AuthPageShell>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthPageShell title="Link inválido">
        <div className="mt-8 space-y-6">
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error || 'Este link de redefinição é inválido ou expirou. Solicite um novo link.'}
          </div>
          <Link to="/esqueci-senha" className={primaryButton} style={{ backgroundColor: primaryColor }}>
            Solicitar novo link
          </Link>
        </div>
        <div className="mt-6 text-center text-sm">
          <Link to="/login" className="font-medium hover:underline" style={{ color: primaryColor }}>
            Voltar para o login
          </Link>
        </div>
      </AuthPageShell>
    );
  }

  if (status === 'success') {
    return (
      <AuthPageShell title="Senha redefinida">
        <div className="mt-8 space-y-6">
          <div role="status" className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded">
            Sua senha foi alterada com sucesso. Agora você já pode entrar com a nova senha.
          </div>
          <Link to="/login" className={primaryButton} style={{ backgroundColor: primaryColor }}>
            Ir para o login
          </Link>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell title="Criar nova senha" subtitle={`Defina a nova senha da conta ${accountEmail}`}>
      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="new-password" className="block text-sm font-medium text-gray-700">Nova senha</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder="Mínimo de 6 caracteres"
          />
        </div>
        <div>
          <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700">Confirmar nova senha</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputClass}
            placeholder="Repita a nova senha"
          />
        </div>
        <button type="submit" disabled={submitting} className={primaryButton} style={{ backgroundColor: primaryColor }}>
          {submitting ? 'Salvando...' : 'Redefinir senha'}
        </button>
      </form>
    </AuthPageShell>
  );
};
