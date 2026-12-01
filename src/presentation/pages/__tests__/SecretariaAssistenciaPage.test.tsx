// Unit Tests - SecretariaAssistenciaPage
// Secretaria de Assistência: Agendamentos + Profissionais (extraídos do antigo Gerenciamento de Assistências)

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SecretariaAssistenciaPage from '../SecretariaAssistenciaPage';
import {
  TipoAssistencia,
  StatusAgendamento,
  StatusProfissional
} from '@modules/assistance/assistencia/domain/entities/Assistencia';

const mockConfirmDialogConfirm = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

// ============================================================================
// Mock Setup
// ============================================================================

const mockCurrentUser = {
  id: 'user-1',
  email: 'admin@church.com',
  displayName: 'Admin User',
  role: 'secretary',
  status: 'approved'
};

jest.mock('../../components/ConfirmDialog', () => ({
  useConfirmDialog: () => ({
    confirm: mockConfirmDialogConfirm,
    prompt: () => Promise.resolve('')
  }),
  ConfirmDialogProvider: ({ children }: any) => children
}));

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ currentUser: mockCurrentUser, user: mockCurrentUser, loading: false })
}));

jest.mock('@modules/shared-kernel/logging/infrastructure/services/LoggingService', () => ({
  loggingService: {
    logDatabase: () => Promise.resolve(undefined)
  }
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    success: (...args: any[]) => mockToastSuccess(...args),
    error: (...args: any[]) => mockToastError(...args)
  }
}));

const mockAgendamentos: any[] = [
  {
    id: 'agend-1',
    pacienteId: 'pac-1',
    pacienteNome: 'João Silva',
    pacienteTelefone: '11999999999',
    profissionalId: 'prof-1',
    profissionalNome: 'Dr. Maria Santos',
    tipoAssistencia: TipoAssistencia.Psicologica,
    dataHoraAgendamento: new Date('2024-02-10T10:00:00'),
    status: StatusAgendamento.Agendado,
    observacoes: 'Primeira consulta',
    createdAt: new Date('2024-02-01'),
    updatedAt: new Date('2024-02-01')
  },
  {
    id: 'agend-2',
    pacienteId: 'pac-2',
    pacienteNome: 'Maria Oliveira',
    pacienteTelefone: '11988888888',
    profissionalId: 'prof-2',
    profissionalNome: 'Dra. Ana Costa',
    tipoAssistencia: TipoAssistencia.Social,
    dataHoraAgendamento: new Date('2024-02-05T14:00:00'),
    status: StatusAgendamento.Confirmado,
    observacoes: 'Acompanhamento social',
    createdAt: new Date('2024-01-28'),
    updatedAt: new Date('2024-02-02')
  },
  {
    id: 'agend-3',
    pacienteId: 'pac-3',
    pacienteNome: 'Pedro Santos',
    pacienteTelefone: '11977777777',
    profissionalId: 'prof-3',
    profissionalNome: 'Dr. Carlos Lima',
    tipoAssistencia: TipoAssistencia.Juridica,
    dataHoraAgendamento: new Date('2024-02-03T09:00:00'),
    status: StatusAgendamento.Concluido,
    observacoes: 'Consulta jurídica',
    createdAt: new Date('2024-01-25'),
    updatedAt: new Date('2024-02-03')
  }
];

const mockProfissionais: any[] = [
  {
    id: 'prof-1',
    nome: 'Dr. Maria Santos',
    registroProfissional: 'CRP 123456',
    especialidade: TipoAssistencia.Psicologica,
    telefone: '11999999999',
    email: 'maria.santos@example.com',
    status: StatusProfissional.Ativo,
    valorConsulta: 150.00,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },
  {
    id: 'prof-2',
    nome: 'Dra. Ana Costa',
    registroProfissional: 'CRESS 654321',
    especialidade: TipoAssistencia.Social,
    telefone: '11988888888',
    email: 'ana.costa@example.com',
    status: StatusProfissional.Ativo,
    valorConsulta: 100.00,
    createdAt: new Date('2024-01-05'),
    updatedAt: new Date('2024-01-05')
  },
  {
    id: 'prof-3',
    nome: 'Dr. Carlos Lima',
    registroProfissional: 'OAB 987654',
    especialidade: TipoAssistencia.Juridica,
    telefone: '11977777777',
    email: 'carlos.lima@example.com',
    status: StatusProfissional.Inativo,
    valorConsulta: 200.00,
    createdAt: new Date('2024-01-10'),
    updatedAt: new Date('2024-02-01')
  }
];

