import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { HeartHandshake } from 'lucide-react';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
// Presentation Page - Donate
// Public page for church donations with PIX and bank transfer info

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';

export const DonatePage: React.FC = () => {
  const { settings } = useSettings();
  const churchName = settings?.churchName || 'Nossa Igreja';
  const [copiedPix, setCopiedPix] = useState(false);

  // Use configured PIX key or fallback to church email
  const pixKey = settings?.pixKey || settings?.churchEmail || 'contato@igreja.com.br';

  // Use configured bank account or defaults
  const bankInfo = {
    bank: settings?.bankAccount?.bankName || 'Banco do Brasil',
    agency: settings?.bankAccount?.agency || '0000-0',
    account: settings?.bankAccount?.accountNumber || '00000-0',
    accountType: settings?.bankAccount?.accountType || 'Corrente',
    holder: churchName,
    cnpj: '00.000.000/0001-00'
  };

  const handleCopyPix = () => {
    navigator.clipboard.writeText(pixKey);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  };

  return (
    <div className="institutional-screen screen-shell">
      <InstitutionalHeader title="Fazer Doação" subtitle="Sua contribuição ajuda a manter nossos projetos e transformar vidas" icon={HeartHandshake} />

      {/* Donation Methods */}
      <section className="py-10 md:py-14 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-2 gap-8">
              {/* PIX */}
              <div className="surface-soft institutional-panel">
                <div className="institutional-symbol"><InterfaceIcon name="smartphone" /></div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">PIX</h2>
                <p className="text-gray-600 mb-6">
                  Faça sua doação de forma rápida e segura via PIX
                </p>
                <div className="bg-white rounded-xl p-4 mb-4">
                  <p className="text-sm text-gray-500 mb-2">Chave PIX (E-mail)</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-green-700 font-mono text-sm break-all">
                      {pixKey}
                    </code>
                    <button
                      onClick={handleCopyPix}
                      className="px-4 py-2 surface-strong text-white rounded-lg transition-colors text-sm font-medium"
                    >
                      {copiedPix ? 'Copiado!' : 'Copiar'}
                    </button>
                  </div>
                </div>
                <p className="text-sm text-gray-500">
                  Abra o app do seu banco, selecione PIX e cole a chave acima
                </p>
              </div>

              {/* Bank Transfer */}
              <div className="surface-soft institutional-panel">
                <div className="text-4xl mb-4"><InterfaceIcon name="landmark" /></div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Transferência Bancária</h2>
                <p className="text-gray-600 mb-6">
                  Doe via TED ou DOC para nossa conta
                </p>
                <div className="bg-white rounded-xl p-4 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Banco:</span>
                    <span className="font-medium text-gray-900">{bankInfo.bank}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Agência:</span>
                    <span className="font-medium text-gray-900">{bankInfo.agency}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Conta:</span>
                    <span className="font-medium text-gray-900">{bankInfo.account}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Tipo:</span>
                    <span className="font-medium text-gray-900">{bankInfo.accountType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Titular:</span>
                    <span className="font-medium text-gray-900">{bankInfo.holder}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">CNPJ:</span>
                    <span className="font-medium text-gray-900">{bankInfo.cnpj}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Donate */}
      <section className="py-10 md:py-14 bg-gray-50">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Por que Contribuir?
            </h2>
            <div className="w-16 h-1 surface-strong mx-auto rounded-full mb-12"></div>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: '⛪',
                  title: 'Manutenção',
                  description: 'Ajude a manter nossa estrutura e espaços de adoração'
                },
                {
                  icon: '🤝',
                  title: 'Projetos Sociais',
                  description: 'Apoie ações que transformam vidas na comunidade'
                },
                {
                  icon: '🌍',
                  title: 'Missões',
                  description: 'Leve esperança a lugares que precisam ouvir a mensagem'
                }
              ].map((item, index) => (
                <div key={index} className="bg-white rounded-xl p-6 shadow-md">
                  <div className="text-4xl mb-4"><InterfaceIcon name={item.icon} /></div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h3>
                  <p className="text-gray-600">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bible Verse */}
      <section className="py-10 md:py-14 surface-strong text-white">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center">
            <blockquote className="text-xl md:text-2xl font-light italic leading-relaxed mb-6">
              "Cada um dê conforme determinou em seu coração, não com pesar ou por obrigação,
              pois Deus ama quem dá com alegria."
            </blockquote>
            <p className="text-green-200 font-medium">2 Coríntios 9:7</p>
          </div>
        </div>
      </section>

      {/* Back Button */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-6 text-center">
          <Link
            to="/"
            className="inline-block bg-gray-100 text-gray-700 px-8 py-4 rounded-full font-semibold hover:bg-gray-200 transition-all"
          >
            Voltar ao Início
          </Link>
        </div>
      </section>
    </div>
  );
};

export default DonatePage;
