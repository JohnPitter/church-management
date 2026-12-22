import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { InstitutionalPrograms, InstitutionalProgram } from '../components/InstitutionalPrograms';
import { ProjectExecutionModal } from '../components/ProjectExecutionModal';
import { emptyExecution, executionCall, ExecutionValues, filledExecution, isExecutionComplete, isExecutionEmpty, ProjectExecutionFields } from '../components/ProjectExecutionFields';
import { currency } from '../components/project-finance/contracts';
import { useProjectExecutionTotals } from '../hooks/useProjectExecutionTotals';
import { useStoredPermissions } from '../hooks/useStoredPermissions';
import { ProjectEnrollmentsPanel } from '../components/project-enrollments/ProjectEnrollmentsPanel';
import { useProjectParticipationCounts } from '../hooks/useProjectParticipationCounts';
import { BulkLinks } from '../components/BulkLinks';
import { ActivityPublication } from '../components/ActivityPublication';
import { PartnerAccess } from '../components/FundedReports';
import { ProjectFinanceManager } from '../components/project-finance/ProjectFinanceManager';
import { PersonAvatar } from '../components/common/PersonAvatar';
import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { Plus } from 'lucide-react';
// Presentation Page - Admin Projects Management
// Administrative interface for managing projects and participants

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNotificationActions } from '../hooks/useNotificationActions';
import { usePermissions } from '../hooks/usePermissions';
import { SystemModule, PermissionAction } from '@/domain/entities/Permission';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FirebaseProjectRepository } from '@modules/content-management/projects/infrastructure/repositories/FirebaseProjectRepository';
import { Project as DomainProject, ProjectStatus, ProjectRegistration, RegistrationStatus, PROJECT_CATEGORIES } from '@modules/content-management/projects/domain/entities/Project';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import { NotificationService } from '@modules/shared-kernel/notifications/infrastructure/services/NotificationService';
import { useConfirmDialog } from '../components/ConfirmDialog';
import { usePagination } from '../hooks/usePagination';
import { Pagination } from '../components/common/Pagination';
import PageShell from '../components/common/PageShell';

// Presentation interface that maps to domain entities
interface PresentationProject {
  id: string;
  name: string;
  description: string;
  objectives: string[];
  startDate: Date;
  endDate: Date;
  responsible: string;
  status: 'planning' | 'active' | 'paused' | 'completed' | 'cancelled';
  category: string;
  programId?: string;
  budget?: number;
  maxParticipants?: number;
  requiresApproval: boolean;
  imageURL?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
}

// Helper functions to map between domain and presentation layers
const mapDomainToPresentation = (domainProject: DomainProject): PresentationProject => {
  return {
    id: domainProject.id,
    name: domainProject.name,
    description: domainProject.description,
    objectives: domainProject.objectives,
    startDate: domainProject.startDate,
    endDate: domainProject.endDate,
    responsible: domainProject.responsible,
    status: domainProject.status as PresentationProject['status'],
    category: domainProject.category,
    programId: domainProject.programId,
    budget: domainProject.budget,
    maxParticipants: domainProject.maxParticipants,
    requiresApproval: domainProject.requiresApproval,
    imageURL: domainProject.imageURL,
    createdAt: domainProject.createdAt,
    updatedAt: domainProject.updatedAt,
    createdBy: domainProject.createdBy
  };
};

const mapPresentationToDomain = (presentationProject: Partial<PresentationProject>): Partial<DomainProject> => {
  return {
    ...presentationProject,
    status: presentationProject.status as ProjectStatus
  };
};

