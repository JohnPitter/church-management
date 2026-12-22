// Unit Tests - Admin Projects Management Page
// Comprehensive tests for projects CRUD operations and registrations management

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AdminProjectsManagementPage } from '../AdminProjectsManagementPage';
import { Project, ProjectStatus, ProjectRegistration, RegistrationStatus } from '@modules/content-management/projects/domain/entities/Project';

jest.mock('../../components/project-enrollments/ProjectEnrollmentsPanel', () => ({
  ProjectEnrollmentsPanel: () => null
}));
jest.mock('../../hooks/useProjectParticipationCounts', () => ({
  useProjectParticipationCounts: () => ({ counts: {}, refresh: jest.fn() })
}));

const mockStoredPermission = jest.fn();
jest.mock('../../hooks/useStoredPermissions', () => ({ useStoredPermissions: () => mockStoredPermission }));
const mockCall = jest.fn();
jest.mock('firebase/functions', () => ({ httpsCallable: () => (data: object) => mockCall(data) }));

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  onSnapshot: jest.fn((_ref, next) => { next({ docs: [] }); return () => {}; })
}));

// Mock Firebase config
jest.mock('../../components/ConfirmDialog', () => ({
  useConfirmDialog: () => ({
    confirm: jest.fn(async (options?: any) => global.confirm(options?.message ?? '')),
    prompt: jest.fn().mockResolvedValue('')
  }),
  ConfirmDialogProvider: ({ children }: any) => children
}));

jest.mock('react-hot-toast', () => {
  const toast = (message: string) => global.alert(message);
  toast.success = (message: string) => global.alert(message);
  toast.error = (message: string) => global.alert(message);
  return { __esModule: true, default: toast };
});

jest.mock('@/config/firebase', () => ({
  db: {},
  functions: {},
  storage: {}
}));

// Mock AuthContext
const mockCurrentUser = {
  id: 'user-123',
  email: 'admin@test.com',
  displayName: 'Test Admin',
  role: 'admin',
  status: 'approved'
  ,
  createdAt: new Date(),
  updatedAt: new Date()
};

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    currentUser: mockCurrentUser,
    user: mockCurrentUser,
    loading: false,
    login: jest.fn().mockResolvedValue(mockCurrentUser),
    register: jest.fn().mockResolvedValue(mockCurrentUser),
    signInWithGoogle: jest.fn().mockResolvedValue(mockCurrentUser),
    logout: jest.fn().mockResolvedValue(undefined),
    refreshUser: jest.fn().mockResolvedValue(undefined),
    canCreateContent: jest.fn().mockReturnValue(true),
    isProfessional: jest.fn().mockReturnValue(false),
    canAccessSystem: jest.fn().mockReturnValue(true),
    linkEmailPassword: jest.fn().mockResolvedValue(undefined),
    getSignInMethods: jest.fn().mockResolvedValue(['password']).mockResolvedValue(['password'])
  })
}));

// Mock useNotificationActions
const mockNotifyNewProject = jest.fn().mockResolvedValue(5);

jest.mock('../../hooks/useNotificationActions', () => ({
  useNotificationActions: () => ({
    notifyNewProject: mockNotifyNewProject
  })
}));

// Mock usePermissions
const mockHasPermission = jest.fn();
const mockPermissionsLoading = jest.fn();

jest.mock('../../hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermission: mockHasPermission,
    loading: mockPermissionsLoading()
  })
}));

// Mock FirebaseProjectRepository - Create mock functions outside jest.mock to avoid hoisting issues
const mockFindAll = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockUpdateStatus = jest.fn();
const mockFindRegistrations = jest.fn();
const mockUpdateRegistrationStatus = jest.fn();

