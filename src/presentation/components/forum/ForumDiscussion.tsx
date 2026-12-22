import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Eye, Heart, LockKeyhole, MessageCircle, Pin, UserRound } from 'lucide-react';
import { format } from 'date-fns';
import type { ForumReply, ForumTopic } from '@modules/content-management/forum/domain/entities/Forum';
import SocialShareButtons from '../SocialShareButtons';

export function getTopicPath(topic: ForumTopic) {
  return `/forum/${topic.category.slug}/${topic.id}`;
}

function Author({ name, photo, date }: { name: string; photo?: string; date: Date }) {
  return <div className="forum-author">
    <span className="modern-icon">{photo ? <img src={photo} alt="" /> : <UserRound size={18} aria-hidden="true" />}</span>
    <div><strong>{name}</strong><time dateTime={date.toISOString()}>{format(date, "dd/MM/yyyy 'às' HH:mm")}</time></div>
  </div>;
}

function Like({ active, count, onClick }: { active: boolean; count: number; onClick: () => void }) {
  return <button type="button" className="post-like" aria-pressed={active} aria-label={active ? 'Descurtir' : 'Curtir'} onClick={onClick}>
    <Heart size={18} fill={active ? 'currentColor' : 'none'} aria-hidden="true" /> {count}
  </button>;
}

export function ForumTopicCard({ topic, userId, onLike, preview = false }: {
  topic: ForumTopic; userId?: string; onLike: () => void; preview?: boolean;
}) {
  return <article className="forum-post">
    <Author name={topic.authorName} photo={topic.authorAvatar} date={topic.createdAt} />
    <div className="forum-topic-title">
      {topic.isPinned && <span className="post-category"><Pin size={14} aria-hidden="true" /> Fixado</span>}
      {topic.isLocked && <span className="post-category"><LockKeyhole size={14} aria-hidden="true" /> Bloqueado</span>}
      <h2>{preview ? <Link to={getTopicPath(topic)}>{topic.title}</Link> : topic.title}</h2>
    </div>
    <p className={preview ? 'line-clamp-2' : 'whitespace-pre-wrap'}>{topic.content}</p>
    {!!topic.tags.length && <ul className="post-tags">{topic.tags.map(tag => <li key={tag}>#{tag}</li>)}</ul>}
    <footer className="post-actions">
      <div className="post-meta">
        <span><Eye size={16} aria-hidden="true" /> {topic.viewCount} visualizações</span>
        <span><MessageCircle size={16} aria-hidden="true" /> {topic.replyCount} respostas</span>
      </div>
      <Like active={!!userId && topic.likes.includes(userId)} count={topic.likes.length} onClick={onLike} />
      {preview && <Link className="post-read" to={getTopicPath(topic)}>Ver Tópico <ArrowUpRight size={16} aria-hidden="true" /></Link>}
      <SocialShareButtons className="resource-share" url={new URL(getTopicPath(topic), window.location.origin).href}
        title={topic.title} description={topic.content.slice(0, 200)} hashtags={topic.tags} showText={false} />
    </footer>
  </article>;
}

export function ForumReplyCard({ reply, userId, onLike }: { reply: ForumReply; userId?: string; onLike: () => void }) {
  return <article className="forum-post forum-reply">
    <Author name={reply.authorName} photo={reply.authorAvatar} date={reply.createdAt} />
    <p className="whitespace-pre-wrap">{reply.content}</p>
    <footer className="post-actions">
      {reply.editedAt && <span className="post-meta">Editado</span>}
      <Like active={!!userId && reply.likes.includes(userId)} count={reply.likes.length} onClick={onLike} />
    </footer>
  </article>;
}

