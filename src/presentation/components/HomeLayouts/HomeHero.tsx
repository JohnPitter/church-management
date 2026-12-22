import React from 'react';
import appleArt from '../../../assets/home-apple.webp';
import canvaArt from '../../../assets/home-canva.webp';
import enterpriseArt from '../../../assets/home-enterprise.webp';
import { ArrowDown, ArrowUpRight, Church, CirclePlay, Sparkles, Sunrise } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';

const art = { apple: appleArt, canva: canvaArt, enterprise: enterpriseArt };

const themeIcons = { canva: Sparkles, apple: Sunrise, enterprise: Church };

const copy = {
  canva: ['Uma fé que', 'nos conecta.'],
  apple: ['Um lugar para', 'pertencer.'],
  enterprise: ['Nossa igreja,', 'mais próxima.']
};

export function HomeHero({ theme }: { theme: keyof typeof copy }) {
  const { currentUser } = useAuth();
  const { settings } = useSettings();
  const ThemeIcon = themeIcons[theme];
  const churchName = settings?.churchName || 'Igreja';
  return <>
    <header className={`home-top home-top-${theme}`}>
      <Link to="/" className="home-brand">
        <span className="modern-icon"><Church size={26} aria-hidden="true" /></span>
        <span>{churchName}<small>{settings?.churchTagline || 'Conectados pela fé'}</small></span>
      </Link>
      <div className="home-top-links" role="navigation" aria-label="Navegação da página inicial">
        <Link to="/events">Eventos</Link>
        <Link to="/devotionals">Devocionais</Link>
        <Link to="/live">Transmissões</Link>
      </div>
      {currentUser ? <Link className="home-login" to="/painel">Meu painel</Link>
        : <Link className="home-login" to="/login">Entrar <ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </header>
    <section className={`home-hero home-hero-${theme}`}>
      <div className="home-intro">
        <p className="home-church"><ThemeIcon size={20} aria-hidden="true" /> {churchName}</p>
        <h1>{copy[theme][0]} <em>{copy[theme][1]}</em></h1>
        <p>Acompanhe os cultos, participe dos encontros e viva a fé em comunidade.</p>
        <div className="home-actions">
          <Link to="/events">Ver agenda <ArrowDown size={17} aria-hidden="true" /></Link>
          <Link to="/live"><CirclePlay size={18} aria-hidden="true" /> Assistir ao culto</Link>
        </div>
        {!currentUser && <div className="home-auth">
          <Link to="/register">Criar Conta</Link>
        </div>}
      </div>
      <img className="home-art" width="1020" height="720" alt=""
        src={art[theme]} />
    </section>
  </>;
}
