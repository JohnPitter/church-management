import { LoadingState } from '../components/common/LoadingState';
// Presentation Page - Public Forum
// Public forum page for community discussions

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { SystemModule, PermissionAction } from '../../domain/entities/Permission';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { 
  ForumTopic,
  ForumCategory,
  ForumReply,
  TopicStatus,
  ReplyStatus
} from '@modules/content-management/forum/domain/entities/Forum';
import { 
  forumService,
  TopicFilters
} from '@modules/content-management/forum/infrastructure/services/ForumService';
import { CreateTopicModal } from '../components/CreateTopicModal';
import PageShell from '../components/common/PageShell';
import { ForumCategories, ForumCategoryIcon } from '../components/forum/ForumCategories';
import { ForumReplyCard, ForumTopicCard } from '../components/forum/ForumDiscussion';
import toast from 'react-hot-toast';
import { usePagination } from '../hooks/usePagination';
import { Pagination } from '../components/common/Pagination';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';

export const Forum: React.FC = () => {
  const { currentUser } = useAuth();
  const { hasPermission } = usePermissions();
  const navigate = useNavigate();
  const canCreate = hasPermission(SystemModule.Forum, PermissionAction.Create);
  const { categorySlug, topicId } = useParams();

  const [loading, setLoading] = useState(true);
  const [indexBuilding, setIndexBuilding] = useState(false);
  const [categories, setCategories] = useState<ForumCategory[]>([]);
  const [topics, setTopics] = useState<ForumTopic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<ForumTopic | null>(null);
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [showCreateTopicModal, setShowCreateTopicModal] = useState(false);
  const [newReply, setNewReply] = useState('');
  const [filters, _setFilters] = useState<TopicFilters>({ status: TopicStatus.PUBLISHED });
  const viewMode = topicId ? 'topic' : categorySlug ? 'topics' : 'categories';

  const {
    currentPage, pageSize, totalItems, totalPages, paginatedItems: paginatedTopics,
    setCurrentPage, setPageSize
  } = usePagination(topics, { initialPageSize: 12 });

  useEffect(() => {
    if (topicId) {
      loadTopicAndReplies(topicId);
    } else if (categorySlug) {
      loadCategoryTopics(categorySlug);
    } else {
      loadInitialData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categorySlug, topicId]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const categoriesData = await forumService.getCategories(true);
      setCategories(categoriesData);
      setLoading(false);
      setIndexBuilding(false);
    } catch (error) {
      console.error('Error loading initial data:', error);
      // If index is building, show a message instead of infinite loading
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage && errorMessage.includes('index is currently building')) {
        setIndexBuilding(true);
        setCategories([]);
      } else {
        setCategories([]);
      }
      setLoading(false);
    }
  };

  const loadCategoryTopics = async (slug: string) => {
    setLoading(true);
    try {
      const available = categories.length ? categories : await forumService.getCategories(true);
      setCategories(available);
      const category = available.find(item => item.slug === slug);
      if (!category) {
        setTopics([]);
        return;
      }

      const { topics: topicsData } = await forumService.getTopics({
        ...filters,
        categoryId: category.id
      });
      
      setTopics(topicsData);
    } catch (error) {
      console.error('Error loading category topics:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage && errorMessage.includes('index is currently building')) {
        setIndexBuilding(true);
        setTopics([]);
      } else {
        setTopics([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadTopicAndReplies = async (id: string) => {
    setLoading(true);
    try {
      // Load topic
      const topic = await forumService.getTopic(id);
      if (!topic) {
        navigate('/forum');
        return;
      }
      
      setSelectedTopic(topic);
      
      // Increment view count
      void forumService.incrementViewCount(id).catch(error => console.error('Error updating topic views:', error));
      
      // Load replies
      const { replies: repliesData } = await forumService.getReplies(id);
      setReplies(repliesData);
    } catch (error) {
      console.error('Error loading topic:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage && errorMessage.includes('index is currently building')) {
        setIndexBuilding(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLikeTopic = async (topicId: string) => {
    if (!currentUser) {
      toast.error('Você precisa estar logado para curtir');
      return;
    }

    try {
      await forumService.toggleTopicLike(topicId, currentUser.id);
      
      // Reload topic if viewing it
      if (selectedTopic && selectedTopic.id === topicId) {
        const updatedTopic = await forumService.getTopic(topicId);
        if (updatedTopic) setSelectedTopic(updatedTopic);
      }
      
      // Reload topics list
      if (viewMode === 'topics' && categorySlug) {
        loadCategoryTopics(categorySlug);
      }
    } catch (error) {
      console.error('Error liking topic:', error);
    }
  };

  const handleLikeReply = async (replyId: string) => {
    if (!currentUser) {
      toast.error('Você precisa estar logado para curtir');
      return;
    }

    try {
      await forumService.toggleReplyLike(replyId, currentUser.id);
      
      // Reload replies
      if (selectedTopic) {
        const { replies: repliesData } = await forumService.getReplies(selectedTopic.id);
        setReplies(repliesData);
      }
    } catch (error) {
      console.error('Error liking reply:', error);
    }
  };

  const handleCreateReply = async () => {
    if (!currentUser || !selectedTopic || !newReply.trim()) {
      return;
    }

    if (selectedTopic.isLocked) {
      toast.error('Este tópico está bloqueado para novas respostas');
      return;
    }

    try {
      const replyData = {
        topicId: selectedTopic.id,
        content: newReply.trim(),
        authorId: currentUser.id,
        authorName: currentUser.displayName || currentUser.email || 'Usuário',
        authorEmail: currentUser.email || '',
        authorAvatar: currentUser.photoURL,
        status: ReplyStatus.PUBLISHED, // Auto-publish for authenticated users
        attachments: []
      };

      await forumService.createReply(replyData);

      // Log successful reply creation
      await loggingService.logDatabase('info', 'Forum reply created', `Topic ID: ${selectedTopic.id}`, currentUser as any);

      setNewReply('');

      // Reload replies
      const { replies: repliesData } = await forumService.getReplies(selectedTopic.id);
      setReplies(repliesData);

      // Reload topic to update reply count
      const updatedTopic = await forumService.getTopic(selectedTopic.id);
      if (updatedTopic) setSelectedTopic(updatedTopic);
    } catch (error) {
      console.error('Error creating reply:', error);
      toast.error('Erro ao criar resposta');
    }
  };

  const currentCategory = categories.find(category => category.slug === categorySlug);
  const canStartTopic = canCreate && viewMode !== 'topic';
  const showComposer = currentUser && selectedTopic && !selectedTopic.isLocked;

  return <PageShell title="Fórum" subtitle="Participe das discussões da nossa comunidade"
    contentClassName="forum-screen"
    actions={canStartTopic && <button className="screen-primary" type="button" onClick={() => setShowCreateTopicModal(true)}>
      <MessageSquarePlus size={18} aria-hidden="true" /> Novo Tópico
    </button>}>
    {indexBuilding ? <div className="screen-empty" role="status">
      <MessagesSquare size={26} aria-hidden="true" /><h2>Preparando o Fórum</h2>
      <p>O fórum está sendo configurado. Recarregue a página em alguns minutos.</p>
      <button type="button" className="post-read" onClick={() => window.location.reload()}>Recarregar página</button>
    </div> : loading ? <LoadingState label="Carregando fórum..." /> : <>
      {viewMode !== 'categories' && <nav className="forum-breadcrumb" aria-label="Caminho da discussão">
        <Link to="/forum"><ArrowLeft size={17} aria-hidden="true" /> Categorias</Link>
        {viewMode === 'topic' && selectedTopic && <Link to={`/forum/${selectedTopic.category.slug}`}>{selectedTopic.category.name}</Link>}
      </nav>}
      {viewMode === 'categories' && <ForumCategories categories={categories} />}
      {viewMode === 'topics' && <>
        {currentCategory && <div className="forum-category-banner">
          <ForumCategoryIcon slug={currentCategory.slug} />
          <div><h2>{currentCategory.name}</h2><p>{currentCategory.description}</p></div>
        </div>}
        {!topics.length ? <div className="screen-empty">
          <MessagesSquare size={26} aria-hidden="true" /><h2>Nenhum tópico nesta categoria ainda</h2>
          {canCreate && <button type="button" className="post-read" onClick={() => setShowCreateTopicModal(true)}>Criar Primeiro Tópico</button>}
        </div> : <>
          <div className="forum-discussion">{paginatedTopics.map(topic => <ForumTopicCard key={topic.id} topic={topic}
            userId={currentUser?.id} onLike={() => handleLikeTopic(topic.id)} preview />)}</div>
          <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize}
            onPageChange={setCurrentPage} onPageSizeChange={setPageSize} itemLabel="tópicos" />
        </>}
      </>}
      {viewMode === 'topic' && (selectedTopic ? <div className="forum-discussion">
        <ForumTopicCard topic={selectedTopic} userId={currentUser?.id} onLike={() => handleLikeTopic(selectedTopic.id)} />
        <h3 className="forum-section-title">Respostas ({selectedTopic.replyCount})</h3>
        {replies.map(reply => <ForumReplyCard key={reply.id} reply={reply} userId={currentUser?.id} onLike={() => handleLikeReply(reply.id)} />)}
        {showComposer && <form className="forum-post" onSubmit={event => { event.preventDefault(); void handleCreateReply(); }}>
          <label htmlFor="forum-reply">Sua Resposta</label>
          <textarea id="forum-reply" rows={4} value={newReply} placeholder="Escreva sua resposta..."
            onChange={event => setNewReply(event.target.value)} />
          <button className="screen-primary" type="submit" disabled={!newReply.trim()}>Enviar Resposta</button>
        </form>}
        {selectedTopic.isLocked && <p className="forum-notice"><LockKeyhole size={18} aria-hidden="true" /> Este tópico está bloqueado para novas respostas</p>}
        {!currentUser && !selectedTopic.isLocked && <p className="forum-notice"><Link to="/login">Faça login</Link> para participar da discussão</p>}
      </div> : <div role="alert" className="screen-empty">Não foi possível abrir a discussão.</div>)}
    </>}
    {showCreateTopicModal && <CreateTopicModal isOpen onClose={() => setShowCreateTopicModal(false)}
      onTopicCreated={() => viewMode === 'topics' && categorySlug ? loadCategoryTopics(categorySlug) : loadInitialData()}
      currentUser={currentUser} categories={categories} />}
  </PageShell>;
};