jest.mock('@modules/content-management/projects/infrastructure/repositories/FirebaseProjectRepository', () => {
  return {
    FirebaseProjectRepository: function() {
      return {
        findAll: mockFindAll,
        create: mockCreate,
        update: mockUpdate,
        delete: mockDelete,
        updateStatus: mockUpdateStatus,
        findRegistrations: mockFindRegistrations,
        updateRegistrationStatus: mockUpdateRegistrationStatus
      };
    }
  };
});

// Mock loggingService
jest.mock('@modules/shared-kernel/logging/infrastructure/services/LoggingService', () => ({
  loggingService: {
    logDatabase: jest.fn(),
    logApi: jest.fn()
  }
}));

// Mock NotificationService
jest.mock('@modules/shared-kernel/notifications/infrastructure/services/NotificationService', () => ({
  NotificationService: jest.fn().mockImplementation(() => ({
    notifyProjectApproval: jest.fn().mockResolvedValue(undefined),
    notifyProjectRejection: jest.fn().mockResolvedValue(undefined)
  }))
}));

// Mock window.confirm
const mockConfirm = jest.fn();
const mockAlert = jest.fn();

beforeAll(() => {
  window.confirm = mockConfirm;
  window.alert = mockAlert;
});

// Helper to create mock projects
const createMockProject = (overrides: Partial<Project> = {}): Project => ({
  id: 'project-1',
  name: 'Test Project',
  description: 'Test Description',
  objectives: ['Objective 1', 'Objective 2'],
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-12-31'),
  responsible: 'John Doe',
  status: ProjectStatus.Active,
  category: 'Ação Social',
  budget: 10000,
  maxParticipants: 20,
  requiresApproval: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  createdBy: 'user-123',
  ...overrides
});

const createMockRegistration = (overrides: Partial<ProjectRegistration> = {}): ProjectRegistration => ({
  id: 'reg-1',
  projectId: 'project-1',
  userId: 'user-456',
  userName: 'test@user.com',
  registrationDate: new Date(),
  status: RegistrationStatus.Pending,
  ...overrides
});

