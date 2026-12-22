import React from 'react';
import { ArrowUpRight, BookOpen, CalendarDays, Cake, HandHeart, Heart, MessageCircle, Radio } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type Shortcut = readonly [title: string, description: string, path: string, icon: typeof Radio];

const primaryShortcuts = [
  ['Ao Vivo Agora', 'Cultos ao vivo e gravações', '/live', Radio],
  ['Próximos Eventos', 'Confira a programação', '/events', CalendarDays],
  ['Devocionais', 'Leituras e reflexões', '/devotionals', BookOpen]
] satisfies readonly Shortcut[];

const actions: Record<'canva' | 'apple' | 'enterprise', readonly Shortcut[]> = {
  canva: [
    ...primaryShortcuts,
    ['Blog & Reflexões', 'Leituras para o dia a dia', '/blog', BookOpen]
  ],
  apple: [
    ...primaryShortcuts,
    ['Mensagens', 'Reflexões e ensinamentos', '/blog', BookOpen],
    ['Projetos', 'Participe dos projetos da igreja', '/projects', HandHeart],
    ['Aniversários', 'Celebre com a comunidade', '/birthdays', Cake]
  ],
  enterprise: [
    ...primaryShortcuts,
    ['Fazer Doação', 'Contribua com nossos projetos', '/donate', Heart],
    ['Oração', 'Compartilhe seu pedido', '/prayer', HandHeart],
    ['Fale Conosco', 'Entre em contato com a igreja', '/contact', MessageCircle]
  ]
};

export function HomeQuickActions({ theme }: { theme: keyof typeof actions }) {
  const navigate = useNavigate();
  return (
    <section className={`home-shortcuts home-shortcuts-${theme}`}>
      {theme !== 'canva' && <h2 className="sr-only">{theme === 'apple' ? 'Explore' : 'Ações Rápidas'}</h2>}
      <div className="grid dashboard-grid gap-3">
        {actions[theme].map(([title, description, path, Icon]) => (
          <button className="dashboard-card text-left" key={path} type="button" onClick={() => navigate(path)}>
            <span className="modern-icon"><Icon size={23} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h3 className="font-bold">{title}</h3>
              <p className="text-sm text-gray-600">{description}</p>
            </div>
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}
