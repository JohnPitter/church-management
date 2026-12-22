import { InterfaceIcon } from '../components/common/InterfaceIcon';
// Página de boas-vindas após setup inicial
import React from 'react';
import { useNavigate } from 'react-router-dom';

const WelcomePage: React.FC = () => {
  const navigate = useNavigate();

  const handleGetStarted = () => {
    navigate('/admin');
  };

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <div className="auth-screen min-h-screen flex items-center justify-center p-4">
      <div className="max-w-2xl w-full auth-card text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          <InterfaceIcon name="partyPopper" /> Bem-vindo!
        </h1>
        
        <p className="text-xl text-gray-600 mb-8">
          Seu sistema de gerenciamento da igreja foi configurado com sucesso!
        </p>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-8">
          <h3 className="text-lg font-semibold text-blue-900 mb-4"><InterfaceIcon name="circleCheck" /> O que foi configurado:</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div className="flex items-center">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-3"></span>
              <span className="text-blue-800">Primeiro administrador criado</span>
            </div>
            <div className="flex items-center">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-3"></span>
              <span className="text-blue-800">Sistema inicializado</span>
            </div>
            <div className="flex items-center">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-3"></span>
              <span className="text-blue-800">Permissões configuradas</span>
            </div>
            <div className="flex items-center">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-3"></span>
              <span className="text-blue-800">Firebase integrado</span>
            </div>
          </div>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-8">
          <h3 className="text-lg font-semibold text-yellow-900 mb-3"><InterfaceIcon name="clipboardList" /> Próximos passos:</h3>
          <div className="text-left space-y-2">
            <div className="flex items-start">
              <span className="text-yellow-600 font-bold mr-3">1.</span>
              <span className="text-yellow-800">Acesse o painel administrativo para configurar sua igreja</span>
            </div>
            <div className="flex items-start">
              <span className="text-yellow-600 font-bold mr-3">2.</span>
              <span className="text-yellow-800">Configure informações básicas (nome, endereço, contato)</span>
            </div>
            <div className="flex items-start">
              <span className="text-yellow-600 font-bold mr-3">3.</span>
              <span className="text-yellow-800">Crie eventos, posts do blog e transmissões</span>
            </div>
            <div className="flex items-start">
              <span className="text-yellow-600 font-bold mr-3">4.</span>
              <span className="text-yellow-800">Configure o Google Auth para login completo (opcional)</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <button
            onClick={handleGetStarted}
            className="screen-primary w-full"
          >
            <InterfaceIcon name="settings" /> Ir para Painel Administrativo
          </button>
          
          <button
            onClick={handleGoHome}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <InterfaceIcon name="house" /> Ver Site da Igreja
          </button>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-200">
          <p className="text-sm text-gray-500">
            Sistema de Gerenciamento de Igreja - Configuração concluída com sucesso!
          </p>
        </div>
      </div>
    </div>
  );
};

export default WelcomePage;