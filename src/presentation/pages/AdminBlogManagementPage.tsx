import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { Plus, Eye } from 'lucide-react';
import { LoadingState } from '../components/common/LoadingState';
// Presentation Page - Admin Blog Management
// Administrative interface for managing blog posts and categories

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNotificationActions } from '../hooks/useNotificationActions';
import { FirebaseBlogRepository } from '@modules/content-management/blog/infrastructure/repositories/FirebaseBlogRepository';
import { BlogPost as DomainBlogPost, PostStatus, PostVisibility } from '@modules/content-management/blog/domain/entities/BlogPost';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import { PermissionGuard } from '../components/PermissionGuard';
import { useConfirmDialog } from '../components/ConfirmDialog';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { usePagination } from '../hooks/usePagination';
import { Pagination } from '../components/common/Pagination';
import { SystemModule, PermissionAction } from '../../domain/entities/Permission';
import { MediaUploadField } from '../components/common/MediaUploadField';
import PageShell from '../components/common/PageShell';

// Presentation interface that maps to domain entities
interface PresentationBlogPost {
  id: string;
  title: string;
  content: string;
  excerpt: string;
  category: string;
  tags: string[];
  author: string;
  status: 'draft' | 'published' | 'archived';
  isHighlighted: boolean;
  viewCount: number;
  publishDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  imageURL?: string;
}

// Helper functions to map between domain and presentation layers
const mapDomainToPresentation = (domainPost: DomainBlogPost): PresentationBlogPost => {
  return {
    id: domainPost.id,
    title: domainPost.title,
    content: domainPost.content,
    excerpt: domainPost.excerpt,
    category: domainPost.categories?.[0] || 'Geral',
    tags: domainPost.tags,
    author: domainPost.author.name,
    status: domainPost.status === PostStatus.Published ? 'published' : 
            domainPost.status === PostStatus.Draft ? 'draft' : 'archived',
    isHighlighted: false, // Default value since not in domain
    viewCount: domainPost.views || 0,
    publishDate: domainPost.publishedAt,
    createdAt: domainPost.createdAt,
    updatedAt: domainPost.updatedAt,
    createdBy: domainPost.author.id,
    imageURL: domainPost.featuredImage
  };
};

