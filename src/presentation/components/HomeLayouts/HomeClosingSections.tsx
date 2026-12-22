import React, { useId } from 'react';
import {
  ArrowRight, CalendarDays, Facebook, Instagram, Mail, MapPin, MessageCircle, X, Youtube
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { HomeSectionVisibility } from '@modules/content-management/home-settings/domain/entities/HomeSettings';
import { useSettings } from '../../contexts/SettingsContext';
import { HomeTestimonials } from './HomeInstitutionalHighlights';

type Theme = 'canva' | 'apple' | 'enterprise';

const socialChannels = [
  { name: 'Instagram', icon: Instagram },
  { name: 'Facebook', icon: Facebook },
  { name: 'YouTube', icon: Youtube }
];

function HomeEvents() {
  const heading = useId();
  return <section className="home-callout home-events" aria-labelledby={heading}>
    <span className="modern-icon"><CalendarDays size={24} aria-hidden="true" /></span>
    <div className="home-callout-copy">
      <h2 id={heading}>Próximos Eventos</h2>
      <p>Confira as datas dos cultos, encontros e atividades da comunidade.</p>
    </div>
    <Link className="home-welcome-action" to="/events">Ver Calendário Completo <ArrowRight size={17} aria-hidden="true" /></Link>
  </section>;
}

function HomeContact() {
  const { settings } = useSettings();
  const heading = useId();
  const address = settings?.churchAddress?.trim();
  const mapsLink = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : undefined;

  return <section className="home-callout home-contact" aria-labelledby={heading}>
    <span className="modern-icon"><MessageCircle size={24} aria-hidden="true" /></span>
    <div className="home-callout-copy">
      <h2 id={heading}>Vamos Conversar</h2>
      <p>Entre em contato com a igreja ou veja como chegar.</p>
    </div>
    <div className="home-contact-actions">
      <Link className="home-welcome-action" to="/contact"><Mail size={17} aria-hidden="true" /> Enviar Mensagem</Link>
      {mapsLink
        ? <a className="home-location-link" href={mapsLink} target="_blank" rel="noopener noreferrer">
          <MapPin size={17} aria-hidden="true" /> Nossa Localização
        </a>
        : <Link className="home-location-link" to="/contact"><MapPin size={17} aria-hidden="true" /> Nossa Localização</Link>}
    </div>
  </section>;
}

function HomeSocialMedia({ theme }: { theme: Theme }) {
  const heading = useId();
  const channels = [...socialChannels, theme === 'canva' ? { name: 'WhatsApp', icon: MessageCircle } : { name: 'X (Twitter)', icon: X }];
  return <section className="home-resource-section home-socials" aria-labelledby={heading}>
    <h2 id={heading}>Siga-nos nas Redes Sociais</h2>
    <ul className="home-resource-grid">
      {channels.map(({ name, icon: Icon }) => <li className="home-social-card" key={name}>
        <span className="modern-icon"><Icon size={22} aria-hidden="true" /></span>
        <strong>{name}</strong>
      </li>)}
    </ul>
  </section>;
}

interface HomeClosingSectionsProps {
  theme: Theme;
  sections: Pick<HomeSectionVisibility, 'events' | 'testimonials' | 'contact' | 'socialMedia'>;
}

export function HomeClosingSections({ theme, sections }: HomeClosingSectionsProps) {
  const showTestimonials = theme === 'enterprise' && sections.testimonials;
  if (!sections.events && !showTestimonials && !sections.contact && !sections.socialMedia) return null;
  return <div className={`home-community home-community-${theme} home-closing`}>
    {sections.events && <HomeEvents />}
    {showTestimonials && <HomeTestimonials />}
    {sections.contact && <HomeContact />}
    {sections.socialMedia && <HomeSocialMedia theme={theme} />}
  </div>;
}

