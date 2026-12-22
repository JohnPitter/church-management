import { LoadingState } from '../components/common/LoadingState';
// Presentation Page - Blog
// Blog listing and viewing page with Firebase integration

import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { BlogPostCard } from '../components/BlogPostCard';
import { useAuth } from '../contexts/AuthContext';
import { BlogPost, PostVisibility } from '@modules/content-management/blog/domain/entities/BlogPost';
import { FirebaseBlogRepository } from '@modules/content-management/blog/infrastructure/repositories/FirebaseBlogRepository';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { usePagination } from '../hooks/usePagination';
import { Pagination } from '../components/common/Pagination';
import PageShell from '../components/common/PageShell';

export const BlogPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [loading, setLoading] = useState(true);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('post'));
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set());

  const blogRepository = useMemo(() => new FirebaseBlogRepository(), []);

  const handleReadMore = (postId: string) => {
    setExpandedPostId(expandedPostId === postId ? null : postId);
  };

  const handleLikePost = async (postId: string) => {
    if (!currentUser) return;

    try {
      const hasLiked = userLikes.has(postId);

      if (hasLiked) {
        // Unlike the post
        await blogRepository.unlikePost(postId, currentUser.id);
        
        // Update local state
        setUserLikes(prev => {
          const newSet = new Set(prev);
          newSet.delete(postId);
          return newSet;
        });
        
        setPosts(prevPosts => 
          prevPosts.map(p => 
            p.id === postId 
              ? { ...p, likes: Math.max(0, p.likes - 1) }
              : p
          )
        );
      } else {
        // Like the post
        await blogRepository.likePost(postId, currentUser.id);
        
        // Update local state
        setUserLikes(prev => new Set(prev).add(postId));
        
        setPosts(prevPosts => 
          prevPosts.map(p => 
            p.id === postId 
              ? { ...p, likes: p.likes + 1 }
              : p
          )
        );
      }
    } catch (error) {
      console.error('Error toggling like:', error);
      // Could show a toast notification here
    }
  };

  // Load posts from Firebase
  useEffect(() => {
    const loadPosts = async () => {
      try {
        setLoading(true);
        // Load published posts that are appropriate for the user's access level
        const domainPosts = await blogRepository.findPublished();
        
        // Filter posts based on visibility and user authentication
        const visiblePosts = domainPosts.filter(post => {
          if (post.visibility === PostVisibility.Public) {
            return true;
          }
          if (post.visibility === PostVisibility.MembersOnly && currentUser) {
            return true;
          }
          return false;
        });

        setPosts(visiblePosts);

        // Load user's likes if authenticated (parallel for O(1) wall time vs O(n))
        if (currentUser) {
          const likeResults = await Promise.allSettled(
            visiblePosts.map(post =>
              blogRepository.hasUserLiked(post.id, currentUser.id).then(hasLiked => ({ id: post.id, hasLiked }))
            )
          );
          const userLikedPosts = new Set<string>();
          for (const result of likeResults) {
            if (result.status === 'fulfilled' && result.value.hasLiked) {
              userLikedPosts.add(result.value.id);
            }
          }
          setUserLikes(userLikedPosts);
        }
      } catch (error) {
        console.error('Error loading blog posts:', error);
        setPosts([]);
      } finally {
        setLoading(false);
      }
    };

    loadPosts();
  }, [blogRepository, currentUser]);

  // Get unique categories from posts
  const categories = useMemo(() => {
    const uniqueCategories = new Set<string>();
    posts.forEach(post => {
      post.categories.forEach(category => uniqueCategories.add(category));
    });
    return ['all', ...Array.from(uniqueCategories).sort()];
  }, [posts]);

  const filteredPosts = posts.filter(post => {
    const matchesCategory = selectedCategory === 'all' || post.categories.includes(selectedCategory);
    const matchesSearch = post.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                         post.excerpt.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                         post.tags.some(tag => tag.toLowerCase().includes(debouncedSearch.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const sharedPostId = new URLSearchParams(window.location.search).get('post');
  const featured = selectedCategory === 'all' && !searchTerm
    ? filteredPosts.find(post => post.id === sharedPostId) ?? filteredPosts.find(post => post.isHighlighted)
    : undefined;
  const regularPosts = filteredPosts.filter(post => post.id !== featured?.id);
  const pagination = usePagination(regularPosts, { initialPageSize: 12 });

  const renderPost = (post: BlogPost, isFeatured = false) => <BlogPostCard key={post.id} post={post}
    featured={isFeatured} expanded={expandedPostId === post.id} liked={userLikes.has(post.id)}
    onRead={() => handleReadMore(post.id)} onLike={() => handleLikePost(post.id)} />;

  return <PageShell title="Blog" subtitle="Mensagens, reflexões e estudos para sua edificação">
    {loading ? <LoadingState label="Carregando postagens…" /> : <>
      <div className="blog-filters">
        <label className="blog-search">
          <Search size={19} aria-hidden="true" />
          <input type="search" aria-label="Buscar postagens" placeholder="Buscar postagens..."
            value={searchTerm} onChange={event => setSearchTerm(event.target.value)} />
        </label>
        <div className="category-filters" role="group" aria-label="Categorias">
          {categories.map(category => <button key={category} type="button"
            aria-pressed={selectedCategory === category} onClick={() => setSelectedCategory(category)}>
            {category === 'all' ? 'Todas' : category}
          </button>)}
        </div>
      </div>
      {featured && renderPost(featured, featured.isHighlighted)}
      <div className="blog-grid">{pagination.paginatedItems.map(post => renderPost(post))}</div>
      {pagination.totalItems > 0 && <Pagination currentPage={pagination.currentPage} totalPages={pagination.totalPages}
        totalItems={pagination.totalItems} pageSize={pagination.pageSize} onPageChange={pagination.setCurrentPage}
        onPageSizeChange={pagination.setPageSize} itemLabel="posts" />}
      {filteredPosts.length === 0 && <div className="screen-empty">
        {posts.length ? <Search size={28} aria-hidden="true" /> : <BookOpen size={28} aria-hidden="true" />}
        <h2>{posts.length ? 'Nenhuma postagem encontrada' : 'Nenhuma postagem disponível'}</h2>
        <p>{posts.length ? 'Tente ajustar os filtros ou fazer uma nova busca.' : 'Não há postagens publicadas no momento.'}</p>
      </div>}
    </>}
  </PageShell>;
};
