import { ArrowLeft, BookOpen } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { InterfaceIcon } from '../components/common/InterfaceIcon';
import PageShell from '../components/common/PageShell';
import { ContentCover } from '../components/common/ContentCover';
// Presentation Page - Public Devotionals
// Public page for viewing and reading devotionals

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { format as formatDate } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Devotional,
  DevotionalCategory
} from '@modules/church-management/devotionals/domain/entities/Devotional';
import { devotionalService } from '@modules/church-management/devotionals/application/services/DevotionalService';
import SocialShareButtons from '../components/SocialShareButtons';
import toast from 'react-hot-toast';
import { useDevotionalList } from '../hooks/useDevotionalList';
import { Pagination } from '../components/common/Pagination';

export const Devotionals: React.FC = () => {
  const { currentUser } = useAuth();
  const [todaysDevotional, setTodaysDevotional] = useState<Devotional | null>(null);
  const [categories, setCategories] = useState<DevotionalCategory[]>([]);
  const [selectedDevotional, setSelectedDevotional] = useState<Devotional | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'reading'>('list');

  const {
    currentPage, pageSize, totalItems, totalPages, paginatedItems: paginatedDevotionals,
    setCurrentPage, setPageSize, loading, loadingMore, hasMore, error, loadMore, refresh, categoryId, setCategoryId
  } = useDevotionalList();

  useEffect(() => {
    let active = true;
    devotionalService.getCategories()
      .then(data => { if (active) setCategories(data); })
      .catch(error => console.error('Erro ao buscar categorias de devocionais', error));
    devotionalService.getTodaysDevotional()
      .then(data => { if (active) setTodaysDevotional(data); })
      .catch(error => console.error('Erro ao buscar devocional de hoje', error));
    return () => { active = false; };
  }, []);

  const handleReadDevotional = async (devotional: Devotional) => {
    setSelectedDevotional(devotional);
    setViewMode('reading');
    
    // Increment view count
    try {
      await devotionalService.incrementViewCount(devotional.id);
    } catch (error) {
      console.error('Error incrementing view count:', error);
    }
  };

  const handleLike = async (devotionalId: string) => {
    if (!currentUser) {
      toast.error('Você precisa estar logado para curtir');
      return;
    }

    try {
      await devotionalService.toggleLike(devotionalId, currentUser.id);
      await refresh();
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const handleBookmark = async (devotionalId: string) => {
    if (!currentUser) {
      toast.error('Você precisa estar logado para favoritar');
      return;
    }

    try {
      await devotionalService.toggleBookmark(devotionalId, currentUser.id);
      await refresh();
    } catch (error) {
      console.error('Error toggling bookmark:', error);
    }
  };

  const handleMarkAsRead = async () => {
    if (!currentUser || !selectedDevotional) return;

    try {
      await devotionalService.markAsRead(selectedDevotional.id, currentUser.id);
      // Show success feedback
      toast.success('Devocional marcado como lido!');
      // Return to list view
      setViewMode('list');
    } catch (error) {
      console.error('Error marking as read:', error);
      toast.error('Erro ao marcar como lido. Tente novamente.');
    }
  };

  const renderTodaysDevotional = () => {
    if (!todaysDevotional) return null;

    return (
      <section className="devotional-feature">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-2 mb-4">
            <span className="modern-icon"><InterfaceIcon name="sparkles" /></span>
            <h2 className="text-xl font-semibold">Devocional de Hoje</h2>
          </div>
          
          <h3 className="text-3xl font-bold mb-4">{todaysDevotional.title}</h3>
          
          <div className="mb-6">
            <p className="text-lg font-medium mb-2">
              <InterfaceIcon name="bookOpen" /> {todaysDevotional.bibleReference}
            </p>
            <p className="devotional-verse italic">
              "{todaysDevotional.bibleVerse}"
            </p>
          </div>

          <div className="devotional-actions">
            <div className="devotional-meta">
              <span>Por {todaysDevotional.author}</span>
              <span><InterfaceIcon name="timer" /> {todaysDevotional.readingTime} min de leitura</span>
            </div>
            
            <button
              onClick={() => handleReadDevotional(todaysDevotional)}
              className="screen-primary"
            >
              Ler Devocional
            </button>
          </div>
        </div>
      </section>
    );
  };

  const renderDevotionalsList = () => {
    if (loading) {
      return (
        <div role="status" aria-label="Carregando devocionais" className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-white rounded-lg shadow overflow-hidden">
                  <div className="h-48 bg-gray-200"></div>
                  <div className="p-6">
                    <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                    <div className="h-5 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-4 bg-gray-200 rounded w-full mb-4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div role="alert" className="text-center py-6">
          <p className="mb-4">Não foi possível carregar os devocionais.</p>
          <button className="screen-primary" onClick={refresh}>Tentar novamente</button>
        </div>
      );
    }

    if (!totalItems) {
      return (
        <EmptyState icon={BookOpen} title="Nenhum devocional encontrado"
          description={categoryId ? "Não há publicações nesta categoria. Selecione outra ou escolha Todos." : "Não há devocionais disponíveis no momento. Volte em breve para mais conteúdo."} />
      );
    }

    return (
      <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {paginatedDevotionals.map(devotional => {
          const isLiked = currentUser && devotional.likes.includes(currentUser.id);
          const isBookmarked = currentUser && devotional.bookmarks.includes(currentUser.id);

          return (
            <article key={devotional.id} className="resource-card post-card">
              <ContentCover src={devotional.imageUrl} title={devotional.title} />
              
              <div className="resource-content">
                <div className="devotional-meta mb-2">
                  <span className="post-category">
                    <span><InterfaceIcon name={devotional.category.icon} /></span>
                    {devotional.category.name}
                  </span>
                  <span>•</span>
                  <span>{formatDate(devotional.publishDate, "dd/MM")}</span>
                  <span>•</span>
                  <span><InterfaceIcon name="timer" /> {devotional.readingTime} min</span>
                </div>
                
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  {devotional.title}
                </h3>
                
                <p className="text-sm text-gray-600 mb-3 font-medium">
                  <InterfaceIcon name="bookOpen" /> {devotional.bibleReference}
                </p>
                
                <p className="text-gray-600 line-clamp-2 mb-4">
                  {devotional.content}
                </p>
                
                <div className="resource-actions">
                  <span className="text-sm text-gray-500">
                    Por {devotional.author}
                  </span>
                  <div className="devotional-meta">
                    <button
                      onClick={() => handleLike(devotional.id)}
                      aria-label="Curtir"
                      aria-pressed={Boolean(isLiked)}
                      className={`flex items-center gap-1 ${
                        isLiked ? 'text-red-600' : 'text-gray-500 hover:text-red-600'
                      } transition-colors`}
                    >
                      <span>
                        <InterfaceIcon name="heart" filled={Boolean(isLiked)} /> {devotional.likes.length}
                      </span>
                    </button>
                    
                    <button
                      onClick={() => handleBookmark(devotional.id)}
                      className={`${
                        isBookmarked ? 'text-indigo-600' : 'text-gray-500 hover:text-indigo-600'
                      } transition-colors`}
                      aria-pressed={Boolean(isBookmarked)}
                      title={isBookmarked ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                    >
                      <InterfaceIcon name="bookmark" filled={Boolean(isBookmarked)} />
                    </button>
                    
                    <button
                      onClick={() => handleReadDevotional(devotional)}
                      className="post-read"
                    >
                      Ler mais
                    </button>
                  </div>
                </div>
                  
                <SocialShareButtons
                  url={`${window.location.origin}/devotionals/${devotional.id}`}
                  title={devotional.title}
                  description={devotional.content.slice(0, 200)}
                  hashtags={['devocional', 'fé', 'igreja', ...devotional.tags]}
                  imageUrl={devotional.imageUrl}
                  className="resource-share"
                  showText={false}
                />
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination */}
      <div className="mt-8">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            pageSizeOptions={[12, 24, 48]}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel={totalItems === 1 ? 'devocional' : 'devocionais'}
          />
      </div>
      </>
    );
  };

  const renderReadingView = () => {
    if (!selectedDevotional) return null;

    const isLiked = currentUser && selectedDevotional.likes.includes(currentUser.id);
    const isBookmarked = currentUser && selectedDevotional.bookmarks.includes(currentUser.id);

    return (
      <div className="max-w-4xl mx-auto">
        <button
          onClick={() => {
            setViewMode('list');
            setSelectedDevotional(null);
          }}
          className="post-read mb-5"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Voltar para lista
        </button>

        <article className="devotional-reading post-card">
          {/* Header */}
          <header className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-2xl"><InterfaceIcon name={selectedDevotional.category.icon} /></span>
              <span className="text-gray-600">{selectedDevotional.category.name}</span>
            </div>
            
            <h1 className="devotional-reading-title">
              {selectedDevotional.title}
            </h1>
            
            <div className="devotional-actions">
              <div className="devotional-meta">
                <span>Por {selectedDevotional.author}</span>
                <span>{formatDate(selectedDevotional.publishDate, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}</span>
                <span><InterfaceIcon name="timer" /> {selectedDevotional.readingTime} min</span>
              </div>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={() => handleLike(selectedDevotional.id)}
                  aria-label="Curtir"
                  aria-pressed={Boolean(isLiked)}
                  className={`flex items-center gap-1 ${
                    isLiked ? 'text-red-600' : 'text-gray-500 hover:text-red-600'
                  } transition-colors`}
                >
                  <svg className="w-5 h-5" fill={isLiked ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  <span>{selectedDevotional.likes.length}</span>
                </button>
                
                <button
                  onClick={() => handleBookmark(selectedDevotional.id)}
                  className={`flex items-center gap-1 ${
                    isBookmarked ? 'text-indigo-600' : 'text-gray-500 hover:text-indigo-600'
                  } transition-colors`}
                  aria-pressed={Boolean(isBookmarked)}
                  title={isBookmarked ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                >
                  <svg className="w-5 h-5" fill={isBookmarked ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                  </svg>
                </button>
              </div>
            </div>
          </header>

          {/* Bible Verse */}
          <div className="devotional-panel devotional-quote">
            <h2 className="font-semibold mb-2">
              <InterfaceIcon name="bookOpen" /> {selectedDevotional.bibleReference}
            </h2>
            <p className="devotional-verse italic">
              "{selectedDevotional.bibleVerse}"
            </p>
          </div>

          {/* Image */}
          {selectedDevotional.imageUrl && (
            <div className="mb-8 rounded-lg overflow-hidden">
              <img 
                src={selectedDevotional.imageUrl} 
                alt={selectedDevotional.title}
                className="w-full max-h-96 object-cover"
              />
            </div>
          )}

          {/* Content */}
          <div className="prose prose-lg prose-gray max-w-none mb-8">
            <p className="whitespace-pre-wrap">
              {selectedDevotional.content}
            </p>
          </div>

          {/* Reflection */}
          <div className="devotional-panel">
            <h3 className="text-xl font-semibold mb-3">
              <InterfaceIcon name="messageCircle" /> Reflexão
            </h3>
            <p className="whitespace-pre-wrap">
              {selectedDevotional.reflection}
            </p>
          </div>

          {/* Prayer */}
          <div className="devotional-panel">
            <h3 className="text-xl font-semibold mb-3">
              <InterfaceIcon name="handHeart" /> Oração
            </h3>
            <p className="whitespace-pre-wrap">
              {selectedDevotional.prayer}
            </p>
          </div>

          {/* Audio Player */}
          {selectedDevotional.audioUrl && (
            <div className="devotional-panel">
              <h3 className="text-lg font-semibold text-gray-700 mb-3">
                <InterfaceIcon name="headphones" /> Ouvir este Devocional
              </h3>
              <audio controls className="w-full">
                <source src={selectedDevotional.audioUrl} type="audio/mpeg" />
                Seu navegador não suporta o elemento de áudio.
              </audio>
            </div>
          )}

          {/* Tags */}
          {selectedDevotional.tags.length > 0 && (
            <div className="mb-8">
              <div className="flex flex-wrap gap-2">
                {selectedDevotional.tags.map(tag => (
                  <span key={tag} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Social Share Buttons */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-gray-700 mb-3">
              <InterfaceIcon name="refreshCw" /> Compartilhar este Devocional
            </h3>
            <SocialShareButtons
              url={`${window.location.origin}/devotionals/${selectedDevotional.id}`}
              title={selectedDevotional.title}
              description={`${selectedDevotional.bibleReference}: "${selectedDevotional.bibleVerse}"`}
              hashtags={['devocional', 'fé', 'igreja', ...selectedDevotional.tags]}
              imageUrl={selectedDevotional.imageUrl}
              showText={true}
            />
          </div>

          {/* Mark as Read */}
          {currentUser && (
            <div className="border-t border-gray-200 pt-6">
              <button
                onClick={handleMarkAsRead}
                className="screen-primary"
              >
                <InterfaceIcon name="check" /> Marcar como Lido
              </button>
            </div>
          )}
        </article>
      </div>
    );
  };

  return (
    <PageShell title="Devocionais" subtitle="Fortaleça sua fé com reflexões diárias da Palavra de Deus">
        {viewMode === 'list' ? (
          <>

            {/* Today's Devotional */}
            {renderTodaysDevotional()}

            <div className="category-filters mb-8 text-sm" role="group" aria-label="Categorias de devocionais">
              <button onClick={() => setCategoryId(undefined)} aria-pressed={!categoryId}>
                Todos
              </button>
              {categories.map(category => (
                <button
                  key={category.id}
                  onClick={() => setCategoryId(category.id)}
                  aria-pressed={categoryId === category.id}
                >
                  <InterfaceIcon name={category.icon} />
                  {category.name}
                </button>
              ))}
            </div>

            {renderDevotionalsList()}

            {/* Load More */}
            {hasMore && (
              <div className="text-center mt-8">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  aria-busy={loadingMore}
                  className="screen-primary"
                >
                  {loadingMore ? 'Carregando…' : 'Carregar Mais'}
                </button>
              </div>
            )}
          </>
        ) : (
          renderReadingView()
        )}
    </PageShell>
  );
};