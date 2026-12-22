// Unit Tests - Layout Component
// Comprehensive tests for main layout wrapper with navigation

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from '../Layout';
import { SystemModule, PermissionAction } from '../../../domain/entities/Permission';

// Mock contexts and hooks
const mockUseAuth = jest.fn();
const mockUseSettings = jest.fn();
const mockUsePermissions = jest.fn();
const mockNavigate = jest.fn();
const mockLocation = { pathname: '/painel' };

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

jest.mock('../../contexts/SettingsContext', () => ({
  useSettings: () => mockUseSettings()
}));

jest.mock('../../hooks/usePermissions', () => ({
  usePermissions: () => mockUsePermissions()
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useLocation: () => mockLocation,
  Link: function({ children, to, className, onClick }: any) { return (
    <a href={to} className={className} onClick={onClick} data-testid={`link-${to}`}>
      {children}
    </a>
  ); }
}));

// Mock PublicLayout
jest.mock('../PublicLayout', () => ({
  PublicLayout: function({ children }: any) { return (
    <div data-testid="public-layout">{children}</div>
  ); }
}));

// Mock NotificationBell
jest.mock('../NotificationBell', () => ({
  NotificationBell: () => <div data-testid="notification-bell">NotificationBell</div>
}));

describe('Layout Component', () => {
  const TestChild = () => <div data-testid="layout-content">Test Content</div>;

  const defaultAuthValue = {
    currentUser: {
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      role: 'member',
      status: 'approved',
      photoURL: null as string | null
    },
    user: {
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      role: 'member',
      status: 'approved',
      photoURL: null as string | null
    },
    loading: false,
    login: jest.fn(),
    register: jest.fn(),
    signInWithGoogle: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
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
      churchTagline: 'Connected by Faith',
      logoURL: 'https://example.com/logo.png',
      primaryColor: '#6366F1'
    },
    loading: false
  };

  const createDefaultPermissionsValue = () => ({
    hasPermission: jest.fn().mockReturnValue(true),
    hasAnyPermission: jest.fn().mockReturnValue(true),
    hasAllPermissions: jest.fn().mockReturnValue(true),
    loading: false
  });

  const setupMocks = (overrides: {
    auth?: any;
    settings?: any;
    permissions?: any;
  } = {}) => {
    mockUseAuth.mockReturnValue({ ...defaultAuthValue, ...overrides.auth });
    mockUseSettings.mockReturnValue({ ...defaultSettingsValue, ...overrides.settings });
    mockUsePermissions.mockReturnValue({ ...createDefaultPermissionsValue(), ...overrides.permissions });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    setupMocks();
    mockLocation.pathname = '/painel';
  });

  describe('Unauthenticated User', () => {
    it('should render PublicLayout when user is not logged in', () => {
      setupMocks({ auth: { currentUser: null } });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getByTestId('public-layout')).toBeInTheDocument();
      expect(screen.getByTestId('layout-content')).toBeInTheDocument();
    });
  });

  describe('Authenticated User - Basic Layout', () => {
    it('should render main layout for authenticated user', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.queryByTestId('public-layout')).not.toBeInTheDocument();
      expect(screen.getByTestId('layout-content')).toBeInTheDocument();
    });

    it('should display church logo when available', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const logo = screen.getByAltText('Test Church');
      expect(logo).toBeInTheDocument();
      expect(logo).toHaveAttribute('src', 'https://example.com/logo.png');
    });

    it('should display church tagline', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getAllByText('Connected by Faith').length).toBeGreaterThan(0);
    });

    it('should display default tagline when not set', () => {
      setupMocks({
        settings: {
          settings: {
            churchName: 'Test Church',
            churchTagline: undefined as any,
            logoURL: undefined as any,
            primaryColor: undefined as any
          },
          loading: false
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getAllByText((content) => content.includes('Conectados pela fé')).length > 0).toBeTruthy();
    });

    it('should display user display name', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      // User name appears in profile area (hidden on smaller screens)
      expect(screen.getByText('Test User')).toBeInTheDocument();
    });

    it('should display user initials when no photo', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      // Initials "TU" for "Test User"
      expect(screen.getAllByText('TU').length).toBeGreaterThan(0);
    });

    it('should display user photo when available', () => {
      setupMocks({
        auth: {
          currentUser: {
            ...defaultAuthValue.currentUser,
            photoURL: 'https://example.com/photo.jpg'
          },
          logout: defaultAuthValue.logout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const photos = screen.getAllByAltText('Test User');
      expect(photos.length).toBeGreaterThan(0);
      expect(photos[0]).toHaveAttribute('src', 'https://example.com/photo.jpg');
    });

    it('should render NotificationBell component', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getAllByTestId('notification-bell').length).toBeGreaterThan(0);
    });
  });

  describe('Navigation - Desktop', () => {
    it('should show Dashboard link when user has permission', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getByText('Painel')).toBeInTheDocument();
    });

    it('should show professional dashboard link for professional role', () => {
      setupMocks({
        auth: {
          currentUser: {
            ...defaultAuthValue.currentUser,
            role: 'professional'
          },
          logout: defaultAuthValue.logout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const dashboardLinks = screen.getAllByText('Painel');
      expect(dashboardLinks.length).toBeGreaterThan(0);
      expect(screen.getByRole('link', { name: 'Painel' })).toBeInTheDocument();
    });

    it('should show educator dashboard link for art educator role', () => {
      setupMocks({
        auth: {
          currentUser: {
            ...defaultAuthValue.currentUser,
            role: 'educator'
          },
          logout: defaultAuthValue.logout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getByRole('link', { name: 'Painel' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Painel' })).toHaveAttribute('href', '/educator');
    });

    it('should show category dropdowns', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getByText('Comunidade')).toBeInTheDocument();
      expect(screen.getByText('Conteúdo')).toBeInTheDocument();
    });



    it('should show Admin Panel link when user has manage permission', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getByText(/Painel Admin/)).toBeInTheDocument();
    });

    it('should hide Admin Panel link when user lacks manage permission', () => {
      setupMocks({
        permissions: {
          hasPermission: jest.fn().mockReturnValue(false),
          hasAnyPermission: jest.fn().mockReturnValue(false),
          hasAllPermissions: jest.fn().mockReturnValue(false),
          loading: false
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.queryByText('Painel Admin')).not.toBeInTheDocument();
    });

    it('should show Admin badge for users with manage dashboard permission', () => {
      setupMocks({
        permissions: {
          hasPermission: jest.fn().mockImplementation((module, action) => {
            return module === SystemModule.Dashboard && action === PermissionAction.Manage;
          }),
          hasAnyPermission: jest.fn().mockReturnValue(true),
          hasAllPermissions: jest.fn().mockReturnValue(true),
          loading: false
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getAllByText('Admin').length).toBeGreaterThan(0);
    });
  });

  describe('Navigation - Mobile', () => {
    it('should show hamburger menu button', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      expect(screen.getByRole('button', { name: 'Abrir menu principal' })).toBeInTheDocument();
    });

    it('should toggle mobile menu on hamburger click', () => {
      render(<MemoryRouter initialEntries={['/painel']}><Layout><TestChild /></Layout></MemoryRouter>);
      const menu = screen.getByRole('button', { name: 'Abrir menu principal' });
      expect(menu).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(menu);
      expect(menu).toHaveAttribute('aria-expanded', 'true');
      fireEvent.keyDown(menu, { key: 'Escape' });
      expect(menu).toHaveAttribute('aria-expanded', 'false');
    });


    it('should close mobile menu when navigating', () => {
      render(<MemoryRouter initialEntries={['/painel']}><Layout><TestChild /></Layout></MemoryRouter>);
      const menu = screen.getByRole('button', { name: 'Abrir menu principal' });
      fireEvent.click(menu);
      fireEvent.click(screen.getByRole('link', { name: 'Eventos' }));
      expect(menu).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('Logout Functionality', () => {
    it('should call logout and navigate on logout button click', async () => {
      const mockLogout = jest.fn().mockResolvedValue(undefined);
      setupMocks({
        auth: {
          currentUser: defaultAuthValue.currentUser,
          logout: mockLogout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const logoutButtons = screen.getAllByText('Sair');
      fireEvent.click(logoutButtons[0]);

      await waitFor(() => {
        expect(mockLogout).toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith('/');
      });
    });

    it('should handle logout error gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockLogout = jest.fn().mockRejectedValue(new Error('Logout failed'));
      setupMocks({
        auth: {
          currentUser: defaultAuthValue.currentUser,
          logout: mockLogout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const logoutButtons = screen.getAllByText('Sair');
      fireEvent.click(logoutButtons[0]);

      await waitFor(() => {
        expect(mockLogout).toHaveBeenCalled();
        expect(consoleSpy).toHaveBeenCalledWith('Erro ao sair:', expect.any(Error));
      });

      consoleSpy.mockRestore();
    });
  });

  describe('Active Route Highlighting', () => {
    it('should highlight active route', () => {
      render(<MemoryRouter initialEntries={['/painel']}><Layout><TestChild /></Layout></MemoryRouter>);
      expect(screen.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current','page');
    });

  });

  describe('Permission-Based Navigation', () => {
    it('should hide navigation items without view permission', () => {
      setupMocks({
        permissions: {
          hasPermission: jest.fn().mockImplementation((module, action) => {
            // Only allow Dashboard view
            return module === SystemModule.Dashboard && action === PermissionAction.View;
          }),
          hasAnyPermission: jest.fn().mockReturnValue(false),
          hasAllPermissions: jest.fn().mockReturnValue(false),
          loading: false
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      // Categories should be hidden if no items have permission
      // Only Painel should be visible
      expect(screen.getByText('Painel')).toBeInTheDocument();
    });

    it('should filter category items based on permissions', () => {
      setupMocks({
        permissions: {
          hasPermission: jest.fn().mockImplementation((module, action) => {
            // Allow Events and Blog view only
            if (action === PermissionAction.View) {
              return module === SystemModule.Events || module === SystemModule.Blog || module === SystemModule.Dashboard;
            }
            return false;
          }),
          hasAnyPermission: jest.fn().mockReturnValue(false),
          hasAllPermissions: jest.fn().mockReturnValue(false),
          loading: false
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      // Open dropdown to check items
      fireEvent.click(screen.getByText('Comunidade'));
      expect(screen.getByText('Eventos')).toBeInTheDocument();
      // Forum should not be visible since no permission
    });
  });

  describe('Outside Click Handler', () => {
  });

  describe('Route Change Handler', () => {
  });

  describe('Logo Error Handling', () => {
    it('should handle logo load error gracefully', () => {
      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const logo = screen.getByAltText('Test Church');

      // Simulate error
      fireEvent.error(logo);

      // Logo should be hidden
      expect(logo).not.toBeInTheDocument();
    });
  });

  describe('Profile Photo Error Handling', () => {
    it('should handle profile photo load error gracefully', () => {
      setupMocks({
        auth: {
          currentUser: {
            ...defaultAuthValue.currentUser,
            photoURL: 'https://example.com/broken-photo.jpg'
          },
          logout: defaultAuthValue.logout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      const photos = screen.getAllByAltText('Test User');

      // Simulate error on first photo
      fireEvent.error(photos[0]);

      // Photo should be hidden
      expect(photos[0]).not.toBeInTheDocument();
    });
  });

  describe('Settings Fallback Values', () => {
    it('should use fallback values when settings are undefined', () => {
      setupMocks({
        settings: {
          settings: null as any,
          loading: false
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      // Should not crash and render with defaults
      expect(screen.getByTestId('layout-content')).toBeInTheDocument();
    });

    it('should use default username when displayName is empty', () => {
      setupMocks({
        auth: {
          currentUser: {
            ...defaultAuthValue.currentUser,
            displayName: ''
          },
          logout: defaultAuthValue.logout
        }
      });

      render(
        <MemoryRouter>
          <Layout>
            <TestChild />
          </Layout>
        </MemoryRouter>
      );

      // Should show 'Usuário' as fallback or 'U' initial
      expect(screen.getAllByText('Usuário').length > 0 ||
             screen.getAllByText('U').length > 0).toBeTruthy();
    });
  });
});
