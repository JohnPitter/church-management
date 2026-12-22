// Unit Tests - EnterpriseHomeLayout Component
// Comprehensive tests for Enterprise design home layout

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EnterpriseHomeLayout } from '../EnterpriseHomeLayout';
import { HomeSectionVisibility } from '@modules/content-management/home-settings/domain/entities/HomeSettings';
import { BibleVerse } from '@/data/verses';

// Mock contexts
const mockUseAuth = jest.fn();
const mockUseSettings = jest.fn();
const mockNavigate = jest.fn();

jest.mock('../../../hooks/useBibleDay', () => ({ useBibleDay: () => null }));

jest.mock('../../../../services/verseVideos', () => ({ getVerseVideos: async () => [] }));

jest.mock('../../../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

jest.mock('../../../contexts/SettingsContext', () => ({
  useSettings: () => mockUseSettings()
}));

jest.mock('date-fns/locale', () => ({
  ptBR: {}
}));

jest.mock('date-fns', () => ({
  format: () => 'sábado, 15 de junho de 2024'
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  Link: function({ children, to, className }: any) { return (
    <a href={to} className={className} data-testid={`link-${to}`}>
      {children}
    </a>
  ); }
}));

describe('EnterpriseHomeLayout Component', () => {
  const defaultSections: HomeSectionVisibility = {
    hero: true,
    verseOfDay: true,
    quickActions: true,
    welcomeBanner: true,
    features: true,
    events: true,
    statistics: true,
    contact: true,
    testimonials: true,
    socialMedia: true
  };

  const defaultVerseOfDay: BibleVerse = {
    text: 'Porque Deus tanto amou o mundo que deu o seu Filho Unigenito.',
    reference: 'Joao 3:16'
  };


  const defaultAuthValue = {
    currentUser: {
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User'
    },
    user: {
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User'
    },
    loading: false,
    login: jest.fn(),
    register: jest.fn(),
    signInWithGoogle: jest.fn(),
    logout: jest.fn(),
    refreshUser: jest.fn(),
    canCreateContent: jest.fn().mockReturnValue(false),
    isProfessional: jest.fn().mockReturnValue(false),
    canAccessSystem: jest.fn().mockReturnValue(true),
    linkEmailPassword: jest.fn(),
    getSignInMethods: jest.fn()
  };

  const defaultSettingsValue = {
    settings: {
      churchName: 'Test Church',
      churchAddress: '123 Church Street, City, State'
    },
    loading: false
  };

  const renderComponent = (props: Partial<{
    sections: HomeSectionVisibility;
    verseOfDay: BibleVerse;
  }> = {}) => {
    return render(
      <MemoryRouter>
        <EnterpriseHomeLayout
          sections={props.sections || defaultSections}
          verseOfDay={props.verseOfDay || defaultVerseOfDay}
        />
      </MemoryRouter>
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue(defaultAuthValue);
    mockUseSettings.mockReturnValue(defaultSettingsValue);
  });

  describe('Hero Section', () => {
    it('should render hero section when enabled', () => {
      renderComponent();

      expect(screen.getByText(/Nossa igreja,/)).toBeInTheDocument();
      expect(screen.getByText('Test Church', { selector: '.home-church' })).toBeInTheDocument();
    });


    it('should display default church name when not set', () => {
      mockUseSettings.mockReturnValue({
        settings: { churchName: null },
        loading: false
      });

      renderComponent();

      expect(screen.getByText('Igreja', { selector: '.home-church' })).toBeInTheDocument();
    });

    it('should not render hero section when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, hero: false }
      });

      expect(screen.queryByText(/Nossa igreja,/)).not.toBeInTheDocument();
    });

    it('should navigate to events on button click', () => {
      renderComponent();

      expect(screen.getByRole('link', { name: 'Ver agenda' })).toHaveAttribute('href', '/events');
    });

    it('should link to transmissions', () => {
      renderComponent();
      expect(screen.getByRole('link', { name: 'Assistir ao culto' })).toHaveAttribute('href', '/live');
    });

    describe('Login/Register Buttons', () => {
      it('should show login/register buttons when user is not authenticated', () => {
        mockUseAuth.mockReturnValue({ currentUser: null });

        renderComponent();

        expect(screen.getByTestId('link-/login')).toBeInTheDocument();
        expect(screen.getByTestId('link-/register')).toBeInTheDocument();
      });

      it('should hide login/register buttons when user is authenticated', () => {
        renderComponent();

        expect(screen.queryByTestId('link-/login')).not.toBeInTheDocument();
        expect(screen.queryByTestId('link-/register')).not.toBeInTheDocument();
      });
    });
  });

  describe('Statistics Section', () => {
    it('should render statistics section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Nossa Comunidade em Números')).toBeInTheDocument();
      expect(screen.getByText('Valores ilustrativos')).toBeInTheDocument();
    });

    it('should display statistics cards', () => {
      renderComponent();

      expect(screen.getByText('2.500+')).toBeInTheDocument();
      expect(screen.getByText('Membros Ativos')).toBeInTheDocument();
      expect(screen.getByText('15')).toBeInTheDocument();
      expect(screen.getAllByText('Projetos Sociais').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('38+')).toBeInTheDocument();
      expect(screen.getByText('Anos de História')).toBeInTheDocument();
      expect(screen.getByText('10k+')).toBeInTheDocument();
      expect(screen.getByText('Vidas Transformadas')).toBeInTheDocument();
    });

    it('should not render statistics section when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, statistics: false }
      });

      expect(screen.queryByText('Nossa Comunidade em Números')).not.toBeInTheDocument();
    });
  });

  describe('Verse of Day Section', () => {
    it('should render verse of day section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Palavra do Dia')).toBeInTheDocument();
      expect(screen.getByText((content) =>
        content.includes('Porque Deus tanto amou')
      )).toBeInTheDocument();
      expect(screen.getByText('Joao 3:16')).toBeInTheDocument();
    });

    it('should not render verse of day when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, verseOfDay: false }
      });

      expect(screen.queryByText('Palavra do Dia')).not.toBeInTheDocument();
    });

    it('should display custom verse', () => {
      const customVerse: BibleVerse = {
        text: 'O Senhor e o meu pastor; nada me faltara.',
        reference: 'Salmos 23:1'
      };

      renderComponent({ verseOfDay: customVerse });

      expect(screen.getByText((content) =>
        content.includes('O Senhor e o meu pastor')
      )).toBeInTheDocument();
      expect(screen.getByText('Salmos 23:1')).toBeInTheDocument();
    });
  });

  describe('Welcome Banner Section', () => {
    it('should render welcome banner for authenticated user when enabled', () => {
      renderComponent();

      expect(screen.getByText((content) =>
        content.includes('Olá, Test User')
      )).toBeInTheDocument();
      expect(screen.getByText((content) =>
        content.includes('Confira as novidades da comunidade.')
      )).toBeInTheDocument();
    });

    it('should not render welcome banner when user is not authenticated', () => {
      mockUseAuth.mockReturnValue({ currentUser: null });

      renderComponent();

      expect(screen.queryByText((content) =>
        content.includes('Olá, Test User')
      )).not.toBeInTheDocument();
    });

    it('should not render welcome banner when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, welcomeBanner: false }
      });

      expect(screen.queryByText((content) =>
        content.includes('Confira as novidades da comunidade.')
      )).not.toBeInTheDocument();
    });

    it('should display email when displayName is not set', () => {
      mockUseAuth.mockReturnValue({
        currentUser: {
          id: 'user-1',
          email: 'test@example.com',
          displayName: null
        }
      });

      renderComponent();

      expect(screen.getByText((content) =>
        content.includes('Olá, test@example.com')
      )).toBeInTheDocument();
    });

    it('should navigate to painel on button click', () => {
      renderComponent();

      fireEvent.click(screen.getByText('Acessar Painel'));

      expect(mockNavigate).toHaveBeenCalledWith('/painel');
    });
  });

  describe('Features/Services Section', () => {
    it('should render features section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Serviços e Recursos')).toBeInTheDocument();
    });

    it('should display all service cards', () => {
      renderComponent();

      expect(screen.getByText('Agenda de Eventos')).toBeInTheDocument();
      expect(screen.getByText('Mensagens e Blog')).toBeInTheDocument();
      expect(screen.getByText('Transmissões Online')).toBeInTheDocument();
      expect(screen.getAllByText('Projetos Sociais').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Devocionais Diários')).toBeInTheDocument();
      expect(screen.getByText('Aniversariantes')).toBeInTheDocument();
      expect(screen.getByText('Nossa Liderança')).toBeInTheDocument();
      expect(screen.getByText('Membros')).toBeInTheDocument();
    });

    it('should navigate on service card click', () => {
      renderComponent();

      fireEvent.click(screen.getByText('Agenda de Eventos'));

      expect(mockNavigate).toHaveBeenCalledWith('/events');
    });

    it('should not render features section when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, features: false }
      });

      expect(screen.queryByText('Serviços e Recursos')).not.toBeInTheDocument();
    });
  });

  describe('Quick Actions Section', () => {
    it('should render quick actions section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Ações Rápidas')).toBeInTheDocument();
    });

    it('should display action buttons', () => {
      renderComponent();

      expect(screen.getByText('Fazer Doação')).toBeInTheDocument();
      expect(screen.getByText('Oração')).toBeInTheDocument();
      expect(screen.getByText('Fale Conosco')).toBeInTheDocument();
    });

    it('should navigate on action button click', () => {
      renderComponent();

      fireEvent.click(screen.getByText('Fazer Doação'));

      expect(mockNavigate).toHaveBeenCalledWith('/donate');
    });

    it('should not render quick actions when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, quickActions: false }
      });

      expect(screen.queryByText('Ações Rápidas')).not.toBeInTheDocument();
    });
  });

  describe('Events Section', () => {
    it('should render events section when enabled', () => {
      renderComponent();

      expect(screen.getByRole('heading', { name: 'Próximos Eventos', level: 2 })).toBeInTheDocument();
      expect(screen.getByText('Confira as datas dos cultos, encontros e atividades da comunidade.')).toBeInTheDocument();
    });

    it('should navigate to events on button click', () => {
      renderComponent();

      expect(screen.getByRole('link', { name: 'Ver Calendário Completo' })).toHaveAttribute('href', '/events');
    });

    it('should not render events section when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, events: false }
      });

      expect(screen.queryByRole('heading', { name: 'Próximos Eventos', level: 2 })).not.toBeInTheDocument();
    });
  });

  describe('Testimonials Section', () => {
    it('should render testimonials section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Histórias que Inspiram')).toBeInTheDocument();
    });

    it('should display testimonial cards', () => {
      renderComponent();

      expect(screen.getByText((content) =>
        content.includes('Esta comunidade transformou minha vida')
      )).toBeInTheDocument();
      expect(screen.getByText('— Maria Silva')).toBeInTheDocument();
      expect(screen.getByText((content) =>
        content.includes('Os projetos sociais me deram propósito')
      )).toBeInTheDocument();
      expect(screen.getByText('— João Santos')).toBeInTheDocument();
    });

    it('should not render testimonials when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, testimonials: false }
      });

      expect(screen.queryByText('Histórias que Inspiram')).not.toBeInTheDocument();
    });
  });

  describe('Contact Section', () => {
    it('should render contact section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Vamos Conversar')).toBeInTheDocument();
      expect(screen.getByText('Entre em contato com a igreja ou veja como chegar.')).toBeInTheDocument();
    });

    it('should navigate to contact on message button click', () => {
      renderComponent();

      expect(screen.getByRole('link', { name: 'Enviar Mensagem' })).toHaveAttribute('href', '/contact');
    });

    it('should open Google Maps when address is available', () => {
      renderComponent();

      const location = screen.getByRole('link', { name: 'Nossa Localização' });
      expect(location).toHaveAttribute('href', expect.stringContaining('google.com/maps'));
      expect(location).toHaveAttribute('target', '_blank');
    });

    it('should navigate to contact when no address is available', () => {
      mockUseSettings.mockReturnValue({
        settings: { churchName: 'Test Church', churchAddress: null },
        loading: false
      });

      renderComponent();

      expect(screen.getByRole('link', { name: 'Nossa Localização' })).toHaveAttribute('href', '/contact');
    });

    it('should not render contact section when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, contact: false }
      });

      expect(screen.queryByText('Vamos Conversar')).not.toBeInTheDocument();
    });
  });

  describe('Social Media Section', () => {
    it('should render social media section when enabled', () => {
      renderComponent();

      expect(screen.getByText('Siga-nos nas Redes Sociais')).toBeInTheDocument();
    });

    it('should display social media cards', () => {
      renderComponent();

      expect(screen.getByText('Instagram')).toBeInTheDocument();
      expect(screen.getByText('Facebook')).toBeInTheDocument();
      expect(screen.getByText('YouTube')).toBeInTheDocument();
      expect(screen.getByText('X (Twitter)')).toBeInTheDocument();
    });

    it('should not render social media section when disabled', () => {
      renderComponent({
        sections: { ...defaultSections, socialMedia: false }
      });

      expect(screen.queryByText('Siga-nos nas Redes Sociais')).not.toBeInTheDocument();
    });
  });

  describe('All Sections Disabled', () => {
    it('should render empty container when all sections disabled', () => {
      const allDisabled: HomeSectionVisibility = {
        hero: false,
        verseOfDay: false,
        quickActions: false,
        welcomeBanner: false,
        features: false,
        events: false,
        statistics: false,
        contact: false,
        testimonials: false,
        socialMedia: false
      };

      const { container } = renderComponent({ sections: allDisabled });

      // Should have the main container but no sections
      expect(container.querySelector('.home-page-enterprise')).toBeInTheDocument();
    });
  });

  describe('Settings Integration', () => {
    it('should use church name from settings', () => {
      mockUseSettings.mockReturnValue({
        settings: { churchName: 'Custom Church Name' },
        loading: false
      });

      renderComponent();

      expect(screen.getByText('Custom Church Name', { selector: '.home-church' })).toBeInTheDocument();
    });

    it('should handle undefined settings gracefully', () => {
      mockUseSettings.mockReturnValue({
        settings: null,
        loading: false
      });

      renderComponent();

      // Should render with fallback values
      expect(screen.getByText('Igreja', { selector: '.home-church' })).toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('should render the social media grid', () => {
      const { container } = renderComponent();

      expect(container.querySelector('.home-socials .home-resource-grid')).toBeInTheDocument();
      expect(container.querySelectorAll('.home-socials .home-social-card')).toHaveLength(4);
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading hierarchy', () => {
      renderComponent();

      // Check for h1
      const h1Elements = screen.getAllByRole('heading', { level: 1 });
      expect(h1Elements.length).toBeGreaterThan(0);

      // Check for h2
      const h2Elements = screen.getAllByRole('heading', { level: 2 });
      expect(h2Elements.length).toBeGreaterThan(0);
    });

    it('should have proper button roles', () => {
      renderComponent();

      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);
    });
  });
});
