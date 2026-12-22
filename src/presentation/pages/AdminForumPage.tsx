import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { MessagesSquare, Tags, ShieldCheck, ChartNoAxesCombined, Eye, Trash2 } from 'lucide-react';
import { SectionTabs } from '../components/common/SectionTabs';
// Presentation Page - Admin Forum
// Forum management dashboard for administrators

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { SystemModule, PermissionAction } from '@/domain/entities/Permission';
import { format as formatDate } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { useConfirmDialog } from '../components/ConfirmDialog';
import {
  ForumTopic,
  ForumCategory,
  ForumStats,
  TopicStatus
} from '@modules/content-management/forum/domain/entities/Forum';
import {
  forumService,
  TopicFilters
} from '@modules/content-management/forum/infrastructure/services/ForumService';
import { usePagination } from '../hooks/usePagination';
import { Pagination } from '../components/common/Pagination';
import { CreateTopicModal } from '../components/CreateTopicModal';
import { CreateForumCategoryModal } from '@modules/content-management/forum/presentation/components/CreateForumCategoryModal';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import PageShell from '../components/common/PageShell';

export const AdminForumPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { hasPermission, loading: permissionsLoading } = usePermissions();
  const { confirm } = useConfirmDialog();

  // Permission checks
  const canView = hasPermission(SystemModule.Forum, PermissionAction.View);
  const canCreate = hasPermission(SystemModule.Forum, PermissionAction.Create);
  const canDelete = hasPermission(SystemModule.Forum, PermissionAction.Delete);
  const canManage = hasPermission(SystemModule.Forum, PermissionAction.Manage);

  const [loading, setLoading] = useState(true);
  const [topics, setTopics] = useState<ForumTopic[]>([]);
  const [categories, setCategories] = useState<ForumCategory[]>([]);
  const [stats, setStats] = useState<ForumStats | null>(null);
  const [selectedTab, setSelectedTab] = useState('topics');
  const [filters, _setFilters] = useState<TopicFilters>({});
  const [showCreateTopicModal, setShowCreateTopicModal] = useState(false);
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [_hasMore, setHasMore] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const { paginatedItems: paginatedTopics, currentPage: topicsCurrentPage, totalPages: topicsTotalPages, totalItems: topicsTotalItems, pageSize: topicsPageSize, setCurrentPage: setTopicsCurrentPage, setPageSize: setTopicsPageSize } = usePagination(topics);

  // Helper function to safely format dates
  const safeFormatDate = (date: Date | undefined, format: string) => {
    if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
      return 'Data inválida';
    }
    return formatDate(date, format, { locale: ptBR });
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load topics
      const { topics: topicsData, hasMore: more } = await forumService.getTopics(filters);
      setTopics(topicsData);
      setHasMore(more);

      // Load categories
      const categoriesData = await forumService.getCategories(false);
      setCategories(categoriesData);

      // Load stats
      const statsData = await forumService.getForumStats();
      setStats(statsData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateTopicStatus = async (topicId: string, status: TopicStatus) => {
    const topic = topics.find(t => t.id === topicId);
    try {
      await forumService.updateTopic(topicId, { status });
      await loggingService.logDatabase('info', 'Forum topic status changed',
        `Topic: ${topic?.title}, Status: ${status}`, currentUser as any);
      await loadData();
    } catch (error) {
      console.error('Error updating topic status:', error);
      await loggingService.logDatabase('error', 'Failed to update forum topic status',
        `Topic: ${topic?.title}, ID: ${topicId}, Error: ${error}`, currentUser as any);
      toast.error('Erro ao atualizar status do tópico');
    }
  };

  const handleTogglePin = async (topic: ForumTopic) => {
    try {
      await forumService.updateTopic(topic.id, { isPinned: !topic.isPinned });
      await loggingService.logDatabase('info', 'Forum topic pin toggled',
        `Topic: ${topic.title}`, currentUser as any);
      await loadData();
    } catch (error) {
      console.error('Error toggling pin:', error);
      await loggingService.logDatabase('error', 'Failed to toggle forum topic pin',
        `Topic: ${topic.title}, ID: ${topic.id}, Error: ${error}`, currentUser as any);
      toast.error('Erro ao fixar/desfixar tópico');
    }
  };

  const handleToggleLock = async (topic: ForumTopic) => {
    try {
      await forumService.updateTopic(topic.id, { isLocked: !topic.isLocked });
      await loggingService.logDatabase('info', 'Forum topic lock toggled',
        `Topic: ${topic.title}`, currentUser as any);
      await loadData();
    } catch (error) {
      console.error('Error toggling lock:', error);
      await loggingService.logDatabase('error', 'Failed to toggle forum topic lock',
        `Topic: ${topic.title}, ID: ${topic.id}, Error: ${error}`, currentUser as any);
      toast.error('Erro ao bloquear/desbloquear tópico');
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    const confirmed = await confirm({
      title: 'Confirmação',
      message: 'Tem certeza que deseja excluir este tópico?',
      variant: 'danger'
    });
    if (!confirmed) return;

    const topic = topics.find(t => t.id === topicId);
    try {
      await forumService.deleteTopic(topicId);
      await loggingService.logDatabase('warning', 'Forum topic deleted',
        `Topic: ${topic?.title}, ID: ${topicId}`, currentUser as any);
      await loadData();
    } catch (error) {
      console.error('Error deleting topic:', error);
      await loggingService.logDatabase('error', 'Failed to delete forum topic',
        `Topic: ${topic?.title}, ID: ${topicId}, Error: ${error}`, currentUser as any);
      toast.error('Erro ao excluir tópico');
    }
  };

  const tabs = [
    { id: 'topics', label: 'Tópicos', icon: MessagesSquare },
    { id: 'categories', label: 'Categorias', icon: Tags },
    { id: 'moderation', label: 'Moderação', icon: ShieldCheck },
    { id: 'stats', label: 'Estatísticas', icon: ChartNoAxesCombined }
  ];

  const renderStatsCards = () => {
    if (!stats) return null;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total de Tópicos</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalTopics}</p>
            </div>
            <div className="text-3xl"><InterfaceIcon name="messageCircle" /></div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total de Respostas</p>
              <p className="text-2xl font-bold text-blue-600">{stats.totalReplies}</p>
            </div>
            <div className="text-3xl"><InterfaceIcon name="messageCircle" /></div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total de Usuários</p>
              <p className="text-2xl font-bold text-green-600">{stats.totalUsers}</p>
            </div>
            <div className="text-3xl"><InterfaceIcon name="usersRound" /></div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total de Visualizações</p>
              <p className="text-2xl font-bold text-purple-600">{stats.totalViews}</p>
            </div>
            <div className="text-3xl"><Eye size={17} className="inline-block align-middle" aria-hidden="true" /></div>
          </div>
        </div>
      </div>
    );
  };

  const getStatusColor = (status: TopicStatus) => {
    switch (status) {
      case TopicStatus.PUBLISHED:
        return 'bg-green-100 text-green-800';
      case TopicStatus.PENDING_APPROVAL:
        return 'bg-yellow-100 text-yellow-800';
      case TopicStatus.REJECTED:
        return 'bg-red-100 text-red-800';
      case TopicStatus.ARCHIVED:
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  const getStatusLabel = (status: TopicStatus) => {
    switch (status) {
      case TopicStatus.PUBLISHED:
        return 'Publicado';
      case TopicStatus.PENDING_APPROVAL:
        return 'Pendente';
      case TopicStatus.REJECTED:
        return 'Rejeitado';
      case TopicStatus.ARCHIVED:
        return 'Arquivado';
      default:
        return status;
    }
  };

  const renderTopics = () => {
    if (loading) {
      return (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>
      );
    }

    if (topics.length === 0) {
      return (
        <div className="text-center py-12">
          <div className="text-5xl mb-4"><InterfaceIcon name="messageCircle" /></div>
          <p className="text-gray-600 mb-4">Nenhum tópico encontrado</p>
          {canCreate && (
            <button
              onClick={() => setShowCreateTopicModal(true)}
              className="screen-primary text-sm"
            >
              Criar Primeiro Tópico
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {openMenuId && (
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpenMenuId(null)}
          />
        )}
        {paginatedTopics.map(topic => (
          <div key={topic.id} className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  {topic.isPinned && <span className="text-yellow-500"><InterfaceIcon name="pin" /></span>}
                  {topic.isLocked && <span className="text-red-500"><InterfaceIcon name="lockKeyhole" /></span>}
                  <h3 className="text-lg font-semibold text-gray-900">{topic.title}</h3>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(topic.status)}`}>
                    {getStatusLabel(topic.status)}
                  </span>
                </div>
                
                <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
                  <span className="flex items-center gap-1">
                    <span><InterfaceIcon name={topic.category.icon} /></span>
                    {topic.category.name}
                  </span>
                  <span>Por {topic.authorName}</span>
                  <span>{safeFormatDate(topic.createdAt, "d 'de' MMM")}</span>
                  <span className="flex items-center gap-1">
                    <Eye size={17} className="inline-block align-middle" aria-hidden="true" /> {topic.viewCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <InterfaceIcon name="messageCircle" /> {topic.replyCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <InterfaceIcon name="heart" /> {topic.likes.length}
                  </span>
                </div>

                <p className="text-gray-700 line-clamp-2 mb-3">
                  {topic.content}
                </p>

                {topic.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {topic.tags.map(tag => (
                      <span key={tag} className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {canManage && (
                  <button
                    onClick={() => handleTogglePin(topic)}
                    className={`p-2 rounded-lg ${
                      topic.isPinned ? 'text-yellow-600 hover:bg-yellow-50' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                    title={topic.isPinned ? 'Desfixar' : 'Fixar'}
                  >
                    <InterfaceIcon name="pin" />
                  </button>
                )}
                {canManage && (
                  <button
                    onClick={() => handleToggleLock(topic)}
                    className={`p-2 rounded-lg ${
                      topic.isLocked ? 'text-red-600 hover:bg-red-50' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                    title={topic.isLocked ? 'Desbloquear' : 'Bloquear'}
                  >
                    <InterfaceIcon name="lockKeyhole" />
                  </button>
                )}

                {(canManage || canDelete) && (
                  <div className="relative">
                    <button
                      onClick={() => setOpenMenuId(openMenuId === topic.id ? null : topic.id)}
                      className={`p-2 rounded-lg ${
                        openMenuId === topic.id ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:bg-gray-100'
                      }`}
                      title="Ações"
                    >
                      <InterfaceIcon name="settings" />
                    </button>
                    {openMenuId === topic.id && (
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-20">
                        <div className="py-1">
                          {canManage && (
                            <>
                              <button
                                onClick={() => { setOpenMenuId(null); handleUpdateTopicStatus(topic.id, TopicStatus.PUBLISHED); }}
                                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                              >
                                <InterfaceIcon name="circleCheck" /> Aprovar
                              </button>
                              <button
                                onClick={() => { setOpenMenuId(null); handleUpdateTopicStatus(topic.id, TopicStatus.REJECTED); }}
                                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                              >
                                <InterfaceIcon name="circleX" /> Rejeitar
                              </button>
                              <button
                                onClick={() => { setOpenMenuId(null); handleUpdateTopicStatus(topic.id, TopicStatus.ARCHIVED); }}
                                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                              >
                                <InterfaceIcon name="package" /> Arquivar
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <>
                              {canManage && <hr className="my-1" />}
                              <button
                                onClick={() => { setOpenMenuId(null); handleDeleteTopic(topic.id); }}
                                className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                              >
                                <Trash2 size={17} aria-hidden="true" className="inline-block align-middle" /> Excluir
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Pagination */}
        <Pagination
          currentPage={topicsCurrentPage}
          totalPages={topicsTotalPages}
          totalItems={topicsTotalItems}
          pageSize={topicsPageSize}
          onPageChange={setTopicsCurrentPage}
          onPageSizeChange={setTopicsPageSize}
          itemLabel="tópicos"
        />
      </div>
    );
  };

  const renderCategories = () => {
    if (categories.length === 0) {
      return (
        <div className="text-center py-12">
          <div className="text-5xl mb-4"><InterfaceIcon name="tags" /></div>
          <p className="text-gray-600 mb-4">Nenhuma categoria encontrada</p>
          {canCreate && (
            <button
              onClick={() => setShowCreateCategoryModal(true)}
              className="screen-primary text-sm"
            >
              Criar Primeira Categoria
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map(category => (
          <div key={category.id} className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center gap-3 mb-3">
              <div 
                className="w-12 h-12 rounded-lg flex items-center justify-center text-2xl"
                style={{ backgroundColor: category.color + '20', color: category.color }}
              >
                <InterfaceIcon name={category.icon} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900">{category.name}</h3>
                <p className="text-sm text-gray-600">{category.description}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="text-center">
                <div className="text-lg font-bold text-blue-600">{category.topicCount}</div>
                <div className="text-gray-600">Tópicos</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-bold text-green-600">{category.replyCount}</div>
                <div className="text-gray-600">Respostas</div>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                category.isActive 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-gray-100 text-gray-800'
              }`}>
                {category.isActive ? 'Ativa' : 'Inativa'}
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderModeration = () => {
    const pendingTopics = topics.filter(topic => topic.status === TopicStatus.PENDING_APPROVAL);

    return (
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">Tópicos Pendentes de Aprovação</h3>
          {pendingTopics.length === 0 ? (
            <p className="text-gray-600">Nenhum tópico pendente de aprovação</p>
          ) : (
            <div className="space-y-3">
              {pendingTopics.map(topic => (
                <div key={topic.id} className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-200 rounded">
                  <div>
                    <h4 className="font-medium">{topic.title}</h4>
                    <p className="text-sm text-gray-600">Por {topic.authorName}</p>
                  </div>
                  {canManage && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleUpdateTopicStatus(topic.id, TopicStatus.PUBLISHED)}
                        className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
                      >
                        Aprovar
                      </button>
                      <button
                        onClick={() => handleUpdateTopicStatus(topic.id, TopicStatus.REJECTED)}
                        className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                      >
                        Rejeitar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderStats = () => {
    if (!stats) return null;

    return (
      <div className="space-y-6">
        {/* Popular Topics */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">Tópicos Populares</h3>
          <div className="space-y-3">
            {stats.popularTopics.map(topic => (
              <div key={topic.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <p className="font-medium text-gray-900">{topic.title}</p>
                  <p className="text-sm text-gray-600">
                    {safeFormatDate(topic.createdAt, "d 'de' MMMM")}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-500">
                  <span><Eye size={17} className="inline-block align-middle" aria-hidden="true" /> {topic.viewCount}</span>
                  <span><InterfaceIcon name="messageCircle" /> {topic.replyCount}</span>
                  <span><InterfaceIcon name="heart" /> {topic.likes.length}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">Atividade Recente</h3>
          <div className="space-y-3">
            {stats.recentActivity.map(activity => (
              <div key={activity.id} className="flex items-center gap-3 p-2">
                <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                  <InterfaceIcon name="userRound" />
                </div>
                <div>
                  <p className="text-sm text-gray-900">
                    <span className="font-medium">{activity.userName}</span> {activity.description}
                  </p>
                  <p className="text-xs text-gray-500">
                    {safeFormatDate(activity.timestamp, "d 'de' MMM 'às' HH:mm")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Permission loading state
  if (permissionsLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        <span className="ml-2 text-gray-600">Verificando permissões...</span>
      </div>
    );
  }

  // Access denied if user cannot view forum
  if (!canView) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4"><InterfaceIcon name="ban" /></div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Acesso Negado</h2>
          <p className="text-gray-600">Você não tem permissão para visualizar o fórum.</p>
        </div>
      </div>
    );
  }

  return (
    <PageShell
      title="Gerenciar Fórum"
      subtitle="Administre tópicos, categorias e modere discussões"
      actions={
        <>
          <div className="flex space-x-3">
                        {canCreate && (
                          <button
                            onClick={() => setShowCreateCategoryModal(true)}
                            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                          >
                            <InterfaceIcon name="tags" /> Nova Categoria
                          </button>
                        )}
                        {canCreate && (
                          <button
                            onClick={() => setShowCreateTopicModal(true)}
                            className="screen-primary text-sm"
                          >
                            <MessagesSquare size={17} aria-hidden="true" /> Novo Tópico
                          </button>
                        )}
                      </div>
        </>
      }
    >


        {/* Statistics Cards */}
        {renderStatsCards()}

        {/* Content Tabs */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="border-b border-gray-200">
            <SectionTabs label="Seções da administração do fórum" active={selectedTab} onChange={setSelectedTab} items={tabs} />
          </div>

          <div className="p-6">
            {selectedTab === 'topics' && renderTopics()}
            {selectedTab === 'categories' && renderCategories()}
            {selectedTab === 'moderation' && renderModeration()}
            {selectedTab === 'stats' && renderStats()}
          </div>
        </div>
      


      {/* Modals */}
      {showCreateTopicModal && (
        <CreateTopicModal
          isOpen={showCreateTopicModal}
          onClose={() => setShowCreateTopicModal(false)}
          onTopicCreated={loadData}
          currentUser={currentUser}
          categories={categories}
        />
      )}

      {showCreateCategoryModal && (
        <CreateForumCategoryModal
          isOpen={showCreateCategoryModal}
          onClose={() => setShowCreateCategoryModal(false)}
          onCategoryCreated={loadData}
          currentUser={currentUser}
        />
      )}
    
    </PageShell>
  );
};