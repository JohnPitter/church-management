// Unit Tests - AssistenciaManagementPage (Coordenação de Assistência)
// Abas: Novos Atendimentos (transferência de ficha), Pedidos de Ajuda, Relatórios, Estatísticas.
// Agendamentos e Profissionais foram para a Secretaria (SecretariaAssistenciaPage.test.tsx).

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import AssistenciaManagementPage from '../AssistenciaManagementPage';
import {
  TipoAssistencia,
  StatusAgendamento,
  StatusProfissional
} from '@modules/assistance/assistencia/domain/entities/Assistencia';
import {
  HelpRequestStatus,
  HelpRequestPriority
} from '@modules/assistance/professional/domain/entities/ProfessionalHelpRequest';

// ============================================================================
// Mock Setup
// ============================================================================

const mockCurrentUser = {
  id: 'coord-1',
  email: 'coordenadora@church.com',
  displayName: 'Coordenadora',
  role: 'professional',
  status: 'approved'
};

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ currentUser: mockCurrentUser, user: mockCurrentUser, loading: false })
}));

const mockProfissionais: any[] = [
  { id: 'prof-1', nome: 'Dr. Maria Santos', status: StatusProfissional.Ativo },
  { id: 'prof-2', nome: 'Dra. Ana Costa', status: StatusProfissional.Ativo }
];

const mockHelpRequests: any[] = [
  {
    id: 'help-1',
    titulo: 'Caso complexo de transtorno de ansiedade',
    descricao: 'Preciso de ajuda com um paciente',
    solicitanteId: 'prof-1',
    solicitanteNome: 'Dr. Maria Santos',
    solicitanteEspecialidade: TipoAssistencia.Psicologica,
    pacienteNome: 'João Silva',
    status: HelpRequestStatus.Pendente,
    prioridade: HelpRequestPriority.Alta,
    createdAt: new Date('2024-02-03'),
    updatedAt: new Date('2024-02-03')
  },
  {
    id: 'help-2',
    titulo: 'Orientação sobre processo judicial',
    descricao: 'Caso de guarda',
    solicitanteId: 'prof-2',
    solicitanteNome: 'Dra. Ana Costa',
    solicitanteEspecialidade: TipoAssistencia.Social,
    destinatarioNome: 'Dr. Carlos Lima',
    status: HelpRequestStatus.EmAnalise,
    prioridade: HelpRequestPriority.Normal,
    createdAt: new Date('2024-02-01'),
    updatedAt: new Date('2024-02-02')
  }
];

const mockFichas: any[] = [
  {
    id: 'ficha-1',
    pacienteId: 'pac-1',
    pacienteNome: 'João Silva',
    profissionalId: 'prof-1',
    profissionalNome: 'Dr. Maria Santos',
    tipoAssistencia: 'psicologica',
    dataInicio: new Date('2024-02-10'),
    status: 'em_tratamento',
    objetivo: 'Acompanhamento'
  },
  {
    id: 'ficha-2',
    pacienteId: 'pac-2',
    pacienteNome: 'Maria Oliveira',
    profissionalId: 'prof-2',
    profissionalNome: 'Dra. Ana Costa',
    tipoAssistencia: 'social',
    dataInicio: new Date('2024-01-05'),
    status: 'alta',
    objetivo: 'Social'
  }
];

const mockGetAllAgendamentos = jest.fn();
const mockGetAgendamentoStatistics = jest.fn();
const mockGetAllProfissionais = jest.fn();
const mockGetProfissionalStatistics = jest.fn();
const mockGetReceivedRequests = jest.fn();
const mockGetSentRequests = jest.fn();
const mockGetAllFichas = jest.fn();