export const AdminBlogManagementPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { notifyNewBlogPost } = useNotificationActions();
  const { confirm } = useConfirmDialog();
  const [posts, setPosts] = useState<PresentationBlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPost, setEditingPost] = useState<PresentationBlogPost | null>(null);

  const blogRepository = useMemo(() => new FirebaseBlogRepository(), []);

  const statuses = ['all', 'draft', 'published', 'archived'];
  const categories = ['all', 'Devocional', 'Reflexão', 'Estudo Bíblico', 'Testemunho', 'Notícias'];

  // Load blog posts from Firebase on component mount
  useEffect(() => {
    const loadPosts = async () => {
      try {
        setLoading(true);
        const domainPosts = await blogRepository.findAll();
        
        // Convert domain posts to presentation interface
        const presentationPosts: PresentationBlogPost[] = domainPosts.map(mapDomainToPresentation);
        
        setPosts(presentationPosts);
      } catch (error) {
        console.error('Error loading blog posts:', error);
        // Keep empty array on error rather than falling back to mock data
        setPosts([]);
      } finally {
        setLoading(false);
      }
    };

    loadPosts();
  }, [blogRepository]);

  const filteredPosts = posts.filter(post => {
    const matchesStatus = selectedStatus === 'all' || post.status === selectedStatus;
    const matchesCategory = selectedCategory === 'all' || post.category === selectedCategory;
    const matchesSearch = post.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                         post.content.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                         post.tags.some(tag => tag.toLowerCase().includes(debouncedSearch.toLowerCase()));
    return matchesStatus && matchesCategory && matchesSearch;
  });

  const {
    paginatedItems: paginatedPosts,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setCurrentPage,
    setPageSize,
  } = usePagination(filteredPosts);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'bg-green-100 text-green-800';
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'archived': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'published': return 'Publicado';
      case 'draft': return 'Rascunho';
      case 'archived': return 'Arquivado';
      default: return status;
    }
  };

  const handleStatusChange = async (postId: string, newStatus: string) => {
    const confirmed = await confirm({
      title: 'Confirmação',
      message: `Tem certeza que deseja alterar o status para "${getStatusText(newStatus)}"?`,
      variant: 'warning'
    });
    if (!confirmed) {
      return;
    }

    setLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));

      setPosts(prevPosts =>
        prevPosts.map(post =>
          post.id === postId
            ? {
                ...post,
                status: newStatus as PresentationBlogPost['status'],
                publishDate: newStatus === 'published' && !post.publishDate ? new Date() : post.publishDate,
                updatedAt: new Date()
              }
            : post
        )
      );

      toast.success('Status atualizado com sucesso!');
    } catch (error) {
      console.error('Error updating post status:', error);
      toast.error('Erro ao atualizar status.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleHighlight = async (postId: string) => {
    setLoading(true);
    try {
      const post = posts.find(p => p.id === postId);
      if (!post) return;

      // Update in Firebase
      await blogRepository.update(postId, { isHighlighted: !post.isHighlighted });
      
      // Update local state
      setPosts(prevPosts =>
        prevPosts.map(p =>
          p.id === postId 
            ? { ...p, isHighlighted: !p.isHighlighted, updatedAt: new Date() }
            : p
        )
      );
      
      toast.success(`Post ${!post.isHighlighted ? 'destacado' : 'removido do destaque'} com sucesso!`);
    } catch (error) {
      console.error('Error toggling highlight:', error);
      toast.error('Erro ao alterar destaque.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    const confirmed = await confirm({
      title: 'Confirmação',
      message: 'Tem certeza que deseja excluir esta postagem?',
      variant: 'danger'
    });
    if (!confirmed) {
      return;
    }

    setLoading(true);
    const post = posts.find(p => p.id === postId);
    try {
      await blogRepository.delete(postId);

      setPosts(prevPosts => prevPosts.filter(post => post.id !== postId));

      await loggingService.logDatabase('info', 'Blog post deleted successfully',
        `Post: "${post?.title}", ID: ${postId}`, currentUser);

      toast.success('Postagem excluída com sucesso!');
    } catch (error) {
      console.error('Error deleting post:', error);
      await loggingService.logDatabase('error', 'Failed to delete blog post',
        `Post: "${post?.title}", ID: ${postId}, Error: ${error}`, currentUser);
      toast.error('Erro ao excluir postagem.');
    } finally {
      setLoading(false);
    }
  };

  const handleEditPost = (post: PresentationBlogPost) => {
    setEditingPost(post);
  };

  const handleCreatePost = () => {
    setShowCreateModal(true);
  };

  const handleUpdatePost = async (formData: Partial<PresentationBlogPost>) => {
    if (!editingPost) return;
    
    setLoading(true);
    try {
      // Convert presentation model to domain model for update
      const domainPost: Omit<DomainBlogPost, 'id' | 'createdAt' | 'updatedAt'> = {
        title: formData.title || editingPost.title,
        content: formData.content || editingPost.content,
        excerpt: formData.excerpt || formData.content?.substring(0, 150) + '...' || editingPost.excerpt,
        author: {
          id: currentUser?.id || editingPost.createdBy,
          name: currentUser?.displayName || currentUser?.email || editingPost.author,
          photoURL: currentUser?.photoURL || undefined,
          role: 'admin'
        },
        categories: formData.category ? [formData.category] : [editingPost.category],
        tags: formData.tags || editingPost.tags,
        status: formData.status === 'published' ? PostStatus.Published : 
                formData.status === 'archived' ? PostStatus.Archived : PostStatus.Draft,
        visibility: PostVisibility.Public,
        featuredImage: formData.imageURL || editingPost.imageURL,
        publishedAt: formData.status === 'published' ? new Date() : undefined,
        likes: editingPost.viewCount || 0,
        views: editingPost.viewCount || 0,
        commentsEnabled: true,
        isHighlighted: formData.isHighlighted !== undefined ? formData.isHighlighted : editingPost.isHighlighted
      };
      
      // Update in Firebase
      await blogRepository.update(editingPost.id, domainPost);
      
      // Update local state
      const updatedPosts = posts.map(p => 
        p.id === editingPost.id 
          ? { ...editingPost, ...formData, updatedAt: new Date() }
          : p
      );
      setPosts(updatedPosts);
      
      setEditingPost(null);
      toast.success('Postagem atualizada com sucesso!');
    } catch (error) {
      console.error('Error updating post:', error);
      toast.error('Erro ao atualizar postagem. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePost = async (formData: Partial<PresentationBlogPost>) => {
    setLoading(true);
    try {
      // Convert presentation model to domain model
      const domainPost: Omit<DomainBlogPost, 'id' | 'createdAt' | 'updatedAt'> = {
        title: formData.title || '',
        content: formData.content || '',
        excerpt: formData.excerpt || formData.content?.substring(0, 150) + '...' || '',
        author: {
          id: currentUser?.id || 'admin',
          name: currentUser?.displayName || currentUser?.email || 'Admin',
          photoURL: currentUser?.photoURL || undefined,
          role: 'admin'
        },
        categories: formData.category ? [formData.category] : ['Geral'],
        tags: formData.tags || [],
        status: formData.status === 'published' ? PostStatus.Published : 
                formData.status === 'archived' ? PostStatus.Archived : PostStatus.Draft,
        visibility: PostVisibility.Public,
        featuredImage: formData.imageURL,
        publishedAt: formData.status === 'published' ? new Date() : undefined,
        likes: 0,
        views: 0,
        commentsEnabled: true,
        isHighlighted: formData.isHighlighted || false
      };
      
      // Save to Firebase
      const createdPost = await blogRepository.create(domainPost);
      
      await loggingService.logDatabase('info', 'Blog post created successfully', 
        `Post: "${createdPost.title}", Status: ${createdPost.status}, Visibility: ${createdPost.visibility}`, currentUser);
      
      // Send notification if post is published and public
      if (createdPost.status === PostStatus.Published && createdPost.visibility === PostVisibility.Public) {
        try {
          const notificationCount = await notifyNewBlogPost(
            createdPost.id, 
            createdPost.title, 
            createdPost.featuredImage
          );
          await loggingService.logApi('info', 'Blog notification sent', 
            `Post: "${createdPost.title}", Recipients: ${notificationCount}`, currentUser);
        } catch (error) {
          console.warn('Failed to send blog post notification:', error);
          await loggingService.logApi('error', 'Failed to send blog notification', 
            `Post: "${createdPost.title}", Error: ${error}`, currentUser);
        }
      }
      
      // Convert back to presentation model and update state
      const presentationPost = mapDomainToPresentation(createdPost);
      setPosts(prevPosts => [presentationPost, ...prevPosts]);
      
      setShowCreateModal(false);
      toast.success('Postagem criada com sucesso!');
    } catch (error) {
      console.error('Error creating post:', error);
      toast.error('Erro ao criar postagem. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell
      title="Gerenciar Blog"
      subtitle="Administre postagens, categorias e conteúdo do blog"
      actions={
        <>
          <PermissionGuard 
                        module={SystemModule.Blog} 
                        action={PermissionAction.Create}
                      >
                        <button
                          onClick={handleCreatePost}
                          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700"
                        >
                          <Plus size={17} className="inline-block align-middle" aria-hidden="true" /> Nova Postagem
                        </button>
                      </PermissionGuard>
        </>
      }
    >
        {/* Search and Filters */}
        <div className="mb-8">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Buscar postagens..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="all">Todos os Status</option>
                {statuses.slice(1).map(status => (
                  <option key={status} value={status}>
                    {getStatusText(status)}
                  </option>
                ))}
              </select>
              
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="all">Todas as Categorias</option>
                {categories.slice(1).map(category => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="circleCheck" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Publicados</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {posts.filter(p => p.status === 'published').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="filePenLine" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Rascunhos</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {posts.filter(p => p.status === 'draft').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="star" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Destacados</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {posts.filter(p => p.isHighlighted).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <span className="text-2xl"><Eye size={17} className="inline-block align-middle" aria-hidden="true" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total de Visualizações</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {posts.reduce((sum, p) => sum + p.viewCount, 0)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Posts Table */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">
              Postagens ({filteredPosts.length})
            </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table role="table" className="managed-table managed-table-stacked w-full">
              <thead className="bg-gray-50">
                <tr role="row">
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Postagem
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Categoria
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Autor
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Visualizações
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading && posts.length === 0 ? (
                  <tr role="row">
                    <td role="cell" colSpan={7} className="px-6 py-12 text-center">
                      <LoadingState label="Carregando postagens..." />
                    </td>
                  </tr>
                ) : paginatedPosts.length > 0 ? (
                  paginatedPosts.map((post) => (
                    <tr role="row" key={post.id}>
                    <td data-label="Postagem" role="cell" className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="h-10 w-16 record-thumbnail rounded flex items-center justify-center">
                          <span className="text-2xl text-white"><InterfaceIcon name="fileText" /></span>
                        </div>
                        <div className="ml-4">
                          <div className="flex items-center">
                            <div className="text-sm font-medium text-gray-900">{post.title}</div>
                            {post.isHighlighted && (
                              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                                <InterfaceIcon name="star" /> Destaque
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-gray-500 line-clamp-1">{post.excerpt}</div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Status" role="cell" className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={post.status}
                        onChange={(e) => handleStatusChange(post.id, e.target.value)}
                        disabled={loading}
                        className={`text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 disabled:opacity-50 ${getStatusColor(post.status)}`}
                      >
                        {statuses.slice(1).map(status => (
                          <option key={status} value={status}>
                            {getStatusText(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Categoria" role="cell" className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                        {post.category}
                      </span>
                    </td>
                    <td data-label="Autor" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {post.author}
                    </td>
                    <td data-label="Data" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div>{format(post.createdAt, "dd/MM/yyyy")}</div>
                      {post.publishDate && (
                        <div className="text-xs text-gray-400">
                          Publicado: {format(post.publishDate, "dd/MM")}
                        </div>
                      )}
                    </td>
                    <td data-label="Visualizações" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {post.viewCount.toLocaleString()}
                    </td>
                    <td data-label="Ações" role="cell" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <PermissionGuard 
                          module={SystemModule.Blog} 
                          action={PermissionAction.Update}
                        >
                          <button
                            onClick={() => handleEditPost(post)}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            Editar
                          </button>
                        </PermissionGuard>
                        
                        <PermissionGuard 
                          module={SystemModule.Blog} 
                          action={PermissionAction.Update}
                        >
                          <button
                            onClick={() => handleToggleHighlight(post.id)}
                            disabled={loading}
                            className="text-yellow-600 hover:text-yellow-900 disabled:opacity-50"
                          >
                            {post.isHighlighted ? 'Remover Destaque' : 'Destacar'}
                          </button>
                        </PermissionGuard>
                        
                        <PermissionGuard 
                          module={SystemModule.Blog} 
                          action={PermissionAction.Delete}
                        >
                          <button
                            onClick={() => handleDeletePost(post.id)}
                            disabled={loading}
                            className="text-red-600 hover:text-red-900 disabled:opacity-50"
                          >
                            Excluir
                          </button>
                        </PermissionGuard>
                      </div>
                    </td>
                  </tr>
                  ))
                ) : (
                  <tr role="row">
                    <td role="cell" colSpan={7} className="px-6 py-12 text-center">
                      <span className="text-5xl text-gray-400"><InterfaceIcon name="inbox" /></span>
                      <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhuma postagem encontrada</h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {posts.length === 0 
                          ? 'Crie sua primeira postagem para começar.' 
                          : 'Tente ajustar os filtros ou fazer uma nova busca.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="posts"
          />

        </div>
      

      {/* Create Post Modal */}
      {showCreateModal && (
        <CreatePostModal
          onSave={handleSavePost}
          onCancel={() => setShowCreateModal(false)}
          loading={loading}
        />
      )}

      {/* Edit Post Modal */}
      {editingPost && (
        <EditPostModal
          post={editingPost}
          onSave={handleUpdatePost}
          onCancel={() => setEditingPost(null)}
          loading={loading}
        />
      )}
    
    </PageShell>
  );
};

// Modal component for creating new blog posts
interface CreatePostModalProps {
  onSave: (formData: Partial<PresentationBlogPost>) => void;
  onCancel: () => void;
  loading: boolean;
}

const CreatePostModal: React.FC<CreatePostModalProps> = ({ onSave, onCancel, loading }) => {
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    excerpt: '',
    category: 'Geral',
    tags: '',
    status: 'draft' as PresentationBlogPost['status'],
    isHighlighted: false,
    imageURL: ''
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isFormValid, setIsFormValid] = useState(false);

  const categoryOptions = [
    'Geral',
    'Reflexões',
    'Estudos Bíblicos',
    'Testemunhos',
    'Eventos',
    'Avisos',
    'Oração',
    'Jovens',
    'Família',
    'Ministério'
  ];

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    if (!formData.title.trim()) {
      newErrors['title'] = 'Título é obrigatório';
      isValid = false;
    } else if (formData.title.trim().length < 5) {
      newErrors['title'] = 'Título deve ter pelo menos 5 caracteres';
      isValid = false;
    }

    if (!formData.content.trim()) {
      newErrors['content'] = 'Conteúdo é obrigatório';
      isValid = false;
    } else if (formData.content.trim().length < 50) {
      newErrors['content'] = 'Conteúdo deve ter pelo menos 50 caracteres';
      isValid = false;
    }

    setValidationErrors(newErrors);
    setIsFormValid(isValid);
    return isValid;
  };

  React.useEffect(() => {
    validateForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData]);

  const hasError = (fieldName: string) => {
    return !!validationErrors[fieldName];
  };

  const getInputClassName = (fieldName: string, baseClassName: string = 'w-full px-3 py-2 border rounded-md focus:ring-purple-500 focus:border-purple-500') => {
    return hasError(fieldName)
      ? `${baseClassName.replace('border-gray-300', 'border-red-500')} border-red-500 focus:border-red-500 focus:ring-red-500`
      : `${baseClassName} border-gray-300`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isFormValid) {
      return;
    }

    // Convert tags string to array
    const tagsArray = formData.tags
      .split(',')
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);

    onSave({
      ...formData,
      tags: tagsArray
    });
  };

  const handleChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 dialog-shade overflow-y-auto h-full w-full z-50">
      <div className="managed-dialog-surface relative top-5 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 text-center mb-6">
            Nova Postagem do Blog
          </h3>

          {/* Validation Error Banner */}
          {!isFormValid && Object.keys(validationErrors).length > 0 && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
              <div className="flex">
                <div className="flex-shrink-0">
                  <span className="text-xl text-red-400"><InterfaceIcon name="circleX" /></span>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">
                    Por favor, preencha os campos obrigatórios:
                  </h3>
                  <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
                    {Object.values(validationErrors).map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column - Main Content */}
              <div className="lg:col-span-2 space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Título da Postagem <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => handleChange('title', e.target.value)}
                    className={getInputClassName('title')}
                    placeholder="Ex: Reflexão sobre o Amor de Deus"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Conteúdo <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={formData.content}
                    onChange={(e) => handleChange('content', e.target.value)}
                    rows={12}
                    className={getInputClassName('content')}
                    placeholder="Escreva o conteúdo da postagem aqui..."
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    {formData.content.length} caracteres (mínimo 50) - Use formatação em markdown se necessário
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Resumo/Excerpt
                  </label>
                  <textarea
                    value={formData.excerpt}
                    onChange={(e) => handleChange('excerpt', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                    placeholder="Breve resumo da postagem (opcional - será gerado automaticamente se não fornecido)"
                  />
                </div>
              </div>

              {/* Right Column - Settings */}
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleChange('status', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  >
                    <option value="draft">Rascunho</option>
                    <option value="published">Publicado</option>
                    <option value="scheduled">Agendado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Categoria
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => handleChange('category', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  >
                    {categoryOptions.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tags
                  </label>
                  <input
                    type="text"
                    value={formData.tags}
                    onChange={(e) => handleChange('tags', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                    placeholder="fé, esperança, amor"
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Separe as tags por vírgula
                  </p>
                </div>

                <MediaUploadField
                  label="Imagem de capa (link ou upload)"
                  value={formData.imageURL}
                  onChange={(url) => handleChange('imageURL', url)}
                  accept="image/*"
                  storageFolder="blog-images"
                  placeholder="https://exemplo.com/imagem.jpg"
                  maxSizeMB={10}
                />

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="isHighlighted"
                    checked={formData.isHighlighted}
                    onChange={(e) => handleChange('isHighlighted', e.target.checked)}
                    className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                  />
                  <label htmlFor="isHighlighted" className="ml-2 text-sm text-gray-700">
                    Destacar postagem
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-center space-x-4 pt-6 border-t">
              <button
                type="button"
                onClick={onCancel}
                className="px-6 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading || !isFormValid}
                className="px-6 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Criando...' : 'Criar Postagem'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// Modal component for editing blog posts
interface EditPostModalProps {
  post: PresentationBlogPost;
  onSave: (formData: Partial<PresentationBlogPost>) => void;
  onCancel: () => void;
  loading: boolean;
}

const EditPostModal: React.FC<EditPostModalProps> = ({ post, onSave, onCancel, loading }) => {
  const [formData, setFormData] = useState({
    title: post.title,
    content: post.content,
    excerpt: post.excerpt,
    category: post.category,
    tags: Array.isArray(post.tags) ? post.tags.join(', ') : '',
    status: post.status,
    isHighlighted: post.isHighlighted,
    imageURL: post.imageURL || ''
  });

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const processedData = {
      ...formData,
      tags: formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
      excerpt: formData.excerpt || formData.content.substring(0, 150) + '...'
    };
    onSave(processedData);
  };

  return (
    <div className="fixed inset-0 dialog-shade flex items-center justify-center p-4 z-50">
      <div className="managed-dialog-surface bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Editar Postagem</h2>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Título *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Conteúdo *
                </label>
                <textarea
                  value={formData.content}
                  onChange={(e) => handleChange('content', e.target.value)}
                  rows={10}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Resumo
                </label>
                <textarea
                  value={formData.excerpt}
                  onChange={(e) => handleChange('excerpt', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  placeholder="Deixe em branco para gerar automaticamente"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Categoria
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => handleChange('category', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  >
                    <option value="Geral">Geral</option>
                    <option value="Devocional">Devocional</option>
                    <option value="Reflexão">Reflexão</option>
                    <option value="Estudo Bíblico">Estudo Bíblico</option>
                    <option value="Testemunho">Testemunho</option>
                    <option value="Notícias">Notícias</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleChange('status', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  >
                    <option value="draft">Rascunho</option>
                    <option value="published">Publicado</option>
                    <option value="archived">Arquivado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tags
                </label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => handleChange('tags', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-purple-500 focus:border-purple-500"
                  placeholder="fé, esperança, amor"
                />
                <p className="mt-1 text-sm text-gray-500">
                  Separe as tags por vírgula
                </p>
              </div>

              <MediaUploadField
                label="Imagem de capa (link ou upload)"
                value={formData.imageURL}
                onChange={(url) => handleChange('imageURL', url)}
                accept="image/*"
                storageFolder="blog-images"
                placeholder="https://exemplo.com/imagem.jpg"
                maxSizeMB={10}
              />

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="editIsHighlighted"
                  checked={formData.isHighlighted}
                  onChange={(e) => handleChange('isHighlighted', e.target.checked)}
                  className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                />
                <label htmlFor="editIsHighlighted" className="ml-2 text-sm text-gray-700">
                  Destacar postagem
                </label>
              </div>
            </div>

            <div className="flex justify-center space-x-4 pt-6 border-t">
              <button
                type="button"
                onClick={onCancel}
                className="px-6 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Atualizando...' : 'Atualizar Postagem'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};