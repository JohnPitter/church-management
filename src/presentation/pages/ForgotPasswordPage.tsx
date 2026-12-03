// Presentation Page - Forgot Password
// Public page: sends a Firebase password reset e-mail

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AuthPageShell, useBranding } from '../components/AuthPageShell';

export const ForgotPasswordPage: React.FC = () => {
  const location = useLocation();
  const initialEmail = (location.state as { email?: unknown } | null)?.email;
  const [email, setEmail] = useState(typeof initialEmail === 'string' ? initialEmail : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const { sendPasswordReset } = useAuth();
  const { primaryColor } = useBranding();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível enviar o e-mail de redefinição. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageShell
      title="Redefinir senha"
      subtitle="Informe o e-mail da sua conta para receber um link de redefinição."
    >
      {sent ? (
        <div className="mt-8 space-y-6">
          <div role="status" className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded">
            Se houver uma conta com esse e-mail, você receberá um link para redefinir a senha. Verifique também a caixa de spam.
          </div>
        </div>
      ) : (
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-gray-700">
              Email
            </label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 sm:text-sm"
              placeholder="seu@email.com"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            style={{ backgroundColor: primaryColor }}
            className="w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Enviando...' : 'Enviar link de redefinição'}
          </button>
        </form>
      )}

      <div className="mt-6 text-center text-sm">
        <Link to="/login" className="font-medium hover:underline" style={{ color: primaryColor }}>
          Voltar para o login
        </Link>
      </div>
    </AuthPageShell>
  );
};
