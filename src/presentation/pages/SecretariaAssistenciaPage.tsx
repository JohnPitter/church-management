import React, { useState } from 'react';
import { HiCalendar, HiUserGroup } from 'react-icons/hi2';
import PageShell from '../components/common/PageShell';
import AssistenciaQuickStats, { useAssistenciaStatistics } from './assistencia/AssistenciaQuickStats';
import AgendamentosTab from './assistencia/AgendamentosTab';
import ProfissionaisTab from './assistencia/ProfissionaisTab';

const TABS = [
  { id: 'agendamentos', label: 'Agendamentos', icon: <HiCalendar className="w-5 h-5" /> },
  { id: 'profissionais', label: 'Profissionais', icon: <HiUserGroup className="w-5 h-5" /> }
] as const;

type SecretariaTabId = typeof TABS[number]['id'];

/**
 * Secretaria de Assistência: agendamentos (agendar e ver agendados) e cadastro de
 * profissionais (dias/horários). Relatórios, estatísticas, pedidos de ajuda e
 * transferências ficam na Coordenação (Gerenciamento de Assistências).
 */
const SecretariaAssistenciaPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SecretariaTabId>('agendamentos');
  const { statistics, reload: reloadStatistics } = useAssistenciaStatistics();

  return (
    <PageShell
      title="Secretaria de Assistência"
      subtitle="Agendamentos e cadastro de profissionais da assistência"
    >
      <AssistenciaQuickStats statistics={statistics} />

      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200 overflow-x-auto">
          <nav className="-mb-px flex" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3 sm:py-4 sm:px-6 border-b-2 font-medium text-sm flex items-center justify-center transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'agendamentos' && <AgendamentosTab onChanged={reloadStatistics} />}
          {activeTab === 'profissionais' && <ProfissionaisTab onChanged={reloadStatistics} />}
        </div>
      </div>
    </PageShell>
  );
};

export default SecretariaAssistenciaPage;