export const AdminProjectsManagementPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { notifyNewProject } = useNotificationActions();
  const { hasPermission, loading: permissionsLoading } = usePermissions();
  const { confirm } = useConfirmDialog();

  // Permission checks
  const canView = hasPermission(SystemModule.Projects, PermissionAction.View);
  const canCreate = hasPermission(SystemModule.Projects, PermissionAction.Create);
  const canUpdate = hasPermission(SystemModule.Projects, PermissionAction.Update);
  const canDelete = hasPermission(SystemModule.Projects, PermissionAction.Delete);
  const _canManage = hasPermission(SystemModule.Projects, PermissionAction.Manage);
  const canViewExecution = hasPermission(SystemModule.OngFinance, PermissionAction.View);
  const canEditExecution = hasPermission(SystemModule.OngFinance, PermissionAction.Update);
  const canCreateFinance = hasPermission(SystemModule.OngFinance, PermissionAction.Create);
  // Programas e matrículas passam pelas Cloud Functions, que não aplicam os padrões do perfil
  const hasStoredPermission = useStoredPermissions();
  const canCreatePrograms = hasStoredPermission(SystemModule.Projects, PermissionAction.Create);
  const canUpdatePrograms = hasStoredPermission(SystemModule.Projects, PermissionAction.Update);
  const canDeletePrograms = hasStoredPermission(SystemModule.Projects, PermissionAction.Delete);
  const canViewEnrollments = hasStoredPermission(SystemModule.Projects, PermissionAction.View)
    && hasStoredPermission(SystemModule.Assistidos, PermissionAction.View);
  const canEditAssistidos = hasStoredPermission(SystemModule.Assistidos, PermissionAction.Update);

  const [projects, setProjects] = useState<PresentationProject[]>([]);
  const { counts: participationCounts, refresh: refreshParticipation } = useProjectParticipationCounts(projects.map(project => project.id), canViewEnrollments);
  const [programs, setPrograms] = useState<InstitutionalProgram[]>([]);
  const [showPrograms, setShowPrograms] = useState(false);
  const [showFinanceManager, setShowFinanceManager] = useState(false);
  const [executionProject, setExecutionProject] = useState<{ project: PresentationProject; draft?: ExecutionValues } | null>(null);
  const executionTotals = useProjectExecutionTotals(canViewExecution);

  useEffect(() => {
    if (!canView) return;
    return onSnapshot(collection(db, 'institutionalPrograms'), snapshot => {
      setPrograms(snapshot.docs.map(item => ({ id: item.id, name: String(item.data().name || '') })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
    }, () => toast.error('Erro ao carregar programas.'));
  }, [canView]);
  const [loading, setLoading] = useState(true);
  
  const projectRepository = useMemo(() => new FirebaseProjectRepository(), []);
  const notificationService = useMemo(() => new NotificationService(), []);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProject, setEditingProject] = useState<PresentationProject | null>(null);
  
  // Registration management state
  const [selectedProjectForRegistrations, setSelectedProjectForRegistrations] = useState<PresentationProject | null>(null);
  const [projectRegistrations, setProjectRegistrations] = useState<ProjectRegistration[]>([]);
  const [showRegistrationsModal, setShowRegistrationsModal] = useState(false);

  // Load projects from Firebase on component mount
  useEffect(() => {
    const loadProjects = async () => {
      try {
        setLoading(true);
        const domainProjects = await projectRepository.findAll();
        
        const presentationProjects: PresentationProject[] = domainProjects.map(mapDomainToPresentation);
        
        setProjects(presentationProjects);
      } catch (error) {
        console.error('Error loading projects:', error);
        // Keep empty array on error rather than falling back to mock data
        setProjects([]);
      } finally {
        setLoading(false);
      }
    };

    loadProjects();
  }, [projectRepository]);

  const statuses = ['all', 'planning', 'active', 'paused', 'completed', 'cancelled'];
  const categories = ['all', ...PROJECT_CATEGORIES];

  const filteredProjects = projects.filter(project => {
    const matchesStatus = selectedStatus === 'all' || project.status === selectedStatus;
    const matchesCategory = selectedCategory === 'all' || project.category === selectedCategory;
    const matchesSearch = project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         project.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesCategory && matchesSearch;
  });

  const {
    currentPage, pageSize, totalPages, totalItems, paginatedItems,
    setCurrentPage, setPageSize,
  } = usePagination(filteredProjects);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'planning': return 'bg-yellow-100 text-yellow-800';
      case 'active': return 'bg-green-100 text-green-800';
      case 'paused': return 'bg-orange-100 text-orange-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'planning': return 'Planejamento';
      case 'active': return 'Ativo';
      case 'paused': return 'Pausado';
      case 'completed': return 'Concluído';
      case 'cancelled': return 'Cancelado';
      default: return status;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Ação Social': return '🤝';
      case 'Infraestrutura': return '🏗️';
      case 'Evangelismo': return '📢';
      case 'Educação': return '📚';
      case 'Juventude': return '🎯';
      default: return '📋';
    }
  };

  const getProgressPercentage = (project: PresentationProject) => {
    const total = project.endDate.getTime() - project.startDate.getTime();
    const elapsed = Date.now() - project.startDate.getTime();
    const progress = Math.max(0, Math.min(100, (elapsed / total) * 100));
    return Math.round(progress);
  };

  const handleStatusChange = async (projectId: string, newStatus: string) => {
    const confirmed = await confirm({
      title: 'Confirmação',
      message: `Tem certeza que deseja alterar o status para "${getStatusText(newStatus)}"?`,
      variant: 'warning'
    });
    if (!confirmed) {
      return;
    }

    setLoading(true);
    try {
      // Update status via repository
      await projectRepository.updateStatus(projectId, newStatus as ProjectStatus);

      // Update local state
      setProjects(prevProjects =>
        prevProjects.map(project =>
          project.id === projectId
            ? { ...project, status: newStatus as PresentationProject['status'], updatedAt: new Date() }
            : project
        )
      );

      toast.success('Status atualizado com sucesso!');
    } catch (error) {
      console.error('Error updating project status:', error);
      toast.error('Erro ao atualizar status.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const confirmed = await confirm({
      title: 'Confirmação',
      message: 'Tem certeza que deseja excluir este projeto?',
      variant: 'danger'
    });
    if (!confirmed) {
      return;
    }

    setLoading(true);
    const project = projects.find(p => p.id === projectId);
    try {
      // Delete via repository
      await projectRepository.delete(projectId);

      // Update local state
      setProjects(prevProjects => prevProjects.filter(project => project.id !== projectId));

      await loggingService.logDatabase('info', 'Project deleted successfully',
        `Project: "${project?.name}", ID: ${projectId}`, currentUser);

      toast.success('Projeto excluído com sucesso!');
    } catch (error) {
      console.error('Error deleting project:', error);
      await loggingService.logDatabase('error', 'Failed to delete project',
        `Project: "${project?.name}", ID: ${projectId}, Error: ${error}`, currentUser);
      toast.error(error instanceof Error ? error.message : 'Erro ao excluir projeto.');
    } finally {
      setLoading(false);
    }
  };

  const handleEditProject = (project: PresentationProject) => {
    setEditingProject(project);
  };

  const handleCreateProject = () => {
    setShowCreateModal(true);
  };

  const handleUpdateProject = async (formData: Partial<PresentationProject>) => {
    if (!editingProject) return;

    setLoading(true);
    try {
      // Convert presentation data to domain entity for repository
      const domainData = mapPresentationToDomain({
        ...formData,
        id: editingProject.id
      });
      
      // Update project via repository
      const updatedProject = await projectRepository.update(editingProject.id, domainData);
      
      await loggingService.logDatabase('info', 'Project updated successfully', 
        `Project: "${updatedProject.name}", Status: ${updatedProject.status}`, currentUser);
      
      // Convert back to presentation and update state
      const presentationProject = mapDomainToPresentation(updatedProject);
      setProjects(prevProjects => 
        prevProjects.map(p => p.id === editingProject.id ? presentationProject : p)
      );
      
      setEditingProject(null);
      toast.success('Projeto atualizado com sucesso!');
    } catch (error) {
      console.error('Error updating project:', error);
      toast.error('Erro ao atualizar projeto.');
    } finally {
      setLoading(false);
    }
  };

  const handleViewRegistrations = async (project: PresentationProject) => {
    setSelectedProjectForRegistrations(project);
    setLoading(true);
    try {
      const registrations = await projectRepository.findRegistrations(project.id);
      setProjectRegistrations(registrations);
      setShowRegistrationsModal(true);
    } catch (error) {
      console.error('Error loading registrations:', error);
      toast.error('Erro ao carregar inscrições.');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveRegistration = async (registrationId: string) => {
    if (!selectedProjectForRegistrations) return;

    try {
      // Find the registration to get user info
      const registration = projectRegistrations.find(r => r.id === registrationId);
      if (!registration) {
        toast.error('Inscrição não encontrada.');
        return;
      }

      // Update registration status
      await projectRepository.updateRegistrationStatus(registrationId, RegistrationStatus.Approved, currentUser?.email);
      refreshParticipation();
      
      // Send notification to the user
      try {
        await notificationService.notifyProjectApproval(
          registration.userId,
          selectedProjectForRegistrations.id,
          selectedProjectForRegistrations.name
        );
      } catch (notificationError) {
        console.warn('Failed to send approval notification:', notificationError);
        // Don't fail the whole operation if notification fails
      }

      // Reload registrations
      const registrations = await projectRepository.findRegistrations(selectedProjectForRegistrations.id);
      setProjectRegistrations(registrations);
      
      toast.success('Inscrição aprovada com sucesso! O usuário foi notificado.');
    } catch (error) {
      console.error('Error approving registration:', error);
      toast.error('Erro ao aprovar inscrição.');
    }
  };

  const handleRejectRegistration = async (registrationId: string) => {
    const confirmed = await confirm({
      title: 'Confirmação',
      message: 'Tem certeza que deseja rejeitar esta inscrição?',
      variant: 'danger'
    });
    if (!confirmed) return;
    if (!selectedProjectForRegistrations) return;

    try {
      // Find the registration to get user info
      const registration = projectRegistrations.find(r => r.id === registrationId);
      if (!registration) {
        toast.error('Inscrição não encontrada.');
        return;
      }

      // Update registration status
      await projectRepository.updateRegistrationStatus(registrationId, RegistrationStatus.Rejected);
      refreshParticipation();
      
      // Send notification to the user
      try {
        await notificationService.notifyProjectRejection(
          registration.userId,
          selectedProjectForRegistrations.id,
          selectedProjectForRegistrations.name
        );
      } catch (notificationError) {
        console.warn('Failed to send rejection notification:', notificationError);
        // Don't fail the whole operation if notification fails
      }

      // Reload registrations
      const registrations = await projectRepository.findRegistrations(selectedProjectForRegistrations.id);
      setProjectRegistrations(registrations);
      
      toast.success('Inscrição rejeitada. O usuário foi notificado.');
    } catch (error) {
      console.error('Error rejecting registration:', error);
      toast.error('Erro ao rejeitar inscrição.');
    }
  };

  const handleSaveProject = async (formData: Partial<PresentationProject>, execution?: ExecutionValues) => {
    setLoading(true);
    try {
      // Convert presentation data to domain entity for repository
      const domainData = mapPresentationToDomain({
        name: formData.name || '',
        description: formData.description || '',
        objectives: formData.objectives || [],
        startDate: formData.startDate || new Date(),
        endDate: formData.endDate || new Date(),
        responsible: formData.responsible || currentUser?.email || 'Admin',
        status: (formData.status as PresentationProject['status']) || 'planning',
        category: formData.category || 'Ação Social',
        programId: formData.programId || '',
        maxParticipants: formData.maxParticipants,
        requiresApproval: formData.requiresApproval ?? false,
        imageURL: formData.imageURL,
        createdBy: currentUser?.id || 'admin'
      });
      
      // Create project via repository
      const createdProject = await projectRepository.create(domainData as Omit<DomainProject, 'id' | 'createdAt' | 'updatedAt'>);
      const presentationProject = mapDomainToPresentation(createdProject);
      setProjects(prevProjects => [presentationProject, ...prevProjects]);
      setShowCreateModal(false);

      let executionFailed = false;
      if (execution) {
        try {
          await executionCall({ action: 'save', projectId: createdProject.id, values: execution });
          executionTotals.refresh();
        } catch (error) {
          console.error('Error saving project execution:', error);
          executionFailed = true;
          setExecutionProject({ project: presentationProject, draft: execution });
        }
      }
      
      await loggingService.logDatabase('info', 'Project created successfully', 
        `Project: "${createdProject.name}", Status: ${createdProject.status}`, currentUser);
      
      // Send notification if project is active (public projects are considered active/available)
      if (createdProject.status === ProjectStatus.Active) {
        try {
          const notificationCount = await notifyNewProject(
            createdProject.id,
            createdProject.name
          );
          await loggingService.logApi('info', 'Project notification sent', 
            `Project: "${createdProject.name}", Recipients: ${notificationCount}`, currentUser);
        } catch (error) {
          console.warn('Failed to send project notification:', error);
          await loggingService.logApi('error', 'Failed to send project notification', 
            `Project: "${createdProject.name}", Error: ${error}`, currentUser);
        }
      }
      
      if (executionFailed) toast.error('Projeto criado, mas o valor de execução não foi salvo.');
      else toast.success('Projeto criado com sucesso!');
    } catch (error) {
      console.error('Error creating project:', error);
      toast.error('Erro ao criar projeto.');
    } finally {
      setLoading(false);
    }
  };

  // Permission loading state
  if (permissionsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Verificando permissões...</p>
        </div>
      </div>
    );
  }

  // Access denied if user cannot view projects
  if (!canView) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4"><InterfaceIcon name="ban" /></div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Acesso Negado</h2>
          <p className="text-gray-600">Você não tem permissão para visualizar projetos.</p>
        </div>
      </div>
    );
  }

  return (
    <PageShell
      title="Gerenciar Projetos"
      subtitle="Administre projetos da igreja e seus participantes"
      actions={
        <>
          {(canCreatePrograms || canUpdatePrograms || canDeletePrograms) && <button type="button" onClick={() => setShowPrograms(true)} className="screen-primary text-sm">Gerenciar Programas</button>}
          {canViewExecution && <button type="button" onClick={() => setShowFinanceManager(true)} className="screen-primary text-sm">Gestor Financeiro</button>}
          {canCreate && (
                        <button
                          onClick={handleCreateProject}
                          className="screen-primary text-sm"
                        >
                          <span className="mr-2"><Plus size={17} className="inline-block align-middle" aria-hidden="true" /></span>
                          Novo Projeto
                        </button>
                      )}
        </>
      }
    >
        {/* Search and Filters */}
        <div className="mb-8">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Buscar projetos..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              >
                <option value="all">Todos os Status</option>
                {statuses.slice(1).map(status => (
                  <option key={status} value={status}>
                    {getStatusText(status)}
                  </option>
                ))}
              </select>
              
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              >
                <option value="all">Todas as Categorias</option>
                {categories.slice(1).map(category => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="circleCheck" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Ativos</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {projects.filter(p => p.status === 'active').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="clipboardList" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Planejamento</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {projects.filter(p => p.status === 'planning').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="target" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Concluídos</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {projects.filter(p => p.status === 'completed').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <span className="text-2xl"><InterfaceIcon name="usersRound" /></span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Participações ativas</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {canViewEnrollments && projects.every(project => participationCounts[project.id])
                    ? projects.reduce((sum, project) => sum + participationCounts[project.id].enrollments + participationCounts[project.id].registrations, 0) : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Projects Table */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">
              Projetos ({filteredProjects.length})
            </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table role="table" className="managed-table managed-table-stacked w-full">
              <thead className="bg-gray-50">
                <tr role="row">
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Projeto
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Categoria
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Programa Vinculado</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Responsável
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Participações ativas
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Progresso
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Valor de execução
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading && projects.length === 0 ? (
                  // Loading skeleton
                  [...Array(3)].map((_, i) => (
                    <tr role="row" key={i} className="animate-pulse">
                      <td data-label="Projeto" role="cell" className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="h-10 w-16 bg-gray-200 rounded"></div>
                          <div className="ml-4">
                            <div className="h-4 bg-gray-200 rounded w-48 mb-2"></div>
                            <div className="h-3 bg-gray-200 rounded w-32"></div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Status" role="cell" className="px-6 py-4"><div className="h-6 bg-gray-200 rounded w-20"></div></td>
                      <td data-label="Categoria" role="cell" className="px-6 py-4"><div className="h-6 bg-gray-200 rounded w-16"></div></td>
                      <td data-label="Programa Vinculado" role="cell" className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                      <td data-label="Responsável" role="cell" className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td data-label="Participações ativas" role="cell" className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-12"></div></td>
                      <td data-label="Progresso" role="cell" className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                      <td data-label="Valor de execução" role="cell" className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                      <td data-label="Ações" role="cell" className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                    </tr>
                  ))
                ) : (
                  paginatedItems.map((project) => (
                  <tr role="row" key={project.id}>
                    <td data-label="Projeto" role="cell" className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="h-10 w-16 record-thumbnail rounded flex items-center justify-center">
                          <span className="text-2xl"><InterfaceIcon name={getCategoryIcon(project.category)} /></span>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">{project.name}</div>
                          <div className="text-sm text-gray-500 line-clamp-1">{project.description}</div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Status" role="cell" className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={project.status}
                        onChange={(e) => handleStatusChange(project.id, e.target.value)}
                        disabled={loading}
                        className={`text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 disabled:opacity-50 ${getStatusColor(project.status)}`}
                      >
                        {statuses.slice(1).map(status => (
                          <option key={status} value={status}>
                            {getStatusText(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Categoria" role="cell" className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                        {project.category}
                      </span>
                    </td>
                    <td data-label="Programa Vinculado" role="cell" className="px-6 py-4 text-sm">{programs.find(item => item.id === project.programId)?.name || '—'}</td>
                    <td data-label="Responsável" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {project.responsible}
                    </td>
                    <td data-label="Participações ativas" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center">
                        <span>{participationCounts[project.id] ? participationCounts[project.id].enrollments + participationCounts[project.id].registrations : '—'}</span>
                        {project.maxParticipants && (
                          <span className="text-gray-400">/{project.maxParticipants}</span>
                        )}
                      </div>
                      {participationCounts[project.id]?.pending > 0 && <span>+ {participationCounts[project.id].pending} pendente(s)</span>}
                      {project.maxParticipants && participationCounts[project.id] && (
                        <div className="w-16 bg-gray-200 rounded-full h-1 mt-1">
                          <div
                            className="bg-orange-600 h-1 rounded-full"
                            style={{ width: `${Math.min(100, ((participationCounts[project.id].enrollments + participationCounts[project.id].registrations + participationCounts[project.id].pending) / project.maxParticipants) * 100)}%` }}
                          ></div>
                        </div>
                      )}
                    </td>
                    <td data-label="Progresso" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {project.status === 'active' && (
                        <div className="flex items-center">
                          <span className="mr-2">{getProgressPercentage(project)}%</span>
                          <div className="w-16 bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-green-600 h-2 rounded-full"
                              style={{ width: `${getProgressPercentage(project)}%` }}
                            ></div>
                          </div>
                        </div>
                      )}
                      {project.status !== 'active' && (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td data-label="Valor de execução" role="cell" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {canViewExecution && <>
                        <span className="block font-medium text-gray-900">{executionTotals.totals
                          ? executionTotals.totals[project.id] === undefined ? 'Não informado' : currency(executionTotals.totals[project.id])
                          : executionTotals.failed ? 'Indisponível' : 'Carregando...'}</span>
                        <button type="button" className="text-indigo-600 hover:text-indigo-900" onClick={() => setExecutionProject({ project })}>Valor de execução</button>
                      </>}
                      {canViewExecution && project.budget != null && <small className="block">Histórico · R$ {project.budget.toLocaleString('pt-BR')}</small>}
                    </td>
                    <td data-label="Ações" role="cell" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">

                        <button
                          onClick={() => handleViewRegistrations(project)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Ver inscrições"
                        >
                          Inscrições
                        </button>
                        {canUpdate && (
                          <button
                            onClick={() => handleEditProject(project)}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            Editar
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteProject(project.id)}
                            disabled={loading}
                            className="text-red-600 hover:text-red-900 disabled:opacity-50"
                          >
                            Excluir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && filteredProjects.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                itemLabel="projetos"
              />
            </div>
          )}

          {!loading && filteredProjects.length === 0 && (
            <div className="text-center py-12">
              <div className="text-5xl mb-4"><InterfaceIcon name="folder" /></div>
              <h3 className="mt-2 text-sm font-medium text-gray-900">
                {projects.length === 0 ? 'Nenhum projeto cadastrado' : 'Nenhum projeto encontrado'}
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                {projects.length === 0
                  ? 'Comece criando seu primeiro projeto'
                  : 'Tente ajustar os filtros ou fazer uma nova busca.'
                }
              </p>
            </div>
          )}
        </div>
      

      {currentUser?.role === 'admin' && <BulkLinks programs={programs} projects={projects} />}
      {currentUser?.role === 'admin' && <ActivityPublication />}
      {currentUser?.role === 'admin' && <PartnerAccess programs={programs} projects={projects} />}
      {showPrograms && <InstitutionalPrograms programs={programs} canCreate={canCreatePrograms} canUpdate={canUpdatePrograms} canDelete={canDeletePrograms} onClose={() => setShowPrograms(false)} />}
      {showFinanceManager && <ProjectFinanceManager programs={programs} projects={projects} canCreate={canCreateFinance} canUpload={canEditExecution} onClose={() => setShowFinanceManager(false)} />}
      {executionProject && <ProjectExecutionModal projectId={executionProject.project.id} projectName={executionProject.project.name} draft={executionProject.draft}
        canEdit={canEditExecution} onSaved={executionTotals.refresh} onClose={() => setExecutionProject(null)} />}

      {/* Create Project Modal */}
      {showCreateModal && (
        <CreateProjectModal
          programs={programs}
          canEditExecution={canViewExecution && canEditExecution}
          onSave={handleSaveProject}
          onCancel={() => setShowCreateModal(false)}
          loading={loading}
        />
      )}

      {/* Edit Project Modal */}
      {editingProject && (
        <EditProjectModal
          programs={programs}
          project={editingProject}
          onSave={handleUpdateProject}
          onCancel={() => setEditingProject(null)}
          loading={loading}
        />
      )}

      {/* Project Registrations Modal */}
      {showRegistrationsModal && selectedProjectForRegistrations && (
        <ProjectRegistrationsModal
          project={selectedProjectForRegistrations}
          registrations={projectRegistrations}
          canViewEnrollments={canViewEnrollments}
          canEditEnrollments={canUpdatePrograms}
          canEditAssistidos={canEditAssistidos}
          onEnrollmentChanged={refreshParticipation}
          onClose={() => {
            setShowRegistrationsModal(false);
            setSelectedProjectForRegistrations(null);
            setProjectRegistrations([]);
          }}
          onApprove={handleApproveRegistration}
          onReject={handleRejectRegistration}
        />
      )}
    
    </PageShell>
  );
};

// Modal component for viewing and managing project registrations
interface ProjectRegistrationsModalProps {
  project: PresentationProject;
  registrations: ProjectRegistration[];
  canViewEnrollments: boolean;
  canEditEnrollments: boolean;
  canEditAssistidos: boolean;
  onEnrollmentChanged: () => void;
  onClose: () => void;
  onApprove: (registrationId: string) => void;
  onReject: (registrationId: string) => void;
}

const ProjectRegistrationsModal: React.FC<ProjectRegistrationsModalProps> = ({ 
  project, 
  registrations, 
  canViewEnrollments,
  canEditEnrollments,
  canEditAssistidos,
  onEnrollmentChanged,
  onClose, 
  onApprove, 
  onReject 
}) => {
  const getStatusColor = (status: RegistrationStatus) => {
    switch (status) {
      case RegistrationStatus.Pending: return 'bg-yellow-100 text-yellow-800';
      case RegistrationStatus.Approved: return 'bg-green-100 text-green-800';
      case RegistrationStatus.Rejected: return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: RegistrationStatus) => {
    switch (status) {
      case RegistrationStatus.Pending: return 'Pendente';
      case RegistrationStatus.Approved: return 'Aprovado';
      case RegistrationStatus.Rejected: return 'Rejeitado';
      default: return status;
    }
  };

  const pendingRegistrations = registrations.filter(r => r.status === RegistrationStatus.Pending);
  const approvedRegistrations = registrations.filter(r => r.status === RegistrationStatus.Approved);
  const rejectedRegistrations = registrations.filter(r => r.status === RegistrationStatus.Rejected);

  return (
    <div className="fixed inset-0 dialog-shade overflow-y-auto h-full w-full z-50">
      <div className="managed-dialog-surface relative top-5 mx-auto p-5 border w-full max-w-6xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-medium text-gray-900">
              Inscrições do Projeto: {project.name}
            </h3>
            <button aria-label="Dispensar janela" type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dialog-close"
            >
              <InterfaceIcon name="x" />
            </button>
          </div>

          {canViewEnrollments && <ProjectEnrollmentsPanel projectId={project.id} canEdit={canEditEnrollments} canRepair={canEditAssistidos} onChanged={onEnrollmentChanged} />}

          {/* Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
              <div className="flex items-center">
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <span className="text-xl"><InterfaceIcon name="hourglass" /></span>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-yellow-600">Pendentes</p>
                  <p className="text-xl font-semibold text-yellow-900">{pendingRegistrations.length}</p>
                </div>
              </div>
            </div>

            <div className="bg-green-50 p-4 rounded-lg border border-green-200">
              <div className="flex items-center">
                <div className="p-2 bg-green-100 rounded-lg">
                  <span className="text-xl"><InterfaceIcon name="circleCheck" /></span>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-green-600">Aprovados</p>
                  <p className="text-xl font-semibold text-green-900">{approvedRegistrations.length}</p>
                </div>
              </div>
            </div>

            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <div className="flex items-center">
                <div className="p-2 bg-red-100 rounded-lg">
                  <span className="text-xl"><InterfaceIcon name="circleX" /></span>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-red-600">Rejeitados</p>
                  <p className="text-xl font-semibold text-red-900">{rejectedRegistrations.length}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Registrations Table */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h4 className="text-sm font-medium text-gray-900">
                Lista de Inscrições ({registrations.length})
              </h4>
            </div>
            
            <div className="overflow-x-auto">
              <table role="table" className="managed-table managed-table-stacked w-full">
                <thead className="bg-gray-50">
                  <tr role="row">
                    <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Usuário
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Data da Inscrição
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Aprovado por
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {registrations.length === 0 ? (
                    <tr role="row">
                      <td role="cell" colSpan={5} className="px-4 py-8 text-center text-gray-500">
                        Nenhuma inscrição encontrada para este projeto.
                      </td>
                    </tr>
                  ) : (
                    registrations.map((registration) => (
                      <tr role="row" key={registration.id} className="hover:bg-gray-50">
                        <td data-label="Usuário" role="cell" className="px-4 py-3">
                          <div className="flex items-center">
                            <PersonAvatar name={registration.userName} />
                            <div>
                              <p className="text-sm font-medium text-gray-900">
                                {registration.userName}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td data-label="Data da Inscrição" role="cell" className="px-4 py-3 text-sm text-gray-500">
                          {format(registration.registrationDate, 'dd/MM/yyyy HH:mm')}
                        </td>
                        <td data-label="Status" role="cell" className="px-4 py-3">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(registration.status)}`}>
                            {getStatusText(registration.status)}
                          </span>
                        </td>
                        <td data-label="Aprovado por" role="cell" className="px-4 py-3 text-sm text-gray-500">
                          {registration.approvedBy || '-'}
                        </td>
                        <td data-label="Ações" role="cell" className="px-4 py-3">
                          {registration.status === RegistrationStatus.Pending ? (
                            <div className="flex space-x-2">
                              <button
                                onClick={() => onApprove(registration.id)}
                                className="text-green-600 hover:text-green-900 text-sm font-medium"
                              >
                                Aprovar
                              </button>
                              <button
                                onClick={() => onReject(registration.id)}
                                className="text-red-600 hover:text-red-900 text-sm font-medium"
                              >
                                Rejeitar
                              </button>
                            </div>
                          ) : (
                            <span className="text-gray-400 text-sm">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Modal component for creating new projects
interface CreateProjectModalProps {
  programs: InstitutionalProgram[];
  canEditExecution: boolean;
  onSave: (formData: Partial<PresentationProject>, execution?: ExecutionValues) => void;
  onCancel: () => void;
  loading: boolean;
}

const CreateProjectModal: React.FC<CreateProjectModalProps> = ({ onSave, onCancel, loading, programs, canEditExecution }) => {
  const [execution, setExecution] = useState(emptyExecution);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    objectives: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    responsible: '',
    status: 'planning' as PresentationProject['status'],
    category: 'Ação Social',
    programId: '',
    maxParticipants: '',
    requiresApproval: false,
    imageURL: ''
  });

  const categoryOptions = PROJECT_CATEGORIES;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Por favor, insira o nome do projeto.');
      return;
    }
    
    if (!formData.description.trim()) {
      toast.error('Por favor, insira a descrição do projeto.');
      return;
    }

    if (!formData.endDate) {
      toast.error('Por favor, selecione a data de término do projeto.');
      return;
    }

    const hasExecution = canEditExecution && !isExecutionEmpty(execution);
    if (hasExecution && !isExecutionComplete(execution)) {
      toast.error('A soma dos percentuais do valor de execução deve ser 100%.');
      return;
    }

    // Convert objectives string to array
    const objectivesArray = formData.objectives
      .split('\n')
      .map(obj => obj.trim())
      .filter(obj => obj.length > 0);

    onSave({
      ...formData,
      startDate: new Date(formData.startDate),
      endDate: new Date(formData.endDate),
      objectives: objectivesArray,
      maxParticipants: formData.maxParticipants ? parseInt(formData.maxParticipants) : undefined
    }, hasExecution ? filledExecution(execution) : undefined);
  };

  const handleChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 dialog-shade overflow-y-auto h-full w-full z-50">
      <div className="managed-dialog-surface relative top-5 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 text-center mb-6">
            Novo Projeto
          </h3>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome do Projeto *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Ex: Cestas Básicas"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Descrição *
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => handleChange('description', e.target.value)}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Descrição detalhada do projeto..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Objetivos
                  </label>
                  <textarea
                    value={formData.objectives}
                    onChange={(e) => handleChange('objectives', e.target.value)}
                    rows={5}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Digite cada objetivo em uma linha separada&#10;Ex:&#10;Distribuir 100 cestas mensalmente&#10;Cadastrar famílias beneficiadas&#10;Promover dignidade às famílias"
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Digite cada objetivo em uma linha separada
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    URL da Imagem
                  </label>
                  <input
                    type="url"
                    value={formData.imageURL}
                    onChange={(e) => handleChange('imageURL', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="https://exemplo.com/imagem.jpg"
                  />
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Data de Início
                    </label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => handleChange('startDate', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Data de Término *
                    </label>
                    <input
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => handleChange('endDate', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Responsável
                  </label>
                  <input
                    type="text"
                    value={formData.responsible}
                    onChange={(e) => handleChange('responsible', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Nome do responsável"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => handleChange('status', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    >
                      <option value="planning">Planejamento</option>
                      <option value="active">Ativo</option>
                      <option value="paused">Pausado</option>
                      <option value="completed">Concluído</option>
                      <option value="cancelled">Cancelado</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Categoria
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => handleChange('category', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    >
                      {categoryOptions.map(category => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="project-program">Programa Vinculado</label>
                  <select id="project-program" value={formData.programId} onChange={e => handleChange('programId', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md">
                    <option value="">Sem programa vinculado</option>
                    {programs.map(program => <option key={program.id} value={program.id}>{program.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Máx. Participantes
                    </label>
                    <input
                      type="number"
                      value={formData.maxParticipants}
                      onChange={(e) => handleChange('maxParticipants', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                      placeholder="20"
                      min="1"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="requiresApproval"
                    checked={formData.requiresApproval}
                    onChange={(e) => handleChange('requiresApproval', e.target.checked)}
                    className="rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                  />
                  <label htmlFor="requiresApproval" className="ml-2 text-sm text-gray-700">
                    Requer aprovação para participar
                  </label>
                </div>
              </div>
            </div>

            {canEditExecution && <fieldset className="pt-6 border-t" disabled={loading}>
              <legend className="font-bold">Valor de execução (opcional)</legend>
              <p className="text-sm text-gray-600 mb-4">Deixe em branco para informar depois. Se preencher, os percentuais devem somar 100%.</p>
              <ProjectExecutionFields values={execution} onChange={setExecution} />
            </fieldset>}

            <div className="flex justify-center space-x-4 pt-6 border-t">
              <button
                type="button"
                onClick={onCancel}
                className="px-6 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="screen-primary"
              >
                {loading ? 'Criando...' : 'Criar Projeto'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// Modal component for editing projects
interface EditProjectModalProps {
  programs: InstitutionalProgram[];
  project: PresentationProject;
  onSave: (formData: Partial<PresentationProject>) => void;
  onCancel: () => void;
  loading: boolean;
}

const EditProjectModal: React.FC<EditProjectModalProps> = ({ project, onSave, onCancel, loading, programs }) => {
  const [formData, setFormData] = useState({
    name: project.name,
    description: project.description,
    objectives: project.objectives.join('\n'),
    startDate: format(project.startDate, 'yyyy-MM-dd'),
    endDate: format(project.endDate, 'yyyy-MM-dd'),
    responsible: project.responsible,
    status: project.status,
    category: project.category,
    programId: project.programId || '',
    maxParticipants: project.maxParticipants?.toString() || '',
    requiresApproval: project.requiresApproval,
    imageURL: project.imageURL || ''
  });

  const categoryOptions = PROJECT_CATEGORIES;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Por favor, insira o nome do projeto.');
      return;
    }
    
    if (!formData.description.trim()) {
      toast.error('Por favor, insira a descrição do projeto.');
      return;
    }

    if (!formData.endDate) {
      toast.error('Por favor, selecione a data de término do projeto.');
      return;
    }

    // Convert objectives string to array
    const objectivesArray = formData.objectives
      .split('\n')
      .map(obj => obj.trim())
      .filter(obj => obj.length > 0);

    onSave({
      ...formData,
      startDate: new Date(formData.startDate),
      endDate: new Date(formData.endDate),
      objectives: objectivesArray,
      maxParticipants: formData.maxParticipants ? parseInt(formData.maxParticipants) : undefined
    });
  };

  const handleChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 dialog-shade overflow-y-auto h-full w-full z-50">
      <div className="managed-dialog-surface relative top-5 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 text-center mb-6">
            Editar Projeto: {project.name}
          </h3>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome do Projeto *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Ex: Cestas Básicas"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Descrição *
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => handleChange('description', e.target.value)}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Descrição detalhada do projeto..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Objetivos
                  </label>
                  <textarea
                    value={formData.objectives}
                    onChange={(e) => handleChange('objectives', e.target.value)}
                    rows={5}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Digite cada objetivo em uma linha separada&#10;Ex:&#10;Distribuir 100 cestas mensalmente&#10;Cadastrar famílias beneficiadas&#10;Promover dignidade às famílias"
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Digite cada objetivo em uma linha separada
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    URL da Imagem
                  </label>
                  <input
                    type="url"
                    value={formData.imageURL}
                    onChange={(e) => handleChange('imageURL', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="https://exemplo.com/imagem.jpg"
                  />
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Data de Início
                    </label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => handleChange('startDate', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Data de Término *
                    </label>
                    <input
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => handleChange('endDate', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Responsável
                  </label>
                  <input
                    type="text"
                    value={formData.responsible}
                    onChange={(e) => handleChange('responsible', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Nome do responsável"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => handleChange('status', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    >
                      <option value="planning">Planejamento</option>
                      <option value="active">Ativo</option>
                      <option value="paused">Pausado</option>
                      <option value="completed">Concluído</option>
                      <option value="cancelled">Cancelado</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Categoria
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => handleChange('category', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                    >
                      {categoryOptions.map(category => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="project-program">Programa Vinculado</label>
                  <select id="project-program" value={formData.programId} onChange={e => handleChange('programId', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md">
                    <option value="">Sem programa vinculado</option>
                    {programs.map(program => <option key={program.id} value={program.id}>{program.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <p className="text-sm">O valor de execução e a distribuição dos recursos ficam disponíveis após salvar o projeto, na coluna Valor de execução.</p>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Máx. Participantes
                    </label>
                    <input
                      type="number"
                      value={formData.maxParticipants}
                      onChange={(e) => handleChange('maxParticipants', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500"
                      placeholder="20"
                      min="1"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="editRequiresApproval"
                    checked={formData.requiresApproval}
                    onChange={(e) => handleChange('requiresApproval', e.target.checked)}
                    className="rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                  />
                  <label htmlFor="editRequiresApproval" className="ml-2 text-sm text-gray-700">
                    Requer aprovação para participar
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-center space-x-4 pt-6 border-t">
              <button
                type="button"
                onClick={onCancel}
                className="px-6 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="screen-primary"
              >
                {loading ? 'Atualizando...' : 'Atualizar Projeto'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