const mockAgendamentoStats = {
  totalAgendamentos: 3,
  agendamentosHoje: 1,
  agendamentosSemana: 2,
  porTipo: {},
  porStatus: {}
};

const mockGetAllAgendamentos = jest.fn();
const mockGetAgendamentoStatistics = jest.fn();
const mockUpdateAgendamento = jest.fn();
const mockConfirmarAgendamento = jest.fn();
const mockDeleteAgendamento = jest.fn();
const mockGetAllProfissionais = jest.fn();
const mockGetProfissionalStatistics = jest.fn();

jest.mock('@modules/assistance/assistencia/application/services/AssistenciaService', () => {
  function AgendamentoAssistenciaServiceMock(this: any) {
    this.getAllAgendamentos = (...args: any[]) => mockGetAllAgendamentos(...args);
    this.getStatistics = (...args: any[]) => mockGetAgendamentoStatistics(...args);
    this.updateAgendamento = (...args: any[]) => mockUpdateAgendamento(...args);
    this.confirmarAgendamento = (...args: any[]) => mockConfirmarAgendamento(...args);
    this.deleteAgendamento = (...args: any[]) => mockDeleteAgendamento(...args);
  }

  function ProfissionalAssistenciaServiceMock(this: any) {
    this.getAllProfissionais = (...args: any[]) => mockGetAllProfissionais(...args);
    this.getStatistics = (...args: any[]) => mockGetProfissionalStatistics(...args);
  }

  return {
    AgendamentoAssistenciaService: AgendamentoAssistenciaServiceMock,
    ProfissionalAssistenciaService: ProfissionalAssistenciaServiceMock
  };
});

jest.mock('../../components/AgendamentoAssistenciaModalEnhanced', () => ({
  __esModule: true,
  default: ({ isOpen, onClose, onSave, agendamento, mode }: any) => {
    if (!isOpen) return null;
    return (
      <div data-testid="agendamento-modal">
        <h2>Agendamento Modal - {mode}</h2>
        {agendamento && <div>Editing: {agendamento.pacienteNome}</div>}
        <button onClick={onClose}>Close</button>
        <button
          onClick={() =>
            onSave({
              id: agendamento?.id || 'new-agend',
              pacienteId: 'pac-new',
              pacienteNome: 'Novo Paciente',
              pacienteTelefone: '11999999999',
              profissionalId: 'prof-1',
              profissionalNome: 'Dr. Maria Santos',
              tipoAssistencia: 'psicologica',
              dataHoraAgendamento: new Date(),
              status: 'agendado',
              observacoes: 'Test',
              createdAt: new Date(),
              updatedAt: new Date()
            })
          }
        >
          Save
        </button>
      </div>
    );
  }
}));

jest.mock('../../components/ProfissionalAssistenciaModal', () => ({
  __esModule: true,
  default: ({ isOpen, onClose, onSave, profissional, mode }: any) => {
    if (!isOpen) return null;
    return (
      <div data-testid="profissional-modal">
        <h2>Profissional Modal - {mode}</h2>
        {profissional && <div>Editing: {profissional.nome}</div>}
        <button onClick={onClose}>Close</button>
        <button
          onClick={() =>
            onSave({
              id: profissional?.id || 'new-prof',
              nome: 'Novo Profissional Salvo',
              registroProfissional: 'REG 12345',
              especialidade: 'psicologica',
              telefone: '11999999999',
              email: 'novo@example.com',
              status: 'ativo',
              createdAt: new Date(),
              updatedAt: new Date()
            })
          }
        >
          Save
        </button>
      </div>
    );
  }
}));

const renderComponent = () => render(<SecretariaAssistenciaPage />);

