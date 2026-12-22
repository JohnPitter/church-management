import { DailyReading } from '../DailyReading';
import React, { useId } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { VerseVideos } from '../VerseVideos';
import type { BibleVerse } from '@/data/verses';
import type { HomeSectionVisibility } from '@modules/content-management/home-settings/domain/entities/HomeSettings';
import { useAuth } from '../../contexts/AuthContext';
import { getRoleHomePath } from '../../utils/roleHomePath';
import { getRouteIcon } from '../common/routeIcons';

type Resource = readonly [path: string, title: string, description: string];

const resources = {
  enterprise: {
    title: 'Serviços e Recursos',
    items: [
      ['/events', 'Agenda de Eventos', 'Participe dos nossos encontros'],
      ['/blog', 'Mensagens e Blog', 'Reflexões e ensinamentos'],
      ['/live', 'Transmissões Online', 'Assista aos cultos ao vivo'],
      ['/projects', 'Projetos Sociais', 'Conheça e participe das iniciativas'],
      ['/devotionals', 'Devocionais Diários', 'Leituras para o dia a dia'],
      ['/birthdays', 'Aniversariantes', 'Celebre com a comunidade'],
      ['/leadership', 'Nossa Liderança', 'Conheça a equipe'],
      ['/profile', 'Membros', 'Acesse sua conta']
    ]
  },
  apple: {
    title: 'Tudo para sua jornada espiritual',
    items: [
      ['/live', 'Conectado sempre', 'Acesse transmissões, mensagens e eventos'],
      ['/projects', 'Comunidade ativa', 'Participe dos projetos sociais']
    ]
  },
  canva: {
    title: 'Explore Nossa Comunidade',
    items: [
      ['/events', 'Eventos', 'Confira a programação'],
      ['/blog', 'Blog', 'Mensagens inspiradoras'],
      ['/projects', 'Projetos', 'Participe das iniciativas da igreja'],
      ['/live', 'Transmissões', 'Cultos ao vivo'],
      ['/birthdays', 'Aniversariantes', 'Comemore com a comunidade'],
      ['/leadership', 'Liderança', 'Conheça nossa equipe'],
      ['/devotionals', 'Devocionais', 'Leituras para o dia a dia'],
      ['/forum', 'Fórum', 'Participe das conversas'],
      ['/profile', 'Perfil', 'Veja suas informações']
    ]
  }
} satisfies Record<string, { title: string; items: Resource[] }>;

type Theme = keyof typeof resources;

function HomeResources({ theme }: { theme: Theme }) {
  const navigate = useNavigate();
  const heading = useId();
  const { title, items } = resources[theme];

  return <section className="home-resource-section" aria-labelledby={heading}>
    <h2 id={heading}>{title}</h2>
    <div className="home-resource-grid">
      {items.map(([path, name, description]) => {
        const Icon = getRouteIcon(path);
        return <button type="button" className="dashboard-card home-resource-card" key={path} onClick={() => navigate(path)}>
          <span className="modern-icon"><Icon size={23} aria-hidden="true" /></span>
          <span className="home-resource-copy"><strong>{name}</strong><span>{description}</span></span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </button>;
      })}
    </div>
  </section>;
}

interface HomeCommunitySectionsProps {
  theme: Theme;
  sections: Pick<HomeSectionVisibility, 'verseOfDay' | 'welcomeBanner' | 'features'>;
  verseOfDay: BibleVerse;
}

export function HomeCommunitySections({ theme, sections, verseOfDay }: HomeCommunitySectionsProps) {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const welcomeUser = sections.welcomeBanner ? currentUser : null;
  if (!sections.verseOfDay && !welcomeUser && !sections.features) return null;

  return <div className={`home-community home-community-${theme}`}>
    {sections.verseOfDay && <DailyReading>
      <figure className="home-verse">
        <figcaption>
          <span className="home-verse-label"><BookOpen size={18} aria-hidden="true" />
            {theme === 'apple' ? 'Versículo do Dia' : 'Palavra do Dia'}
          </span>
          <blockquote>"{verseOfDay.text}"</blockquote>
          <cite>{verseOfDay.reference}</cite>
        </figcaption>
        <VerseVideos key={verseOfDay.reference} reference={verseOfDay.reference} />
      </figure>
    </DailyReading>}
    {welcomeUser && <section className="home-welcome">
      <span className="modern-icon"><UserRound size={22} aria-hidden="true" /></span>
      <div className="home-welcome-copy">
        <h2>Olá, {welcomeUser.displayName || welcomeUser.email || 'visitante'}!</h2>
        <p>Confira as novidades da comunidade.</p>
      </div>
      <button type="button" className="home-welcome-action" onClick={() => navigate(getRoleHomePath(welcomeUser.role))}>
        Acessar Painel <ArrowRight size={17} aria-hidden="true" />
      </button>
    </section>}
    {sections.features && <HomeResources theme={theme} />}
  </div>;
}

