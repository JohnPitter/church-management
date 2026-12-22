import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { HiCalendar, HiPlus } from 'react-icons/hi2';
import {
  AgendamentoAssistencia,
  AssistenciaEntity,
  StatusAgendamento,
  TipoAssistencia
} from '@modules/assistance/assistencia/domain/entities/Assistencia';
import { AgendamentoAssistenciaService } from '@modules/assistance/assistencia/application/services/AssistenciaService';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import AgendamentoAssistenciaModalEnhanced from '../../components/AgendamentoAssistenciaModalEnhanced';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirmDialog } from '../../components/ConfirmDialog';
import { usePagination } from '../../hooks/usePagination';
import { Pagination } from '../../components/common/Pagination';
import { getAgendamentoStatusColor, getTipoAssistenciaColor } from './assistenciaStyles';

interface AgendamentosTabProps {
  /** Chamado após criar/editar/excluir/mudar status (ex.: recarregar estatísticas). */
  onChanged?: () => void;
}

/** Aba "Agendamentos" da Secretaria de Assistência: agenda, busca e CRUD de agendamentos. */
const AgendamentosTab: React.FC<AgendamentosTabProps> = ({ onChanged }) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirmDialog();
  const agendamentoService = useMemo(() => new AgendamentoAssistenciaService(), []);

  const [agendamentos, setAgendamentos] = useState<AgendamentoAssistencia[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusAgendamento | 'all'>('all');
  const [tipoFilter, setTipoFilter] = useState<TipoAssistencia | 'all'>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAgendamento, setSelectedAgendamento] = useState<AgendamentoAssistencia | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await agendamentoService.getAllAgendamentos();
        setAgendamentos(data);
      } catch (error) {
        console.error('Error loading agendamentos:', error);
      }
    };
    void load();
  }, [agendamentoService]);

  const agendamentosFiltrados = useMemo(() => {
    let filtered = agendamentos;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(agendamento =>
        agendamento.pacienteNome.toLowerCase().includes(term) ||
        agendamento.profissionalNome.toLowerCase().includes(term) ||
        agendamento.pacienteTelefone.includes(term)
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(agendamento => agendamento.status === statusFilter);
    }

    if (tipoFilter !== 'all') {
      filtered = filtered.filter(agendamento => agendamento.tipoAssistencia === tipoFilter);
    }

    // Ordena por data do agendamento (mais recentes primeiro)
    return [...filtered].sort((a, b) =>
      new Date(b.dataHoraAgendamento).getTime() - new Date(a.dataHoraAgendamento).getTime()
    );
  }, [agendamentos, searchTerm, statusFilter, tipoFilter]);

  const {
    paginatedItems: paginatedAgendamentos,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setCurrentPage,
    setPageSize,
  } = usePagination(agendamentosFiltrados);

  const openModal = (agendamento: AgendamentoAssistencia | null, mode: 'create' | 'edit' | 'view') => {
    setSelectedAgendamento(agendamento);
    setModalMode(mode);
    setIsModalOpen(true);
  };

  const handleModalSave = async (agendamento: AgendamentoAssistencia) => {
    if (modalMode === 'create') {
      setAgendamentos(prev => [agendamento, ...prev]);
      await loggingService.logDatabase('info', 'Agendamento created', `Patient: ${agendamento.pacienteNome}, Professional: ${agendamento.profissionalNome}, ID: ${agendamento.id}`, currentUser as any);
    } else if (modalMode === 'edit') {
      setAgendamentos(prev => prev.map(a => a.id === agendamento.id ? agendamento : a));
      await loggingService.logDatabase('info', 'Agendamento updated', `Patient: ${agendamento.pacienteNome}, Professional: ${agendamento.profissionalNome}, ID: ${agendamento.id}`, currentUser as any);
    }
    onChanged?.();
  };

  const handleStatusChange = async (agendamentoId: string, newStatus: StatusAgendamento) => {
    try {
      // Use the specific methods that trigger automatic ficha creation
      if (newStatus === StatusAgendamento.Confirmado) {
        await agendamentoService.confirmarAgendamento(agendamentoId, currentUser?.email || 'admin');
        toast.success('Agendamento confirmado! Ficha de acompanhamento criada automaticamente.');
      } else {
        await agendamentoService.updateAgendamento(agendamentoId, { status: newStatus });
      }

      setAgendamentos(prev => prev.map(a =>
        a.id === agendamentoId ? { ...a, status: newStatus } : a
      ));
      onChanged?.();
      await loggingService.logDatabase('info', 'Agendamento status changed', `ID: ${agendamentoId}, Status: ${newStatus}`, currentUser as any);
    } catch (error) {
      console.error('Error updating status:', error);
      await loggingService.logDatabase('error', 'Error changing agendamento status', `ID: ${agendamentoId}, Status: ${newStatus}, Error: ${error instanceof Error ? error.message : 'Unknown'}`, currentUser as any);
      toast.error('Erro ao atualizar status do agendamento: ' + error);
    }
  };

  const handleDeleteAgendamento = async (agendamento: AgendamentoAssistencia) => {
    const confirmed = await confirm({
      title: 'Confirmacao',
      message: `Tem certeza que deseja excluir o agendamento de ${agendamento.pacienteNome}?`,
      variant: 'danger'
    });

    if (!confirmed) return;

    try {
      await agendamentoService.deleteAgendamento(agendamento.id);
      setAgendamentos(prev => prev.filter(a => a.id !== agendamento.id));
      onChanged?.();
      await loggingService.logDatabase('warning', 'Agendamento deleted', `Patient: ${agendamento.pacienteNome}, ID: ${agendamento.id}`, currentUser as any);
      toast.success('Agendamento excluido com sucesso!');
    } catch (error) {
      console.error('Error deleting agendamento:', error);
      await loggingService.logDatabase('error', 'Error deleting agendamento', `Patient: ${agendamento.pacienteNome}, ID: ${agendamento.id}, Error: ${error instanceof Error ? error.message : 'Unknown'}`, currentUser as any);
      toast.error('Erro ao excluir agendamento: ' + error);
    }
  };

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 space-y-4 lg:space-y-0">
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
          <input
            type="text"
            placeholder="Buscar por paciente, profissional ou telefone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusAgendamento | 'all')}
            className="px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          >
            <option value="all">Todos os Status</option>
            {Object.values(StatusAgendamento).map((status) => (
              <option key={status} value={status}>
                {AssistenciaEntity.formatarStatusAgendamento(status)}
              </option>
            ))}
          </select>

          <select
            value={tipoFilter}
            onChange={(e) => setTipoFilter(e.target.value as TipoAssistencia | 'all')}
            className="px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          >
            <option value="all">Todos os Tipos</option>
            {Object.values(TipoAssistencia).map((tipo) => (
              <option key={tipo} value={tipo}>
                {AssistenciaEntity.formatarTipoAssistencia(tipo)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm text-gray-600">
            {agendamentosFiltrados.length} de {agendamentos.length} agendamentos
          </div>
          <button
            onClick={() => openModal(null, 'create')}
            className="bg-blue-600 text-white px-3 py-2 sm:px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center text-sm sm:text-base"
          >
            <HiPlus className="w-5 h-5 sm:mr-2" />
            <span className="ml-1">Novo Agendamento</span>
          </button>
        </div>
      </div>

      {/* Agendamentos List */}
      <div className="overflow-hidden">
        <div className="overflow-x-auto">
          <table role="table" className="managed-table managed-table-stacked min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr role="row">
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Paciente
                </th>
                <th scope="col" className="hidden md:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Profissional
                </th>
                <th scope="col" className="hidden lg:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tipo
                </th>
                <th scope="col" className="hidden sm:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data/Hora
                </th>
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedAgendamentos.map((agendamento) => (
                <tr role="row" key={agendamento.id} className="hover:bg-gray-50">
                  <td data-label="Paciente" role="cell" className="px-4 sm:px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {agendamento.pacienteNome}
                      </div>
                      <div className="text-sm text-gray-500">
                        {agendamento.pacienteTelefone}
                      </div>
                      <div className="md:hidden text-xs text-gray-500 mt-1">
                        {agendamento.profissionalNome}
                      </div>
                      <div className="lg:hidden text-xs mt-1">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTipoAssistenciaColor(agendamento.tipoAssistencia)}`}>
                          {AssistenciaEntity.formatarTipoAssistencia(agendamento.tipoAssistencia)}
                        </span>
                      </div>
                      <div className="sm:hidden text-xs text-gray-500 mt-1">
                        {new Date(agendamento.dataHoraAgendamento).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      </div>
                    </div>
                  </td>
                  <td data-label="Profissional" role="cell" className="hidden md:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {agendamento.profissionalNome}
                  </td>
                  <td data-label="Tipo" role="cell" className="hidden lg:table-cell px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTipoAssistenciaColor(agendamento.tipoAssistencia)}`}>
                      {AssistenciaEntity.formatarTipoAssistencia(agendamento.tipoAssistencia)}
                    </span>
                  </td>
                  <td data-label="Data/Hora" role="cell" className="hidden sm:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(agendamento.dataHoraAgendamento).toLocaleString('pt-BR')}
                  </td>
                  <td data-label="Status" role="cell" className="px-4 sm:px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getAgendamentoStatusColor(agendamento.status)}`}>
                      {AssistenciaEntity.formatarStatusAgendamento(agendamento.status)}
                    </span>
                  </td>
                  <td data-label="Ações" role="cell" className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-col sm:flex-row gap-1 sm:gap-2">
                      <button
                        onClick={() => openModal(agendamento, 'view')}
                        className="text-blue-600 hover:text-blue-900 text-left"
                      >
                        Ver
                      </button>
                      <button
                        onClick={() => openModal(agendamento, 'edit')}
                        className="text-indigo-600 hover:text-indigo-900 text-left"
                      >
                        Editar
                      </button>
                      {agendamento.status === StatusAgendamento.Agendado && (
                        <button
                          onClick={() => handleStatusChange(agendamento.id, StatusAgendamento.Confirmado)}
                          className="text-green-600 hover:text-green-900 text-left"
                        >
                          Confirmar
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteAgendamento(agendamento)}
                        className="text-red-600 hover:text-red-900 text-left"
                      >
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {agendamentosFiltrados.length === 0 && (
          <div className="text-center py-12">
            <div className="flex justify-center mb-4">
              <HiCalendar className="w-16 h-16 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum agendamento encontrado</h3>
            <p className="text-gray-500">
              {searchTerm || statusFilter !== 'all' || tipoFilter !== 'all'
                ? 'Tente ajustar os filtros de busca'
                : 'Clique em "Novo Agendamento" para criar o primeiro agendamento'}
            </p>
          </div>
        )}
      </div>

      {agendamentosFiltrados.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="agendamentos"
        />
      )}

      <AgendamentoAssistenciaModalEnhanced
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleModalSave}
        agendamento={selectedAgendamento}
        mode={modalMode}
      />
    </div>
  );
};

export default AgendamentosTab;