describe('SecretariaAssistenciaPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAllAgendamentos.mockResolvedValue(mockAgendamentos);
    mockGetAllProfissionais.mockResolvedValue(mockProfissionais);
    mockGetAgendamentoStatistics.mockResolvedValue(mockAgendamentoStats);
    mockGetProfissionalStatistics.mockResolvedValue({ totalProfissionais: 3, totalAtivos: 2 });
    mockUpdateAgendamento.mockResolvedValue(undefined);
    mockConfirmarAgendamento.mockResolvedValue(undefined);
    mockDeleteAgendamento.mockResolvedValue(undefined);
    mockConfirmDialogConfirm.mockResolvedValue(true);
  });

  describe('Rendering', () => {
    it('renders the Secretaria header', async () => {
      renderComponent();

      expect(await screen.findByText('Secretaria de Assistência')).toBeInTheDocument();
      expect(screen.getByText('Agendamentos e cadastro de profissionais da assistência')).toBeInTheDocument();
    });

    it('renders only the Agendamentos and Profissionais tabs', async () => {
      renderComponent();

      const tabs = await screen.findAllByRole('tab');
      expect(tabs.map(tab => tab.textContent)).toEqual(['Agendamentos', 'Profissionais']);
      expect(screen.queryByText('Pedidos de Ajuda')).not.toBeInTheDocument();
      expect(screen.queryByText('Relatórios')).not.toBeInTheDocument();
      expect(screen.queryByText('Estatísticas')).not.toBeInTheDocument();
      expect(screen.queryByText('Novos Atendimentos')).not.toBeInTheDocument();
    });

    it('renders the quick statistics', async () => {
      renderComponent();

      expect(await screen.findByText('Total Agendamentos')).toBeInTheDocument();
      expect(screen.getByText('Hoje')).toBeInTheDocument();
      expect(screen.getByText('Ativos')).toBeInTheDocument();
      await waitFor(() => {
        expect(mockGetAgendamentoStatistics).toHaveBeenCalled();
        expect(mockGetProfissionalStatistics).toHaveBeenCalled();
      });
    });

    it('does not offer clinical fichas (coordination only)', async () => {
      renderComponent();

      await screen.findByText('João Silva');
      expect(screen.queryByText('Ver Fichas')).not.toBeInTheDocument();
    });
  });

  describe('Data Loading', () => {
    it('loads agendamentos on mount', async () => {
      renderComponent();

      await waitFor(() => {
        expect(mockGetAllAgendamentos).toHaveBeenCalledTimes(1);
      });
    });

    it('loads profissionais when the Profissionais tab opens', async () => {
      renderComponent();
      await screen.findByText('João Silva');
      expect(mockGetAllProfissionais).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('tab', { name: /Profissionais/ }));

      await waitFor(() => {
        expect(mockGetAllProfissionais).toHaveBeenCalled();
      });
    });

    it('logs when loading agendamentos fails', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      mockGetAllAgendamentos.mockRejectedValueOnce(new Error('Load failed'));

      renderComponent();

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith('Error loading agendamentos:', expect.any(Error));
      });
      consoleError.mockRestore();
    });

    it('logs when loading profissionais fails', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      mockGetAllProfissionais.mockRejectedValueOnce(new Error('Load failed'));

      renderComponent();
      fireEvent.click(screen.getByRole('tab', { name: /Profissionais/ }));

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith('Error loading profissionais:', expect.any(Error));
      });
      consoleError.mockRestore();
    });

    it('logs when loading statistics fails', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      mockGetAgendamentoStatistics.mockRejectedValueOnce(new Error('Stats failed'));

      renderComponent();

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith('Error loading statistics:', expect.any(Error));
      });
      consoleError.mockRestore();
    });
  });

  // ===========================================
  // AGENDAMENTOS TAB TESTS
  // ===========================================
  describe('Agendamentos Tab', () => {
    it('should display all agendamentos by default', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });
      expect(screen.getByText('Maria Oliveira')).toBeInTheDocument();
      expect(screen.getByText('Pedro Santos')).toBeInTheDocument();
    });

    it('should display agendamento details correctly', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });
      expect(screen.getAllByText('11999999999').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Dr. Maria Santos').length).toBeGreaterThanOrEqual(1);
    });

    it('should show agendamento count', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getAllByText(/3 de 3 agendamentos/).length).toBeGreaterThan(0);
      });
    });

    it('should filter agendamentos by search term name', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Buscar por paciente, profissional ou telefone/);
      fireEvent.change(searchInput, { target: { value: 'João' } });

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
        expect(screen.queryByText('Maria Oliveira')).not.toBeInTheDocument();
        expect(screen.queryByText('Pedro Santos')).not.toBeInTheDocument();
      });
    });

    it('should filter agendamentos by search term phone', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Buscar por paciente, profissional ou telefone/);
      fireEvent.change(searchInput, { target: { value: '11988888888' } });

      await waitFor(() => {
        expect(screen.queryByText('João Silva')).not.toBeInTheDocument();
        expect(screen.getByText('Maria Oliveira')).toBeInTheDocument();
        expect(screen.queryByText('Pedro Santos')).not.toBeInTheDocument();
      });
    });

    it('should filter agendamentos by search term professional', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Buscar por paciente, profissional ou telefone/);
      fireEvent.change(searchInput, { target: { value: 'Carlos' } });

      await waitFor(() => {
        expect(screen.queryByText('João Silva')).not.toBeInTheDocument();
        expect(screen.queryByText('Maria Oliveira')).not.toBeInTheDocument();
        expect(screen.getByText('Pedro Santos')).toBeInTheDocument();
      });
    });

    it('should filter agendamentos by status', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const statusSelect = screen.getByDisplayValue('Todos os Status');
      fireEvent.change(statusSelect, { target: { value: StatusAgendamento.Confirmado } });

      await waitFor(() => {
        expect(screen.queryByText('João Silva')).not.toBeInTheDocument();
        expect(screen.getByText('Maria Oliveira')).toBeInTheDocument();
        expect(screen.queryByText('Pedro Santos')).not.toBeInTheDocument();
      });
    });

    it('should filter agendamentos by tipo', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const tipoSelect = screen.getByDisplayValue('Todos os Tipos');
      fireEvent.change(tipoSelect, { target: { value: TipoAssistencia.Juridica } });

      await waitFor(() => {
        expect(screen.queryByText('João Silva')).not.toBeInTheDocument();
        expect(screen.queryByText('Maria Oliveira')).not.toBeInTheDocument();
        expect(screen.getByText('Pedro Santos')).toBeInTheDocument();
      });
    });

    it('should update count when filters are applied', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getAllByText(/3 de 3 agendamentos/).length).toBeGreaterThan(0);
      });

      const searchInput = screen.getByPlaceholderText(/Buscar por paciente, profissional ou telefone/);
      fireEvent.change(searchInput, { target: { value: 'João' } });

      await waitFor(() => {
        expect(screen.getByText(/1 de 3 agendamentos/)).toBeInTheDocument();
      });
    });

    it('should show empty state when no agendamentos match filters', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Buscar por paciente, profissional ou telefone/);
      fireEvent.change(searchInput, { target: { value: 'NonExistentName' } });

      await waitFor(() => {
        expect(screen.getByText('Nenhum agendamento encontrado')).toBeInTheDocument();
        expect(screen.getByText('Tente ajustar os filtros de busca')).toBeInTheDocument();
      });
    });

    it('should show empty state when no agendamentos exist', async () => {
      mockGetAllAgendamentos.mockResolvedValueOnce([]);
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Nenhum agendamento encontrado')).toBeInTheDocument();
      });
    });
  });

  // ===========================================
  // AGENDAMENTO CRUD TESTS
  // ===========================================
  describe('Agendamento CRUD Operations', () => {
    it('should open create modal when clicking new agendamento button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Novo Agendamento')).toBeInTheDocument();
      });

      const createButton = screen.getByText('Novo Agendamento');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByTestId('agendamento-modal')).toBeInTheDocument();
        expect(screen.getByText('Agendamento Modal - create')).toBeInTheDocument();
      });
    });

    it('should open view modal when clicking ver button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const viewButtons = screen.getAllByText('Ver');
      fireEvent.click(viewButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId('agendamento-modal')).toBeInTheDocument();
        expect(screen.getByText('Agendamento Modal - view')).toBeInTheDocument();
        expect(screen.getByText('Editing: João Silva')).toBeInTheDocument();
      });
    });

    it('should open edit modal when clicking editar button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const editButtons = screen.getAllByText('Editar');
      fireEvent.click(editButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId('agendamento-modal')).toBeInTheDocument();
        expect(screen.getByText('Agendamento Modal - edit')).toBeInTheDocument();
        expect(screen.getByText('Editing: João Silva')).toBeInTheDocument();
      });
    });

    it('should close modal when clicking close button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Novo Agendamento')).toBeInTheDocument();
      });

      const createButton = screen.getByText('Novo Agendamento');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByTestId('agendamento-modal')).toBeInTheDocument();
      });

      const closeButton = screen.getByText('Close');
      fireEvent.click(closeButton);

      await waitFor(() => {
        expect(screen.queryByTestId('agendamento-modal')).not.toBeInTheDocument();
      });
    });

    it('should add new agendamento when creating', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Novo Agendamento')).toBeInTheDocument();
      });

      const createButton = screen.getByText('Novo Agendamento');
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByTestId('agendamento-modal')).toBeInTheDocument();
      });

      const saveButton = screen.getByText('Save');
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText('Novo Paciente')).toBeInTheDocument();
      });
    });

    it('should update agendamento when editing', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const editButtons = screen.getAllByText('Editar');
      fireEvent.click(editButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId('agendamento-modal')).toBeInTheDocument();
      });

      const saveButton = screen.getByText('Save');
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(mockGetAgendamentoStatistics).toHaveBeenCalled();
      });
    });

    it('should show confirm button for agendado status', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      expect(screen.getByText('Confirmar')).toBeInTheDocument();
    });

    it('should not show confirm button for non-agendado status', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('Maria Oliveira')).toBeInTheDocument();
      });

      const confirmButtons = screen.queryAllByText('Confirmar');
      expect(confirmButtons.length).toBe(1);
    });

    it('should confirm agendamento when clicking confirmar button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const confirmButton = screen.getByText('Confirmar');
      fireEvent.click(confirmButton);

      await waitFor(() => {
        expect(mockConfirmarAgendamento).toHaveBeenCalledWith('agend-1', 'admin@church.com');
      });
      expect(mockToastSuccess).toHaveBeenCalledWith(expect.stringContaining('Agendamento confirmado'));
    });

    it('should handle error when confirming agendamento fails', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      mockConfirmarAgendamento.mockRejectedValueOnce(new Error('Confirm failed'));

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const confirmButton = screen.getByText('Confirmar');
      fireEvent.click(confirmButton);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith(expect.stringContaining('Erro ao atualizar status'));
      });

      consoleError.mockRestore();
    });

    it('should delete agendamento when clicking excluir button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByText('Excluir');
      fireEvent.click(deleteButtons[0]);

      await waitFor(() => {
        expect(mockConfirmDialogConfirm).toHaveBeenCalled();
      });
      expect(mockDeleteAgendamento).toHaveBeenCalledWith('agend-1');
      expect(mockToastSuccess).toHaveBeenCalledWith(expect.stringContaining('excluido com sucesso'));
    });

    it('should not delete agendamento when confirmation is cancelled', async () => {
      mockConfirmDialogConfirm.mockResolvedValueOnce(false);
      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByText('Excluir');
      fireEvent.click(deleteButtons[0]);

      await waitFor(() => {
        expect(mockConfirmDialogConfirm).toHaveBeenCalled();
      });
      expect(mockDeleteAgendamento).not.toHaveBeenCalled();
    });

    it('should handle error when deleting agendamento fails', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      mockDeleteAgendamento.mockRejectedValueOnce(new Error('Delete failed'));

      renderComponent();

      await waitFor(() => {
        expect(screen.getByText('João Silva')).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByText('Excluir');
      fireEvent.click(deleteButtons[0]);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith(expect.stringContaining('Erro ao excluir'));
      });

      consoleError.mockRestore();
    });
  });

  // ===========================================
  // PROFISSIONAIS TAB TESTS
  // ===========================================
  describe('Profissionais Tab', () => {
    const clickProfissionaisTab = async () => {
      const tabs = screen.getAllByText('Profissionais');
      // Click the tab button (not the stats card label)
      const tabButton = tabs.find(el => el.closest('button'));
      fireEvent.click(tabButton!);
    };

    it('should switch to profissionais tab', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getAllByText('Profissionais').length).toBeGreaterThanOrEqual(1);
      });

      await clickProfissionaisTab();

      await waitFor(() => {
        expect(screen.getByText('Profissionais Cadastrados')).toBeInTheDocument();
      });
    });

    it('should display all profissionais in the tab', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getAllByText('Profissionais').length).toBeGreaterThanOrEqual(1);
      });

      await clickProfissionaisTab();

      await waitFor(() => {
        expect(screen.getByText('Dr. Maria Santos')).toBeInTheDocument();
      });
      expect(screen.getByText('Dra. Ana Costa')).toBeInTheDocument();
      expect(screen.getByText('Dr. Carlos Lima')).toBeInTheDocument();
    });

    it('should display profissional details correctly', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getAllByText('Profissionais').length).toBeGreaterThanOrEqual(1);
      });

      await clickProfissionaisTab();

      await waitFor(() => {
        expect(screen.getByText('CRP 123456')).toBeInTheDocument();
      });
      expect(screen.getByText('maria.santos@example.com')).toBeInTheDocument();
    });

    it('should show novo profissional button', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getAllByText('Profissionais').length).toBeGreaterThanOrEqual(1);
      });

      await clickProfissionaisTab();

      await waitFor(() => {
        expect(screen.getByText('Novo Profissional')).toBeInTheDocument();
      });
    });

    it('adds a newly registered profissional to the list', async () => {
      renderComponent();

      await clickProfissionaisTab();
      fireEvent.click(await screen.findByText('Novo Profissional'));
      fireEvent.click(await screen.findByText('Save'));

      expect(await screen.findByText('Novo Profissional Salvo')).toBeInTheDocument();
    });

    it('opens the profissional edit modal', async () => {
      renderComponent();

      await clickProfissionaisTab();
      await screen.findByText('CRP 123456');
      fireEvent.click(screen.getAllByText('Editar')[0]);

      expect(await screen.findByText('Profissional Modal - edit')).toBeInTheDocument();
    });
  });
});