jest.mock('@modules/assistance/assistencia/application/services/AssistenciaService', () => {
  function AgendamentoAssistenciaServiceMock(this: any) {
    this.getAllAgendamentos = (...args: any[]) => mockGetAllAgendamentos(...args);
    this.getStatistics = (...args: any[]) => mockGetAgendamentoStatistics(...args);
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

jest.mock('@modules/assistance/professional/application/services/ProfessionalHelpRequestService', () => {
  function ProfessionalHelpRequestServiceMock(this: any) {
    this.getReceivedRequests = (...args: any[]) => mockGetReceivedRequests(...args);
    this.getSentRequests = (...args: any[]) => mockGetSentRequests(...args);
  }
  return { ProfessionalHelpRequestService: ProfessionalHelpRequestServiceMock };
});

jest.mock('@modules/assistance/fichas/application/services/FichaAcompanhamentoService', () => {
  function FichaAcompanhamentoServiceMock(this: any) {
    this.getAllFichas = (...args: any[]) => mockGetAllFichas(...args);
  }
  return { FichaAcompanhamentoService: FichaAcompanhamentoServiceMock };
});

jest.mock('../../components/NovoAtendimentoModal', () => ({
  __esModule: true,
  default: ({ isOpen, ficha, createdBy, onClose, onCreated }: any) => {
    if (!isOpen || !ficha) return null;
    return (
      <div data-testid="novo-atendimento-modal">
        <span>Transferindo: {ficha.pacienteNome} de {ficha.profissionalNome}</span>
        <span>Criado por: {createdBy}</span>
        <button
          onClick={() => {
            onCreated({
              ...ficha,
              id: 'ficha-nova',
              profissionalId: 'prof-2',
              profissionalNome: 'Profissional Destino',
              status: 'em_tratamento',
              dataInicio: new Date('2024-03-01'),
              fichaOrigemId: ficha.id
            });
            onClose();
          }}
        >
          Gerar atendimento
        </button>
        <button onClick={onClose}>Cancelar</button>
      </div>
    );
  }
}));

jest.mock('../../components/AssistanceReports', () => ({
  __esModule: true,
  default: () => <div data-testid="assistance-reports">Assistance Reports Component</div>
}));

const renderComponent = () => render(<AssistenciaManagementPage />);

const openTab = (name: RegExp) => fireEvent.click(screen.getByRole('tab', { name }));

// ============================================================================
// Tests
// ============================================================================

describe('AssistenciaManagementPage (Coordenação)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAllAgendamentos.mockResolvedValue([]);
    mockGetAgendamentoStatistics.mockResolvedValue({
      totalAgendamentos: 3,
      agendamentosHoje: 1,
      agendamentosSemana: 2,
      porTipo: {
        [TipoAssistencia.Psicologica]: 2,
        [TipoAssistencia.Social]: 1
      },
      porStatus: {
        [StatusAgendamento.Agendado]: 2,
        [StatusAgendamento.Confirmado]: 1,
        [StatusAgendamento.Cancelado]: 0
      }
    });
    mockGetAllProfissionais.mockResolvedValue(mockProfissionais);
    mockGetProfissionalStatistics.mockResolvedValue({ totalProfissionais: 2, totalAtivos: 2 });
    mockGetReceivedRequests.mockResolvedValue([mockHelpRequests[0]]);
    mockGetSentRequests.mockResolvedValue([mockHelpRequests[1]]);
    mockGetAllFichas.mockResolvedValue(mockFichas);
  });

  describe('Rendering', () => {
    it('renders the page header and the fichas shortcut', async () => {
      renderComponent();

      expect(await screen.findByText('Gerenciamento de Assistências')).toBeInTheDocument();
      expect(screen.getByText('Ver Fichas')).toBeInTheDocument();
    });

    it('shows Novos Atendimentos, Pedidos de Ajuda, Relatórios and Estatísticas tabs only', async () => {
      renderComponent();

      const tabs = await screen.findAllByRole('tab');
      expect(tabs.map(tab => tab.textContent)).toEqual([
        'Novos Atendimentos',
        'Pedidos de Ajuda',
        'Relatórios',
        'Estatísticas'
      ]);
      expect(screen.queryByRole('tab', { name: /Agendamentos/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: /Profissionais/ })).not.toBeInTheDocument();
    });

    it('no longer offers scheduling or professional registration (moved to Secretaria)', async () => {
      renderComponent();

      await screen.findByText('João Silva');
      expect(screen.queryByText('Novo Agendamento')).not.toBeInTheDocument();
      expect(screen.queryByText('Novo Profissional')).not.toBeInTheDocument();
      expect(mockGetAllAgendamentos).not.toHaveBeenCalled();
    });

    it('renders the quick statistics', async () => {
      renderComponent();

      expect(await screen.findByText('Total Agendamentos')).toBeInTheDocument();
      await waitFor(() => {
        expect(mockGetAgendamentoStatistics).toHaveBeenCalled();
        expect(mockGetProfissionalStatistics).toHaveBeenCalled();
      });
    });
  });

  describe('Novos Atendimentos (transferência)', () => {
    it('lists all fichas by default', async () => {
      renderComponent();

      expect(await screen.findByText('João Silva')).toBeInTheDocument();
      expect(screen.getByText('Maria Oliveira')).toBeInTheDocument();
      expect(screen.getByText('2 de 2 fichas')).toBeInTheDocument();
      expect(mockGetAllFichas).toHaveBeenCalledTimes(1);
    });

    it('filters fichas by patient name', async () => {
      renderComponent();
      await screen.findByText('João Silva');

      fireEvent.change(screen.getByPlaceholderText('Buscar por paciente ou profissional...'), {
        target: { value: 'maria oli' }
      });

      expect(screen.queryByText('João Silva')).not.toBeInTheDocument();
      expect(screen.getByText('Maria Oliveira')).toBeInTheDocument();
    });

    it('filters fichas by professional name', async () => {
      renderComponent();
      await screen.findByText('João Silva');

      fireEvent.change(screen.getByPlaceholderText('Buscar por paciente ou profissional...'), {
        target: { value: 'Santos' }
      });

      expect(screen.getByText('João Silva')).toBeInTheDocument();
      expect(screen.queryByText('Maria Oliveira')).not.toBeInTheDocument();
    });

    it('opens NovoAtendimentoModal for the chosen ficha and adds the new ficha', async () => {
      renderComponent();
      const row = (await screen.findByText('João Silva')).closest('tr') as HTMLElement;

      fireEvent.click(within(row).getByText('Novo atendimento'));

      const modal = await screen.findByTestId('novo-atendimento-modal');
      expect(within(modal).getByText('Transferindo: João Silva de Dr. Maria Santos')).toBeInTheDocument();
      expect(within(modal).getByText('Criado por: coord-1')).toBeInTheDocument();

      fireEvent.click(within(modal).getByText('Gerar atendimento'));

      await waitFor(() => {
        expect(screen.queryByTestId('novo-atendimento-modal')).not.toBeInTheDocument();
      });
      expect(screen.getByText('Profissional Destino')).toBeInTheDocument();
      expect(screen.getByText('Gerada a partir de outra ficha')).toBeInTheDocument();
      expect(screen.getByText('3 de 3 fichas')).toBeInTheDocument();
    });

    it('logs when loading fichas fails', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      mockGetAllFichas.mockRejectedValueOnce(new Error('denied'));

      renderComponent();

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith('Error loading fichas:', expect.any(Error));
      });
      expect(await screen.findByText('Nenhuma ficha encontrada')).toBeInTheDocument();
      consoleError.mockRestore();
    });
  });

  describe('Pedidos de Ajuda', () => {
    it('loads help requests of all professionals on mount', async () => {
      renderComponent();

      await waitFor(() => {
        expect(mockGetReceivedRequests).toHaveBeenCalledWith('prof-1');
        expect(mockGetSentRequests).toHaveBeenCalledWith('prof-2');
      });
    });

    it('lists and filters help requests', async () => {
      renderComponent();
      await screen.findByText('João Silva');

      openTab(/Pedidos de Ajuda/);

      expect(await screen.findByText('Caso complexo de transtorno de ansiedade')).toBeInTheDocument();
      expect(screen.getByText('Orientação sobre processo judicial')).toBeInTheDocument();

      fireEvent.change(screen.getByPlaceholderText('Buscar por título, solicitante, destinatário...'), {
        target: { value: 'judicial' }
      });

      expect(screen.queryByText('Caso complexo de transtorno de ansiedade')).not.toBeInTheDocument();
      expect(screen.getByText('Orientação sobre processo judicial')).toBeInTheDocument();
    });
  });

  describe('Relatórios e Estatísticas', () => {
    it('renders the reports component', async () => {
      renderComponent();
      await screen.findByText('João Silva');

      openTab(/Relatórios/);

      expect(screen.getByTestId('assistance-reports')).toBeInTheDocument();
    });

    it('renders the statistics distribution', async () => {
      renderComponent();
      await screen.findByText('João Silva');

      openTab(/Estatísticas/);

      expect(await screen.findByText('Distribuição por Tipo de Assistência')).toBeInTheDocument();
      expect(screen.getByText('Distribuição por Status')).toBeInTheDocument();
    });
  });
});
