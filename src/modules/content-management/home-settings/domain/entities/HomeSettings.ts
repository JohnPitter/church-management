// Domain Entity - Home Settings (Simplified)
// Simple configuration for home page layout and sections

export enum HomeLayoutStyle {
  CANVA = 'canva',
  APPLE = 'apple',
  ENTERPRISE = 'enterprise'
}

export interface HomeSectionVisibility {
  // Common sections across all layouts
  hero: boolean;
  verseOfDay: boolean;
  quickActions: boolean;
  welcomeBanner: boolean; // Only for logged users
  features: boolean;
  events: boolean;
  statistics: boolean; // Only visible in Enterprise by default
  contact: boolean; // Only visible in Enterprise by default
  testimonials: boolean; // Optional section
  socialMedia: boolean; // Optional section
}

export interface HomeSettings {
  id: string;
  layoutStyle: HomeLayoutStyle;
  sections: HomeSectionVisibility;
  customization?: {
    churchName?: string;
    heroTitle?: string;
    heroSubtitle?: string;
    primaryColor?: string;
    secondaryColor?: string;
  };
  updatedAt: Date;
  updatedBy: string;
}

export const DEFAULT_HOME_SETTINGS: Omit<HomeSettings, 'id' | 'updatedAt' | 'updatedBy'> = {
  layoutStyle: HomeLayoutStyle.APPLE,
  sections: {
    hero: true,
    verseOfDay: true,
    quickActions: true,
    welcomeBanner: true,
    features: true,
    events: true,
    statistics: false,
    contact: false,
    testimonials: false,
    socialMedia: true
  },
  customization: {}
};

export const LAYOUT_STYLE_INFO = {
  [HomeLayoutStyle.CANVA]: {
    name: 'Canva Design',
    description: 'Cores expressivas e ilustração em tons de violeta e pêssego.',
    icon: '🎨',
    colors: { primary: '#7136ce', secondary: '#f1e8ff', accent: '#ffe7da' },
    characteristics: ['Ilustração em arco', 'Tipografia expressiva', 'Atalhos com cores suaves']
  },
  [HomeLayoutStyle.APPLE]: {
    name: 'Apple Design',
    description: 'Composição minimalista em verde e tons naturais.',
    icon: '🍎',
    colors: { primary: '#10665e', secondary: '#f4efe5', accent: '#e3f2ed' },
    characteristics: ['Tipografia com serifa na abertura', 'Ilustração integrada ao texto', 'Superfícies claras']
  },
  [HomeLayoutStyle.ENTERPRISE]: {
    name: 'Enterprise Design',
    description: 'Composição institucional em azul profundo e verde claro.',
    icon: '🏢',
    colors: { primary: '#14518b', secondary: '#0b3154', accent: '#a9eddf' },
    characteristics: ['Abertura em dois painéis', 'Azul institucional', 'Navegação direta']
  }
};

export const SECTION_INFO = {
  hero: {
    name: 'Banner Principal',
    description: 'Cabeçalho com título, subtítulo e informações principais',
    required: true
  },
  verseOfDay: {
    name: 'Versículo do Dia',
    description: 'Exibe o versículo bíblico do dia',
    required: false
  },
  quickActions: {
    name: 'Ações Rápidas',
    description: 'Botões para Live, Eventos e Blog',
    required: true
  },
  welcomeBanner: {
    name: 'Banner de Boas-vindas',
    description: 'Mensagem personalizada para usuários logados',
    required: false
  },
  features: {
    name: 'Recursos/Funcionalidades',
    description: 'Grade com links para todas as funcionalidades do sistema',
    required: true
  },
  events: {
    name: 'Próximos Eventos',
    description: 'Lista dos eventos futuros',
    required: false
  },
  statistics: {
    name: 'Estatísticas',
    description: 'Números da igreja (membros, projetos, anos, etc.)',
    required: false
  },
  contact: {
    name: 'Informações de Contato',
    description: 'Endereço, telefone, email, mapa',
    required: false
  },
  testimonials: {
    name: 'Testemunhos',
    description: 'Depoimentos de membros',
    required: false
  },
  socialMedia: {
    name: 'Redes Sociais',
    description: 'Links para redes sociais da igreja',
    required: false
  }
};