describe('AdminProjectsManagementPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockPermissionsLoading.mockReturnValue(false);
    mockFindAll.mockResolvedValue([]);
    mockConfirm.mockReturnValue(true);
    mockStoredPermission.mockReturnValue(true);
    mockCall.mockImplementation(async ({ action }) => ({ data: action === 'totals' ? { totals: {} } : { execution: null } }));
  });

  describe('Valor de execução', () => {
    const draft = { requested: '100', contribution: '0', percentages: ['100', '0', '0', '0', '0', '0'] };
    const saves = () => mockCall.mock.calls.filter(([data]) => data.action === 'save');
    const fillProject = async () => {
      fireEvent.click(await screen.findByText('Novo Projeto'));
      fireEvent.change(screen.getByPlaceholderText('Ex: Cestas Básicas'), { target: { value: 'Oficina' } });
      fireEvent.change(screen.getByPlaceholderText('Descrição detalhada do projeto...'), { target: { value: 'Aulas' } });
      fireEvent.change(document.querySelectorAll('input[type="date"]')[1], { target: { value: '2027-12-31' } });
    };
    const fillExecution = (percentage: string) => {
      fireEvent.change(screen.getByLabelText('Valor solicitado'), { target: { value: '100' } });
      fireEvent.change(screen.getByLabelText('Percentual (%) de Recursos Humanos'), { target: { value: percentage } });
    };

    it('mostra o total salvo de cada projeto com uma única chamada', async () => {
      mockFindAll.mockResolvedValue([createMockProject({ id: 'a' }), createMockProject({ id: 'b', name: 'Outro' })]);
      mockCall.mockResolvedValue({ data: { totals: { a: 10001 } } });
      render(<AdminProjectsManagementPage />);
      expect(await screen.findByText(/R\$\s100,01/)).toBeInTheDocument();
      expect(screen.getByText('Não informado')).toBeInTheDocument();
      expect(mockCall.mock.calls).toEqual([[{ action: 'totals' }]]);
    });

    it('cria o projeto já com a execução e exige 100%', async () => {
      mockCreate.mockResolvedValue(createMockProject({ id: 'novo' }));
      render(<AdminProjectsManagementPage />);
      await fillProject();
      fillExecution('90');
      fireEvent.click(screen.getByText('Criar Projeto'));
      expect(mockAlert).toHaveBeenCalledWith('A soma dos percentuais do valor de execução deve ser 100%.');
      expect(mockCreate).not.toHaveBeenCalled();
      fillExecution('100');
      fireEvent.click(screen.getByText('Criar Projeto'));
      await waitFor(() => expect(mockAlert).toHaveBeenCalledWith('Projeto criado com sucesso!'));
      expect(saves()).toEqual([[{ action: 'save', projectId: 'novo', values: draft }]]);
      expect(JSON.stringify(mockCreate.mock.calls)).not.toContain('requested');
    });

    it('permite repetir só a execução quando ela falha, sem duplicar o projeto', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockCreate.mockResolvedValue(createMockProject({ id: 'novo' }));
      let fail = true;
      mockCall.mockImplementation(async ({ action }) => {
        if (action === 'save' && fail) throw new Error('indisponível');
        return { data: action === 'totals' ? { totals: {} } : { execution: null } };
      });
      render(<AdminProjectsManagementPage />);
      await fillProject();
      fillExecution('100');
      fireEvent.click(screen.getByText('Criar Projeto'));
      expect(await screen.findByText(/O projeto foi criado, mas o valor de execução ainda não foi salvo/)).toBeInTheDocument();
      await waitFor(() => expect(mockAlert).toHaveBeenCalledWith('Projeto criado, mas o valor de execução não foi salvo.'));
      expect(screen.queryByText('Criar Projeto')).not.toBeInTheDocument();
      fail = false;
      fireEvent.click(screen.getByRole('button', { name: 'Salvar valor de execução' }));
      expect(await screen.findByText('Valor de execução salvo.')).toBeInTheDocument();
      expect(saves()).toEqual([[{ action: 'save', projectId: 'novo', values: draft }], [{ action: 'save', projectId: 'novo', values: draft }]]);
      expect(mockCreate).toHaveBeenCalledTimes(1);
      consoleSpy.mockRestore();
    });

    it('esconde o bloco de quem não grava execução e cria sem ela', async () => {
      mockHasPermission.mockImplementation(module => module !== 'ong_finance');
      mockCreate.mockResolvedValue(createMockProject());
      render(<AdminProjectsManagementPage />);
      await fillProject();
      expect(screen.queryByLabelText('Valor solicitado')).not.toBeInTheDocument();
      fireEvent.click(screen.getByText('Criar Projeto'));
      await waitFor(() => expect(mockCreate).toHaveBeenCalled());
      expect(mockCall).not.toHaveBeenCalled();
    });
  });

  it('esconde programas quando só o padrão do perfil permitiria', async () => {
    mockStoredPermission.mockReturnValue(false);
    render(<AdminProjectsManagementPage />);
    expect(await screen.findByText('Novo Projeto')).toBeInTheDocument();
    expect(screen.queryByText('Gerenciar Programas')).not.toBeInTheDocument();
  });

  describe('Permission Checks', () => {
    it('should show loading state when permissions are loading', async () => {
      mockPermissionsLoading.mockReturnValueOnce(true);

      render(<AdminProjectsManagementPage />);

      expect(screen.getByText('Verificando permissões...')).toBeInTheDocument();
    });

    it('should show access denied when user lacks view permission', async () => {
      mockHasPermission.mockReturnValue(false);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Acesso Negado')).toBeInTheDocument();
      });

      expect(screen.getByText(/não tem permissão para visualizar projetos/i)).toBeInTheDocument();
    });

    it('should render page when user has view permission', async () => {
      mockHasPermission.mockReturnValue(true);
      mockFindAll.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Gerenciar Projetos')).toBeInTheDocument();
      });
    });
  });

  describe('Loading State', () => {
    it('should show loading skeleton while fetching projects', async () => {
      mockFindAll.mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        const skeleton = document.querySelector('.animate-pulse');
        expect(skeleton).toBeInTheDocument();
      });
    });

    it('should stop showing loading after projects are fetched', async () => {
      mockFindAll.mockResolvedValue([createMockProject()]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Test Project')).toBeInTheDocument();
      });
    });
  });

  describe('Empty State', () => {
    it('should show empty state when no projects exist', async () => {
      mockFindAll.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Nenhum projeto cadastrado')).toBeInTheDocument();
        expect(screen.getByText('Comece criando seu primeiro projeto')).toBeInTheDocument();
      });
    });

    it('should show no results message when filters return no matches', async () => {
      mockFindAll.mockResolvedValue([createMockProject({ status: ProjectStatus.Active })]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Test Project')).toBeInTheDocument();
      });

      // Change status filter to cancelled
      const statusSelect = screen.getAllByRole('combobox')[0];
      fireEvent.change(statusSelect, { target: { value: 'cancelled' } });

      await waitFor(() => {
        expect(screen.getByText('Nenhum projeto encontrado')).toBeInTheDocument();
      });
    });
  });

  describe('Projects List Display', () => {
    it('should display project information correctly', async () => {
      const project = createMockProject({
        name: 'Social Action Project',
        description: 'Help the community',
        responsible: 'Jane Smith',
        budget: 15000
      });
      mockFindAll.mockResolvedValue([project]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Social Action Project')).toBeInTheDocument();
        expect(screen.getByText('Help the community')).toBeInTheDocument();
        expect(screen.getByText('Jane Smith')).toBeInTheDocument();
        expect(screen.getByText('Histórico · R$ 15.000')).toBeInTheDocument();
      });
    });

    it('should display statistics cards correctly', async () => {
      const projects = [
        createMockProject({ id: '1', status: ProjectStatus.Active }),
        createMockProject({ id: '2', status: ProjectStatus.Active }),
        createMockProject({ id: '3', status: ProjectStatus.Planning }),
        createMockProject({ id: '4', status: ProjectStatus.Completed })
      ];
      mockFindAll.mockResolvedValue(projects);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getAllByText('Ativos').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Planejamento').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Concluídos').length).toBeGreaterThan(0);
      });
    });
  });

  describe('Filtering', () => {
    it('should filter projects by status', async () => {
      const projects = [
        createMockProject({ id: '1', name: 'Active Project', status: ProjectStatus.Active }),
        createMockProject({ id: '2', name: 'Completed Project', status: ProjectStatus.Completed })
      ];
      mockFindAll.mockResolvedValue(projects);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Active Project')).toBeInTheDocument();
        expect(screen.getByText('Completed Project')).toBeInTheDocument();
      });

      // Filter by completed status
      const statusSelect = screen.getAllByRole('combobox')[0];
      fireEvent.change(statusSelect, { target: { value: 'completed' } });

      await waitFor(() => {
        expect(screen.queryByText('Active Project')).not.toBeInTheDocument();
        expect(screen.getByText('Completed Project')).toBeInTheDocument();
      });
    });

    it('should filter projects by category', async () => {
      const projects = [
        createMockProject({ id: '1', name: 'Social Project', category: 'Ação Social' }),
        createMockProject({ id: '2', name: 'Education Project', category: 'Educação' })
      ];
      mockFindAll.mockResolvedValue(projects);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Social Project')).toBeInTheDocument();
        expect(screen.getByText('Education Project')).toBeInTheDocument();
      });

      // Filter by education category
      const categorySelect = screen.getAllByRole('combobox')[1];
      fireEvent.change(categorySelect, { target: { value: 'Educação' } });

      await waitFor(() => {
        expect(screen.queryByText('Social Project')).not.toBeInTheDocument();
        expect(screen.getByText('Education Project')).toBeInTheDocument();
      });
    });

    it('should filter projects by search term', async () => {
      const projects = [
        createMockProject({ id: '1', name: 'Food Distribution', description: 'Distribute food' }),
        createMockProject({ id: '2', name: 'Youth Program', description: 'Youth activities' })
      ];
      mockFindAll.mockResolvedValue(projects);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Food Distribution')).toBeInTheDocument();
        expect(screen.getByText('Youth Program')).toBeInTheDocument();
      });

      // Search for "food"
      const searchInput = screen.getByPlaceholderText('Buscar projetos...');
      fireEvent.change(searchInput, { target: { value: 'food' } });

      await waitFor(() => {
        expect(screen.getByText('Food Distribution')).toBeInTheDocument();
        expect(screen.queryByText('Youth Program')).not.toBeInTheDocument();
      });
    });
  });

  describe('Create Project', () => {
    it('should show create button only when user has create permission', async () => {
      mockHasPermission.mockImplementation((module, action) => {
        if (action === 'create') return true;
        return true;
      });
      mockFindAll.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Novo Projeto')).toBeInTheDocument();
      });
    });

    it('should hide create button when user lacks create permission', async () => {
      mockHasPermission.mockImplementation((module, action) => {
        if (action === 'create') return false;
        return true;
      });
      mockFindAll.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.queryByText('Novo Projeto')).not.toBeInTheDocument();
      });
    });

    it('should open create modal when clicking new project button', async () => {
      mockFindAll.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Novo Projeto')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Novo Projeto'));

      await waitFor(() => {
        expect(screen.getByText('Nome do Projeto *')).toBeInTheDocument();
        expect(screen.getByText('Descrição *')).toBeInTheDocument();
      });
    });

    it('should validate required fields when creating project', async () => {
      mockFindAll.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Novo Projeto'));
      });

      await waitFor(() => {
        expect(screen.getByText('Criar Projeto')).toBeInTheDocument();
      });

      // Try to submit without filling required fields
      fireEvent.click(screen.getByText('Criar Projeto'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Por favor, insira o nome do projeto.');
      });
    });

    it('should create project successfully with valid data', async () => {
      const newProject = createMockProject({ id: 'new-project' });
      mockFindAll.mockResolvedValue([]);
      mockCreate.mockResolvedValue(newProject);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Novo Projeto'));
      });

      await waitFor(() => {
        const nameInput = screen.getByPlaceholderText('Ex: Cestas Básicas');
        fireEvent.change(nameInput, { target: { value: 'New Test Project' } });

        const descInput = screen.getByPlaceholderText('Descrição detalhada do projeto...');
        fireEvent.change(descInput, { target: { value: 'Test description' } });

        const endDateInput = document.querySelectorAll('input[type="date"]')[1];
        fireEvent.change(endDateInput, { target: { value: '2025-12-31' } });
      });

      fireEvent.click(screen.getByText('Criar Projeto'));

      await waitFor(() => {
        expect(mockCreate).toHaveBeenCalled();
        expect(mockAlert).toHaveBeenCalledWith('Projeto criado com sucesso!');
      });
    });
  });

  describe('Edit Project', () => {
    it('should show edit button only when user has update permission', async () => {
      mockHasPermission.mockImplementation((module, action) => {
        if (action === 'update') return true;
        return true;
      });
      mockFindAll.mockResolvedValue([createMockProject()]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Editar')).toBeInTheDocument();
      });
    });

    it('should hide edit button when user lacks update permission', async () => {
      mockHasPermission.mockImplementation((module, action) => {
        if (action === 'update') return false;
        return true;
      });
      mockFindAll.mockResolvedValue([createMockProject()]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.queryByText('Editar')).not.toBeInTheDocument();
      });
    });

    it('should open edit modal with project data', async () => {
      const project = createMockProject({ name: 'Existing Project', description: 'Existing Description' });
      mockFindAll.mockResolvedValue([project]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Existing Project')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Editar'));

      await waitFor(() => {
        expect(screen.getByDisplayValue('Existing Project')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Existing Description')).toBeInTheDocument();
      });
    });

    it('should update project successfully', async () => {
      const project = createMockProject();
      const updatedProject = { ...project, name: 'Updated Project' };
      mockFindAll.mockResolvedValue([project]);
      mockUpdate.mockResolvedValue(updatedProject);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Editar'));
      });

      await waitFor(() => {
        const nameInput = screen.getByDisplayValue('Test Project');
        fireEvent.change(nameInput, { target: { value: 'Updated Project' } });
      });

      fireEvent.click(screen.getByText('Atualizar Projeto'));

      await waitFor(() => {
        expect(mockUpdate).toHaveBeenCalled();
        expect(mockAlert).toHaveBeenCalledWith('Projeto atualizado com sucesso!');
      });
    });
  });

  describe('Delete Project', () => {
    it('should show delete button only when user has delete permission', async () => {
      mockHasPermission.mockImplementation((module, action) => {
        if (action === 'delete') return true;
        return true;
      });
      mockFindAll.mockResolvedValue([createMockProject()]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Excluir')).toBeInTheDocument();
      });
    });

    it('should hide delete button when user lacks delete permission', async () => {
      mockHasPermission.mockImplementation((module, action) => {
        if (action === 'delete') return false;
        return true;
      });
      mockFindAll.mockResolvedValue([createMockProject()]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.queryByText('Excluir')).not.toBeInTheDocument();
      });
    });

    it('should show confirmation dialog before deleting', async () => {
      mockFindAll.mockResolvedValue([createMockProject()]);
      mockConfirm.mockReturnValue(false);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Excluir'));
      });

      expect(mockConfirm).toHaveBeenCalledWith('Tem certeza que deseja excluir este projeto?');
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('should delete project when confirmed', async () => {
      mockFindAll.mockResolvedValue([createMockProject()]);
      mockConfirm.mockReturnValue(true);
      mockDelete.mockResolvedValue(undefined);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Excluir'));
      });

      await waitFor(() => {
        expect(mockDelete).toHaveBeenCalledWith('project-1');
        expect(mockAlert).toHaveBeenCalledWith('Projeto excluído com sucesso!');
      });
    });
  });

  describe('Status Change', () => {
    it('should update project status via dropdown', async () => {
      const project = createMockProject({ status: ProjectStatus.Active });
      mockFindAll.mockResolvedValue([project]);
      mockUpdateStatus.mockResolvedValue(undefined);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(screen.getByText('Test Project')).toBeInTheDocument();
      });

      // Find status dropdown in table row
      const statusDropdowns = screen.getAllByRole('combobox');
      const projectStatusDropdown = statusDropdowns[2]; // Third dropdown is in table row

      fireEvent.change(projectStatusDropdown, { target: { value: 'completed' } });

      await waitFor(() => {
        expect(mockConfirm).toHaveBeenCalled();
        expect(mockUpdateStatus).toHaveBeenCalledWith('project-1', 'completed');
        expect(mockAlert).toHaveBeenCalledWith('Status atualizado com sucesso!');
      });
    });
  });

  describe('Registrations Management', () => {
    it('should open registrations modal when clicking inscricoes button', async () => {
      const project = createMockProject();
      const registrations = [
        createMockRegistration({ status: RegistrationStatus.Pending }),
        createMockRegistration({ id: 'reg-2', status: RegistrationStatus.Approved })
      ];
      mockFindAll.mockResolvedValue([project]);
      mockFindRegistrations.mockResolvedValue(registrations);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Inscrições'));
      });

      await waitFor(() => {
        expect(screen.getByText(/Inscrições do Projeto:/)).toBeInTheDocument();
        expect(screen.getByText('Pendentes')).toBeInTheDocument();
        expect(screen.getByText('Aprovados')).toBeInTheDocument();
      });
    });

    it('should display registration statistics', async () => {
      const project = createMockProject();
      const registrations = [
        createMockRegistration({ id: '1', status: RegistrationStatus.Pending }),
        createMockRegistration({ id: '2', status: RegistrationStatus.Pending }),
        createMockRegistration({ id: '3', status: RegistrationStatus.Approved }),
        createMockRegistration({ id: '4', status: RegistrationStatus.Rejected })
      ];
      mockFindAll.mockResolvedValue([project]);
      mockFindRegistrations.mockResolvedValue(registrations);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Inscrições'));
      });

      await waitFor(() => {
        // Check statistics are displayed
        const pendingCount = screen.getAllByText('2');
        expect(pendingCount.length).toBeGreaterThan(0);
      });
    });

    it('should approve registration when clicking approve button', async () => {
      const project = createMockProject();
      const registration = createMockRegistration({ status: RegistrationStatus.Pending });
      mockFindAll.mockResolvedValue([project]);
      mockFindRegistrations.mockResolvedValue([registration]);
      mockUpdateRegistrationStatus.mockResolvedValue(undefined);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Inscrições'));
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('Aprovar'));
      });

      await waitFor(() => {
        expect(mockUpdateRegistrationStatus).toHaveBeenCalledWith(
          'reg-1',
          RegistrationStatus.Approved,
          'admin@test.com'
        );
      });
    });

    it('should reject registration when clicking reject button', async () => {
      const project = createMockProject();
      const registration = createMockRegistration({ status: RegistrationStatus.Pending });
      mockFindAll.mockResolvedValue([project]);
      mockFindRegistrations.mockResolvedValue([registration]);
      mockUpdateRegistrationStatus.mockResolvedValue(undefined);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Inscrições'));
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('Rejeitar'));
      });

      await waitFor(() => {
        expect(mockConfirm).toHaveBeenCalledWith('Tem certeza que deseja rejeitar esta inscrição?');
        expect(mockUpdateRegistrationStatus).toHaveBeenCalledWith(
          'reg-1',
          RegistrationStatus.Rejected
        );
      });
    });

    it('should show empty message when no registrations exist', async () => {
      const project = createMockProject();
      mockFindAll.mockResolvedValue([project]);
      mockFindRegistrations.mockResolvedValue([]);

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Inscrições'));
      });

      await waitFor(() => {
        expect(screen.getByText('Nenhuma inscrição encontrada para este projeto.')).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle error when loading projects fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockFindAll.mockRejectedValue(new Error('Network error'));

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith('Error loading projects:', expect.any(Error));
      });

      consoleSpy.mockRestore();
    });

    it('should handle error when creating project fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockFindAll.mockResolvedValue([]);
      mockCreate.mockRejectedValue(new Error('Create failed'));

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Novo Projeto'));
      });

      await waitFor(() => {
        const nameInput = screen.getByPlaceholderText('Ex: Cestas Básicas');
        fireEvent.change(nameInput, { target: { value: 'New Project' } });

        const descInput = screen.getByPlaceholderText('Descrição detalhada do projeto...');
        fireEvent.change(descInput, { target: { value: 'Description' } });

        const endDateInput = document.querySelectorAll('input[type="date"]')[1];
        fireEvent.change(endDateInput, { target: { value: '2025-12-31' } });
      });

      fireEvent.click(screen.getByText('Criar Projeto'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro ao criar projeto.');
      });

      consoleSpy.mockRestore();
    });

    it('should handle error when deleting project fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockFindAll.mockResolvedValue([createMockProject()]);
      mockDelete.mockRejectedValue(new Error('Delete failed'));

      render(<AdminProjectsManagementPage />);

      await waitFor(() => {
        fireEvent.click(screen.getByText('Excluir'));
      });

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Delete failed');
      });

      consoleSpy.mockRestore();
    });
  });
});
