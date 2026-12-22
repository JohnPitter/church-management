// Página de Setup Inicial - primeiro admin via Cloud Function (Admin SDK)
import React, { useState } from 'react';
import { CircleCheck, Settings } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { useAuth } from '../contexts/AuthContext';
import { functions } from '@/config/firebase';

const SetupPage: React.FC = () => {
  const { currentUser, signInWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      setError(null);
      await signInWithGoogle();
    } catch (err) {
      console.error('Error signing in:', err);
      setError('Erro ao fazer login com Google');
    } finally {
      setLoading(false);
    }
  };

  const createFirstAdmin = async () => {
    if (!currentUser) {
      setError('Você precisa estar logado para continuar');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const bootstrap = httpsCallable(functions, 'bootstrapFirstAdmin');
      await bootstrap({
        displayName: currentUser.displayName || 'Administrador',
        email: currentUser.email,
        photoURL: currentUser.photoURL || null,
      });

      setSuccess(true);
      setTimeout(() => {
        window.location.href = '/welcome';
      }, 1500);
    } catch (err: unknown) {
      console.error('Error creating admin:', err);
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: string }).message)
          : 'Erro ao criar administrador. Tente novamente.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="auth-screen min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full auth-card text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CircleCheck size={32} className="text-green-800" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Setup Concluído!</h1>
          <p className="text-gray-600 mb-4">
            Administrador criado com sucesso. Redirecionando...
          </p>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="auth-screen min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full auth-card">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Settings size={32} className="text-teal-800" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Configuração Inicial</h1>
          <p className="text-gray-600">
            Crie o primeiro administrador do sistema de forma segura (servidor).
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {!currentUser ? (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="screen-primary w-full"
          >
            {loading ? 'Entrando...' : 'Entrar com Google'}
          </button>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
              Logado como <strong>{currentUser.email}</strong>
            </div>
            <button
              type="button"
              onClick={createFirstAdmin}
              disabled={loading}
              className="screen-primary w-full"
            >
              {loading ? 'Criando administrador...' : 'Tornar-me o primeiro admin'}
            </button>
            <p className="text-xs text-gray-500">
              Esta ação só funciona se ainda não existir admin. O elevamento de role é feito
              pela Cloud Function <code>bootstrapFirstAdmin</code>, não pelo cliente.
            </p>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-gray-600">
          Este setup só aparece quando não há administradores no sistema.
        </p>
      </div>
    </div>
  );
};

export default SetupPage;
