import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { Trash2 } from 'lucide-react';
import { LoadingState } from '../components/common/LoadingState';
// Presentation Page - Admin System Logs
// System logs and activity monitoring interface

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { SystemModule, PermissionAction } from '@/domain/entities/Permission';
import { format as formatDate } from 'date-fns';
import { FirebaseLogRepository, SystemLog } from '@modules/shared-kernel/logging/infrastructure/repositories/FirebaseLogRepository';
import { LogSeederService } from '@modules/shared-kernel/logging/infrastructure/services/LogSeederService';
import toast from 'react-hot-toast';
import { useConfirmDialog } from '../components/ConfirmDialog';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import PageShell from '../components/common/PageShell';

export const AdminLogsPage: React.FC = () => {
  const { currentUser: _currentUser } = useAuth();
  const { hasPermission, loading: permissionsLoading } = usePermissions();

  // Permission checks
  const canView = hasPermission(SystemModule.Logs, PermissionAction.View);
  const canManage = hasPermission(SystemModule.Logs, PermissionAction.Manage);
  const { confirm } = useConfirmDialog();
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [selectedDate, setSelectedDate] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  const logRepository = useMemo(() => new FirebaseLogRepository(), []);
  const _logSeederService = useMemo(() => new LogSeederService(), []);

  const levels = ['all', 'error', 'warning', 'info', 'debug'];
  const categories = ['all', 'auth', 'database', 'api', 'system', 'user_action', 'security'];

  // Load logs on component mount
  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const allLogs = await logRepository.findAll();
      setLogs(allLogs);
    } catch (error) {
      console.error('Error loading logs:', error);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter(log => {
    const matchesLevel = selectedLevel === 'all' || log.level === selectedLevel;
    const matchesCategory = selectedCategory === 'all' || log.category === selectedCategory;
    const matchesSearch = log.message.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                         (log.details && log.details.toLowerCase().includes(debouncedSearch.toLowerCase())) ||
                         (log.userEmail && log.userEmail.toLowerCase().includes(debouncedSearch.toLowerCase()));
    const matchesDate = !selectedDate || formatDate(log.timestamp, 'yyyy-MM-dd') === selectedDate;

    return matchesLevel && matchesCategory && matchesSearch && matchesDate;
  });

  // Pagination calculation
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedLogs = filteredLogs.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedLevel, selectedCategory, debouncedSearch, selectedDate]);

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error': return 'bg-red-100 text-red-800';
      case 'warning': return 'bg-yellow-100 text-yellow-800';
      case 'info': return 'bg-blue-100 text-blue-800';
      case 'debug': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'error': return '🚨';
      case 'warning': return '⚠️';
      case 'info': return 'ℹ️';
      case 'debug': return '🔍';
      default: return '📝';
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'auth': return 'bg-green-100 text-green-800';
      case 'database': return 'bg-purple-100 text-purple-800';
      case 'api': return 'bg-indigo-100 text-indigo-800';
      case 'system': return 'bg-orange-100 text-orange-800';
      case 'user_action': return 'bg-blue-100 text-blue-800';
      case 'security': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'auth': return '🔐';
      case 'database': return '🗄️';
      case 'api': return '🔗';
      case 'system': return '⚙️';
      case 'user_action': return '👤';
      case 'security': return '🛡️';
      default: return '📋';
    }
  };

  const handleClearLogs = async () => {
    const confirmed = await confirm({ title: 'Confirmação', message: 'Tem certeza que deseja limpar todos os logs? Esta ação não pode ser desfeita.', variant: 'danger' });
    if (!confirmed) return;

    setLoading(true);
    try {
      await logRepository.clearAll();
      setLogs([]);
      toast.success('Logs limpos com sucesso!');
    } catch (error) {
      console.error('Error clearing logs:', error);
      toast.error('Erro ao limpar logs.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportLogs = async (format: 'json' | 'csv') => {
    setLoading(true);
    try {
      const logsToExport = filteredLogs.length > 0 ? filteredLogs : logs;
      
      if (format === 'json') {
        const jsonData = JSON.stringify(logsToExport, null, 2);
        const blob = new Blob([jsonData], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `logs-${formatDate(new Date(), 'yyyy-MM-dd-HH-mm-ss')}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        // CSV export
        const headers = ['Timestamp', 'Level', 'Category', 'Message', 'Details', 'User Email', 'IP Address'];
        const csvData = [
          headers.join(','),
          ...logsToExport.map(log => [
            formatDate(log.timestamp, 'yyyy-MM-dd HH:mm:ss'),
            log.level,
            log.category,
            `"${log.message.replace(/"/g, '""')}"`,
            `"${(log.details || '').replace(/"/g, '""')}"`,
            log.userEmail || '',
            log.ipAddress || ''
          ].join(','))
        ].join('\n');
        
        const blob = new Blob([csvData], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `logs-${formatDate(new Date(), 'yyyy-MM-dd-HH-mm-ss')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
      
      toast.success(`Logs exportados em ${format.toUpperCase()} com sucesso!`);
    } catch (error) {
      console.error('Error exporting logs:', error);
      toast.error('Erro ao exportar logs.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    await loadLogs();
  };


  // Auto-refresh functionality
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (autoRefresh) {
      interval = setInterval(() => {
        loadLogs();
      }, 30000); // Refresh every 30 seconds
    }
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh]);

  const getLogStats = () => {
    const total = logs.length;
    const errors = logs.filter(log => log.level === 'error').length;
    const warnings = logs.filter(log => log.level === 'warning').length;
    const today = logs.filter(log => formatDate(log.timestamp, 'yyyy-MM-dd') === formatDate(new Date(), 'yyyy-MM-dd')).length;
    
    return { total, errors, warnings, today };
  };

  const stats = getLogStats();

  // Show loading while checking permissions
  if (permissionsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Verificando permissões...</p>
        </div>
      </div>
    );
  }

  // Check view permission
  if (!canView) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4"><InterfaceIcon name="lockKeyhole" /></div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Acesso Negado</h2>
          <p className="text-gray-600">Você não tem permissão para acessar esta página.</p>
        </div>
      </div>
    );
  }

  return (
    <PageShell
      title="Logs do Sistema"
      subtitle="Monitore atividades e eventos do sistema"
      actions={
        <>
          <div className="flex space-x-3">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={autoRefresh}
                            onChange={(e) => setAutoRefresh(e.target.checked)}
                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">Auto-atualizar</span>
                        </label>
                        <button
                          onClick={handleRefresh}
                          disabled={loading}
                          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                        >
                          <InterfaceIcon name="refreshCw" /> Atualizar
                        </button>
                        {canManage && (
                          <button
                            onClick={() => handleExportLogs('json')}
                            disabled={loading}
                            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                          >
                            <InterfaceIcon name="fileText" /> Exportar
                          </button>
                        )}
                      </div>
        </>
      }
    >
        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="clipboardList" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total de Logs</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="siren" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Erros</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.errors}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="triangleAlert" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Avisos</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.warnings}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="calendarDays" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Hoje</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.today}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white shadow rounded-lg p-6 mb-8">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Filtros</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
              <input
                type="text"
                placeholder="Buscar logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nível</label>
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="all">Todos os Níveis</option>
                {levels.slice(1).map(level => (
                  <option key={level} value={level}>
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="all">Todas as Categorias</option>
                {categories.slice(1).map(category => (
                  <option key={category} value={category}>
                    {category.replace('_', ' ').charAt(0).toUpperCase() + category.replace('_', ' ').slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Data</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div className="flex items-end">
              {canManage ? (
                <button
                  onClick={handleClearLogs}
                  disabled={loading}
                  className="w-full px-4 py-2 border border-red-300 rounded-md shadow-sm text-sm font-medium text-red-700 bg-white hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={17} aria-hidden="true" className="inline-block align-middle" /> Limpar Logs
                </button>
              ) : (
                <span className="text-xs text-gray-400 py-2">Sem permissão para limpar</span>
              )}
            </div>
          </div>
        </div>

        {/* Logs Table */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">
              Logs ({filteredLogs.length})
            </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table role="table" className="managed-table managed-table-stacked w-full">
              <thead className="bg-gray-50">
                <tr role="row">
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Timestamp
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nível
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Categoria
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Mensagem
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Usuário
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    IP
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading && logs.length === 0 ? (
                  <tr role="row">
                    <td role="cell" colSpan={6} className="px-6 py-12 text-center">
                      <LoadingState label="Carregando logs..." />
                    </td>
                  </tr>
                ) : paginatedLogs.length > 0 ? (
                  paginatedLogs.map((log) => (
                  <tr role="row" key={log.id} className="hover:bg-gray-50">
                    <td data-label="Timestamp" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(log.timestamp, 'dd/MM/yyyy HH:mm:ss')}
                    </td>
                    <td data-label="Nível" role="cell" className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getLevelColor(log.level)}`}>
                        <InterfaceIcon name={getLevelIcon(log.level)} /> {log.level.toUpperCase()}
                      </span>
                    </td>
                    <td data-label="Categoria" role="cell" className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getCategoryColor(log.category)}`}>
                        <InterfaceIcon name={getCategoryIcon(log.category)} /> {log.category.replace('_', ' ')}
                      </span>
                    </td>
                    <td data-label="Mensagem" role="cell" className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{log.message}</div>
                      {log.details && (
                        <div className="text-sm text-gray-500 mt-1">{log.details}</div>
                      )}
                    </td>
                    <td data-label="Usuário" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {log.userEmail || '-'}
                    </td>
                    <td data-label="IP" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {log.ipAddress || '-'}
                    </td>
                  </tr>
                  ))
                ) : null}
              </tbody>
            </table>
          </div>

          {!loading && filteredLogs.length === 0 && (
            <div className="text-center py-12">
              <span className="text-5xl text-gray-400 block"><InterfaceIcon name="clipboardList" /></span>
              <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhum log encontrado</h3>
              <p className="mt-1 text-sm text-gray-500">
                Tente ajustar os filtros ou fazer uma nova busca.
              </p>
            </div>
          )}

          {/* Pagination Controls */}
          {filteredLogs.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                {/* Items per page selector */}
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-700">Mostrar</span>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => {
                      setItemsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="border border-gray-300 rounded-md px-3 py-1 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                  <span className="text-sm text-gray-700">por página</span>
                </div>

                {/* Page info */}
                <div className="text-sm text-gray-700">
                  Mostrando <span className="font-medium">{startIndex + 1}</span> a{' '}
                  <span className="font-medium">{Math.min(endIndex, filteredLogs.length)}</span> de{' '}
                  <span className="font-medium">{filteredLogs.length}</span> resultados
                </div>

                {/* Pagination buttons */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 rounded border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Primeira página"
                  >
                    Primeira
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1 rounded border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Página anterior"
                  >
                    ← Anterior
                  </button>

                  {/* Page numbers */}
                  <div className="flex gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum: number;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }

                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`px-3 py-1 rounded border text-sm font-medium ${
                            currentPage === pageNum
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 rounded border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Próxima página"
                  >
                    Próxima →
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 rounded border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Última página"
                  >
                    Última
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      
    </PageShell>
  );
};