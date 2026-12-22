import { LoadingState } from '../../components/common/LoadingState';
import React, { useEffect, useMemo, useState } from 'react';
import { HiArrowPath, HiClipboardDocumentList } from 'react-icons/hi2';
import { FichaAcompanhamento, FichaAcompanhamentoEntity } from '@modules/assistance/fichas/domain/entities/FichaAcompanhamento';
import { FichaAcompanhamentoService } from '@modules/assistance/fichas/application/services/FichaAcompanhamentoService';
import NovoAtendimentoModal from '../../components/NovoAtendimentoModal';
import { useAuth } from '../../contexts/AuthContext';
import { usePagination } from '../../hooks/usePagination';
import { Pagination } from '../../components/common/Pagination';
import { getTipoAssistenciaColor } from './assistenciaStyles';

const STATUS_LABELS: Record<FichaAcompanhamento['status'], string> = {
  em_tratamento: 'Em Tratamento',
  alta: 'Alta',
  pausado: 'Pausado',
  cancelado: 'Cancelado'
};

const STATUS_COLORS: Record<FichaAcompanhamento['status'], string> = {
  em_tratamento: 'bg-green-100 text-green-800',
  alta: 'bg-blue-100 text-blue-800',
  pausado: 'bg-yellow-100 text-yellow-800',
  cancelado: 'bg-red-100 text-red-800'
};

const normalize = (value: string | undefined) => (value || '').toLowerCase();

/**
 * Aba "Novos Atendimentos" da Coordenação de Assistência: a coordenadora localiza a
 * ficha do paciente e gera uma nova ficha (transferência) para outro profissional,
 * reaproveitando o histórico (FichaAcompanhamentoService.reabrirAtendimento).
 */
const NovosAtendimentosTab: React.FC = () => {
  const { currentUser } = useAuth();
  const fichaService = useMemo(() => new FichaAcompanhamentoService(), []);

  const [fichas, setFichas] = useState<FichaAcompanhamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<FichaAcompanhamento['status'] | 'todas'>('todas');
  const [transferFicha, setTransferFicha] = useState<FichaAcompanhamento | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const data = await fichaService.getAllFichas();
        if (!cancelled) setFichas(data);
      } catch (error) {
        console.error('Error loading fichas:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [fichaService]);

  const fichasFiltradas = useMemo(() => {
    const term = normalize(searchTerm.trim());
    return fichas
      .filter(ficha => !term
        || normalize(ficha.pacienteNome).includes(term)
        || normalize(ficha.profissionalNome).includes(term))
      .filter(ficha => statusFilter === 'todas' || ficha.status === statusFilter)
      .sort((a, b) => new Date(b.dataInicio).getTime() - new Date(a.dataInicio).getTime());
  }, [fichas, searchTerm, statusFilter]);

  const {
    paginatedItems,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setCurrentPage,
    setPageSize
  } = usePagination(fichasFiltradas);

  return (
    <div>
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900">Novos Atendimentos (transferência)</h3>
        <p className="text-sm text-gray-600 mt-1">
          Localize a ficha do paciente e gere uma nova ficha para outro profissional,
          aproveitando os dados e o histórico já registrados.
        </p>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
          <input
            type="text"
            placeholder="Buscar por paciente ou profissional..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FichaAcompanhamento['status'] | 'todas')}
            className="px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
          >
            <option value="todas">Todos os Status</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="text-sm text-gray-600">
          {fichasFiltradas.length} de {fichas.length} fichas
        </div>
      </div>

      {loading ? (
        <LoadingState label="Carregando fichas..." />
      ) : fichasFiltradas.length === 0 ? (
        <div className="text-center py-12">
          <div className="flex justify-center mb-4">
            <HiClipboardDocumentList className="w-16 h-16 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhuma ficha encontrada</h3>
          <p className="text-gray-500">
            {searchTerm || statusFilter !== 'todas'
              ? 'Tente ajustar os filtros de busca'
              : 'As fichas são criadas quando a secretaria confirma um agendamento'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table role="table" className="managed-table managed-table-stacked min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr role="row">
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Paciente</th>
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Profissional atual</th>
                <th scope="col" className="hidden lg:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tipo</th>
                <th scope="col" className="hidden sm:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Início</th>
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th scope="col" className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedItems.map((ficha) => (
                <tr role="row" key={ficha.id} className="hover:bg-gray-50">
                  <td data-label="Paciente" role="cell" className="px-4 sm:px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">{ficha.pacienteNome}</div>
                    {ficha.fichaOrigemId && (
                      <div className="text-xs text-sky-700 mt-1">Gerada a partir de outra ficha</div>
                    )}
                  </td>
                  <td data-label="Profissional atual" role="cell" className="px-4 sm:px-6 py-4 text-sm text-gray-900">{ficha.profissionalNome}</td>
                  <td data-label="Tipo" role="cell" className="hidden lg:table-cell px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTipoAssistenciaColor(ficha.tipoAssistencia)}`}>
                      {FichaAcompanhamentoEntity.formatarTipoAssistencia(ficha.tipoAssistencia)}
                    </span>
                  </td>
                  <td data-label="Início" role="cell" className="hidden sm:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(ficha.dataInicio).toLocaleDateString('pt-BR')}
                  </td>
                  <td data-label="Status" role="cell" className="px-4 sm:px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${STATUS_COLORS[ficha.status] || 'bg-gray-100 text-gray-800'}`}>
                      {STATUS_LABELS[ficha.status] || ficha.status}
                    </span>
                  </td>
                  <td data-label="Ações" role="cell" className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => setTransferFicha(ficha)}
                      className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-900"
                    >
                      <HiArrowPath className="w-4 h-4" />
                      Novo atendimento
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {fichasFiltradas.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="fichas"
        />
      )}

      <NovoAtendimentoModal
        isOpen={Boolean(transferFicha)}
        ficha={transferFicha}
        createdBy={currentUser?.id || currentUser?.email || 'sistema'}
        onClose={() => setTransferFicha(null)}
        onCreated={(created) => {
          setFichas(prev => [created, ...prev]);
        }}
      />
    </div>
  );
};

export default NovosAtendimentosTab;
