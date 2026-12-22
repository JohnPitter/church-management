import { SectionTabs } from '../components/common/SectionTabs';
import React, { useState } from 'react';
import PageShell from '../components/common/PageShell';
import AssistenciaQuickStats, { useAssistenciaStatistics } from './assistencia/AssistenciaQuickStats';
import AgendamentosTab from './assistencia/AgendamentosTab';
import ProfissionaisTab from './assistencia/ProfissionaisTab';

const TABS = [
  { id: 'agendamentos', label: 'Agendamentos', icon: 'calendarDays' },
  { id: 'profissionais', label: 'Profissionais', icon: 'usersRound' }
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
        <SectionTabs label="Seções da secretaria" active={activeTab} onChange={setActiveTab} items={TABS} tabList />

        <div className="p-6">
          {activeTab === 'agendamentos' && <AgendamentosTab onChanged={reloadStatistics} />}
          {activeTab === 'profissionais' && <ProfissionaisTab onChanged={reloadStatistics} />}
        </div>
      </div>
    </PageShell>
  );
};

export default SecretariaAssistenciaPage;
