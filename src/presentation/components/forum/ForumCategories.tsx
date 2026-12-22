import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, CalendarDays, CircleHelp, HandHeart, HeartHandshake, Lightbulb, MessageCircle, MessagesSquare, Sparkles, UsersRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { format } from 'date-fns';
import type { ForumCategory } from '@modules/content-management/forum/domain/entities/Forum';

const icons: Record<string, LucideIcon> = {
  'pedidos-de-oracao': HandHeart, 'estudo-biblico': BookOpen, testemunhos: Sparkles,
  'eventos-da-igreja': CalendarDays, ministerios: HeartHandshake, 'duvidas-e-ajuda': CircleHelp,
  juventude: UsersRound, 'familia-crista': UsersRound, sugestoes: Lightbulb
};

export function ForumCategoryIcon({ slug }: { slug: string }) {
  const Icon = icons[slug] ?? MessagesSquare;
  return <span className="modern-icon"><Icon size={23} aria-hidden="true" /></span>;
}

export function ForumCategories({ categories }: { categories: ForumCategory[] }) {
  if (!categories.length) return <div className="screen-empty">
    <MessagesSquare size={26} aria-hidden="true" /><h2>Nenhuma categoria encontrada</h2>
  </div>;

  return <section aria-labelledby="forum-categories">
    <h2 id="forum-categories" className="forum-section-title">Categorias</h2>
    <div className="forum-categories">
      {categories.map(category => <Link className="forum-category" key={category.id} to={`/forum/${category.slug}`}>
        <div className="forum-category-heading"><ForumCategoryIcon slug={category.slug} />
          <h3>{category.name}</h3><ArrowUpRight size={18} aria-hidden="true" />
        </div>
        <p>{category.description}</p>
        <footer>
          <span><MessagesSquare size={16} aria-hidden="true" /> {category.topicCount} tópicos</span>
          <span><MessageCircle size={16} aria-hidden="true" /> {category.replyCount} respostas</span>
        </footer>
        {category.lastTopicAt && <small>Última atividade em {format(category.lastTopicAt, 'dd/MM')}{category.lastTopicBy && ` por ${category.lastTopicBy}`}</small>}
      </Link>)}
    </div>
  </section>;
}

