import React, { useId } from 'react';
import DOMPurify from 'dompurify';
import { ArrowRight, Eye, Heart, Star } from 'lucide-react';
import { format } from 'date-fns';
import type { BlogPost } from '@modules/content-management/blog/domain/entities/BlogPost';
import { ContentCover } from './common/ContentCover';
import SocialShareButtons from './SocialShareButtons';

interface BlogPostCardProps {
  post: BlogPost;
  featured?: boolean;
  expanded: boolean;
  liked: boolean;
  onRead: () => void;
  onLike: () => void;
}

export function BlogPostCard({ post, featured = false, expanded, liked, onRead, onLike }: BlogPostCardProps) {
  const contentId = useId();
  const Heading = featured ? 'h2' : 'h3';
  const publishedAt = post.publishedAt ?? post.createdAt;
  const shareUrl = new URL('/blog', window.location.origin);
  shareUrl.searchParams.set('post', post.id);
  return (
    <article className={`post-card ${featured ? 'post-featured' : ''}`}>
      <ContentCover src={post.featuredImage} title={post.title} featured={featured} />
      <div className="post-details">
        <div className="post-labels">
          {featured && <span className="post-highlight"><Star size={15} aria-hidden="true" /> Destaque</span>}
          <span className="post-category">{post.categories[0] || 'Geral'}</span>
        </div>
        <Heading className="post-title">{post.title}</Heading>
        <div className="post-meta">
          <span>{post.author.name}</span>
          <time dateTime={publishedAt.toISOString()}>{format(publishedAt, 'dd/MM/yyyy')}</time>
          <span><Eye size={15} aria-hidden="true" /> {post.views} visualizações</span>
        </div>
        <div id={contentId} className="post-copy">
          {expanded
            ? <div className="prose max-w-none" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(post.content) }} />
            : <p className={featured ? undefined : 'line-clamp-2'}>{post.excerpt}</p>}
        </div>
        {!!post.tags.length && <ul className="post-tags">
          {post.tags.slice(0, featured ? 4 : 3).map(tag => <li key={tag}>#{tag}</li>)}
        </ul>}
        <div className="post-actions">
          <button type="button" className="post-read" aria-controls={contentId} aria-expanded={expanded} onClick={onRead}>
            {expanded ? 'Ler menos' : 'Ler mais'} <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="post-like" aria-label={liked ? 'Descurtir' : 'Curtir'} aria-pressed={liked} onClick={onLike}>
            <Heart size={18} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" /> {post.likes}
          </button>
          <SocialShareButtons url={shareUrl.href} title={post.title} description={post.excerpt} hashtags={post.tags}
            imageUrl={post.featuredImage} className="resource-share" showText={false} />
        </div>
      </div>
    </article>
  );
}

