import React, { useState, useEffect, useMemo } from 'react';
import {
  TipoAssistencia,
  StatusAgendamento,
  AssistenciaEntity
} from '@modules/assistance/assistencia/domain/entities/Assistencia';
import { ProfissionalAssistenciaService } from '@modules/assistance/assistencia/application/services/AssistenciaService';
import { ProfessionalHelpRequestService } from '@modules/assistance/professional/application/services/ProfessionalHelpRequestService';
import { ProfessionalHelpRequest, HelpRequestStatus, HelpRequestPriority } from '@modules/assistance/professional/domain/entities/ProfessionalHelpRequest';
import AssistanceReports from '../components/AssistanceReports';
import {
  HiHeart,
  HiClipboardDocumentList,
  HiChartBar,
  HiHandRaised,
  HiPresentationChartLine,
  HiArrowPath,
  HiSparkles,
  HiScale
} from 'react-icons/hi2';
import PageShell from '../components/common/PageShell';
import AssistenciaQuickStats, { useAssistenciaStatistics } from './assistencia/AssistenciaQuickStats';
import NovosAtendimentosTab from './assistencia/NovosAtendimentosTab';
import { getAgendamentoStatusColor } from './assistencia/assistenciaStyles';

const TABS = [
  { id: 'novos-atendimentos', label: 'Novos Atendimentos', icon: <HiArrowPath className="w-5 h-5" /> },
  { id: 'pedidos-ajuda', label: 'Pedidos de Ajuda', icon: <HiHandRaised className="w-5 h-5" /> },
  { id: 'relatorios', label: 'Relatórios', icon: <HiChartBar className="w-5 h-5" /> },
  { id: 'estatisticas', label: 'Estatísticas', icon: <HiPresentationChartLine className="w-5 h-5" /> }
] as const;

type CoordenacaoTabId = typeof TABS[number]['id'];

/**
 * Gerenciamento de Assistências (Coordenação): relatórios, estatísticas, pedidos de
 * ajuda e novos atendimentos (transferência de ficha entre profissionais).
 * Agendamentos e cadastro de profissionais ficam na Secretaria de Assistência.
 * Acesso: permissão "Coordenação de Assistência" (SystemModule.AssistanceCoordination).
 */
const AssistenciaManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CoordenacaoTabId>('novos-atendimentos');
  const { statistics } = useAssistenciaStatistics();

  // Help Requests state
  const [helpRequests, setHelpRequests] = useState<ProfessionalHelpRequest[]>([]);
  const [searchHelpRequest, setSearchHelpRequest] = useState('');
  const [statusHelpRequestFilter, setStatusHelpRequestFilter] = useState<HelpRequestStatus | 'all'>('all');
  const [prioridadeHelpRequestFilter, setPrioridadeHelpRequestFilter] = useState<HelpRequestPriority | 'all'>('all');

  useEffect(() => {
    const loadHelpRequests = async () => {
      try {
        const profissionalService = new ProfissionalAssistenciaService();
        const helpRequestService = new ProfessionalHelpRequestService();
        // Get all professionals to fetch all their requests
        const allProfessionals = await profissionalService.getAllProfissionais();
        const allRequests: ProfessionalHelpRequest[] = [];

        for (const prof of allProfessionals) {
          try {
            const [received, sent] = await Promise.all([
              helpRequestService.getReceivedRequests(prof.id),
              helpRequestService.getSentRequests(prof.id)
            ]);
            allRequests.push(...received, ...sent);
          } catch (error) {
            console.error(`Error loading requests for professional ${prof.id}:`, error);
          }
        }

        // Remove duplicates by id
        const uniqueRequests = Array.from(
          new Map(allRequests.map(req => [req.id, req])).values()
        );

        setHelpRequests(uniqueRequests);
      } catch (error) {
        console.error('Error loading help requests:', error);
        setHelpRequests([]);
      }
    };
    void loadHelpRequests();
  }, []);

  const helpRequestsFiltrados = useMemo(() => {
    let filtered = helpRequests;

    if (searchHelpRequest) {
      const term = searchHelpRequest.toLowerCase();
      filtered = filtered.filter(request =>
        request.titulo.toLowerCase().includes(term) ||
        request.solicitanteNome.toLowerCase().includes(term) ||
        (request.destinatarioNome && request.destinatarioNome.toLowerCase().includes(term)) ||
        request.descricao.toLowerCase().includes(term)
      );
    }

    if (statusHelpRequestFilter !== 'all') {
      filtered = filtered.filter(request => request.status === statusHelpRequestFilter);
    }

    if (prioridadeHelpRequestFilter !== 'all') {
      filtered = filtered.filter(request => request.prioridade === prioridadeHelpRequestFilter);
    }

    return filtered;
  }, [helpRequests, searchHelpRequest, statusHelpRequestFilter, prioridadeHelpRequestFilter]);

  return (
    <PageShell
      title="Gerenciamento de Assistências"
      subtitle="Coordenação: relatórios, estatísticas, pedidos de ajuda e novos atendimentos"
      actions={
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <button
            onClick={() => window.location.href = '/admin/fichas'}
            className="bg-green-600 text-white px-3 py-2 sm:px-4 rounded-lg hover:bg-green-700 transition-colors flex items-center text-sm sm:text-base"
          >
            <HiClipboardDocumentList className="w-5 h-5 sm:mr-2" />
            <span className="hidden sm:inline ml-1">Ver Fichas</span>
          </button>
        </div>
      }
    >
        <AssistenciaQuickStats statistics={statistics} />

        {/* Tabs */}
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
                  <span className="sm:mr-2">{tab.icon}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {/* Novos Atendimentos (transferência de ficha) */}
            {activeTab === 'novos-atendimentos' && <NovosAtendimentosTab />}

            {/* Pedidos de Ajuda */}
            {activeTab === 'pedidos-ajuda' && (
              <div>
                {/* Filters */}
                <div className="bg-white rounded-lg shadow p-6 mb-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Buscar</label>
                      <input
                        type="text"
                        placeholder="Buscar por título, solicitante, destinatário..."
                        value={searchHelpRequest}
                        onChange={(e) => setSearchHelpRequest(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                      <select
                        value={statusHelpRequestFilter}
                        onChange={(e) => setStatusHelpRequestFilter(e.target.value as any)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      >
                        <option value="all">Todos os Status</option>
                        <option value={HelpRequestStatus.Pendente}>Pendente</option>
                        <option value={HelpRequestStatus.EmAnalise}>Em Análise</option>
                        <option value={HelpRequestStatus.Aceito}>Aceito</option>
                        <option value={HelpRequestStatus.Recusado}>Recusado</option>
                        <option value={HelpRequestStatus.Concluido}>Concluído</option>
                        <option value={HelpRequestStatus.Cancelado}>Cancelado</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Prioridade</label>
                      <select
                        value={prioridadeHelpRequestFilter}
                        onChange={(e) => setPrioridadeHelpRequestFilter(e.target.value as any)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      >
                        <option value="all">Todas as Prioridades</option>
                        <option value={HelpRequestPriority.Baixa}>Baixa</option>
                        <option value={HelpRequestPriority.Normal}>Normal</option>
                        <option value={HelpRequestPriority.Alta}>Alta</option>
                        <option value={HelpRequestPriority.Urgente}>Urgente</option>
                      </select>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-gray-600">
                    Mostrando {helpRequestsFiltrados.length} de {helpRequests.length} pedidos
                  </div>
                </div>

                {/* Help Requests List */}
                <div className="bg-white rounded-lg shadow">
                  {helpRequestsFiltrados.length > 0 ? (
                    <div className="divide-y divide-gray-200">
                      {helpRequestsFiltrados.map((request) => (
                        <div key={request.id} className="p-6 hover:bg-gray-50">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <h3 className="text-lg font-medium text-gray-900">{request.titulo}</h3>
                                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                  request.status === HelpRequestStatus.Pendente ? 'bg-yellow-100 text-yellow-800' :
                                  request.status === HelpRequestStatus.EmAnalise ? 'bg-blue-100 text-blue-800' :
                                  request.status === HelpRequestStatus.Aceito ? 'bg-green-100 text-green-800' :
                                  request.status === HelpRequestStatus.Recusado ? 'bg-red-100 text-red-800' :
                                  request.status === HelpRequestStatus.Concluido ? 'bg-purple-100 text-purple-800' :
                                  'bg-gray-100 text-gray-800'
                                }`}>
                                  {request.status}
                                </span>
                                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                  request.prioridade === HelpRequestPriority.Urgente ? 'bg-red-100 text-red-800' :
                                  request.prioridade === HelpRequestPriority.Alta ? 'bg-orange-100 text-orange-800' :
                                  request.prioridade === HelpRequestPriority.Normal ? 'bg-blue-100 text-blue-800' :
                                  'bg-gray-100 text-gray-800'
                                }`}>
                                  {request.prioridade}
                                </span>
                              </div>
                              <p className="text-gray-600 mb-3">{request.descricao}</p>
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <span className="font-medium text-gray-700">Solicitante:</span>
                                  <span className="ml-2 text-gray-900">{request.solicitanteNome}</span>
                                  <span className="ml-2 text-gray-500">({request.solicitanteEspecialidade})</span>
                                </div>
                                <div>
                                  <span className="font-medium text-gray-700">Destinatário:</span>
                                  <span className="ml-2 text-gray-900">
                                    {request.destinatarioNome || 'Aberto para todos'}
                                  </span>
                                  {request.destinatarioEspecialidade && (
                                    <span className="ml-2 text-gray-500">({request.destinatarioEspecialidade})</span>
                                  )}
                                </div>
                                {request.pacienteNome && (
                                  <div>
                                    <span className="font-medium text-gray-700">Paciente:</span>
                                    <span className="ml-2 text-gray-900">{request.pacienteNome}</span>
                                  </div>
                                )}
                                <div>
                                  <span className="font-medium text-gray-700">Criado em:</span>
                                  <span className="ml-2 text-gray-900">
                                    {new Date(request.createdAt).toLocaleDateString('pt-BR')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <div className="flex justify-center mb-4">
                        <HiHandRaised className="w-16 h-16 text-gray-400" />
                      </div>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum pedido de ajuda encontrado</h3>
                      <p className="text-gray-500">
                        {searchHelpRequest || statusHelpRequestFilter !== 'all' || prioridadeHelpRequestFilter !== 'all'
                          ? 'Tente ajustar os filtros de busca'
                          : 'Profissionais podem criar pedidos de ajuda na página dedicada'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Relatórios */}
            {activeTab === 'relatorios' && (
              <AssistanceReports />
            )}

            {/* Estatísticas */}
            {activeTab === 'estatisticas' && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Distribuição por Tipo de Assistência</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {Object.entries(statistics.porTipo).map(([tipo, count]) => (
                      <div key={tipo} className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                        <div className="mb-2 flex justify-center">
                          {tipo === TipoAssistencia.Psicologica && <HiSparkles className="w-10 h-10 text-blue-500" />}
                          {tipo === TipoAssistencia.Social && <HiHandRaised className="w-10 h-10 text-green-500" />}
                          {tipo === TipoAssistencia.Juridica && <HiScale className="w-10 h-10 text-purple-500" />}
                          {tipo === TipoAssistencia.Medica && <HiHeart className="w-10 h-10 text-red-500" />}
                        </div>
                        <div className="text-2xl font-bold text-gray-900">{count}</div>
                        <div className="text-sm text-gray-600">
                          {AssistenciaEntity.formatarTipoAssistencia(tipo as TipoAssistencia)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Distribuição por Status</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {Object.entries(statistics.porStatus).filter(([, count]) => count > 0).map(([status, count]) => (
                      <div key={status} className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                        <div className={`text-lg font-bold mb-2 ${getAgendamentoStatusColor(status as StatusAgendamento).replace('bg-', 'text-').replace('-100', '-600')}`}>
                          {count}
                        </div>
                        <div className="text-sm text-gray-600">
                          {AssistenciaEntity.formatarStatusAgendamento(status as StatusAgendamento)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
    </PageShell>
  );
};

export default AssistenciaManagementPage;
