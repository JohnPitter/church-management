// Presentation Page - Admin Dashboard
// Administrative overview and quick actions dashboard

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Cloud, Database, ShieldCheck } from 'lucide-react';
import { getRouteIcon } from '../components/common/routeIcons';
import { usePermissions } from '../hooks/usePermissions';
import { useScopedDashboardActions } from '../hooks/useScopedDashboardActions';
import { SystemModule, PermissionAction } from '../../domain/entities/Permission';
import { useAuth } from '../contexts/AuthContext';
import { permissionService } from '@modules/user-management/permissions/application/services/PermissionService';
import { VerseOfTheDay } from '../components/VerseOfTheDay';
import PageShell from '../components/common/PageShell';
import { LoadingState } from '../components/common/LoadingState';

function DashboardCard({ action }: {
  action: { href: string; title: string; description: string };
}) {
  const Icon = getRouteIcon(action.href);
  return <Link className="dashboard-card" to={action.href} aria-label={action.title}>
    <span className="modern-icon"><Icon size={23} aria-hidden="true" /></span>
    <div className="min-w-0">
      <h4 className="font-bold text-sm">{action.title}</h4>
      <p className="text-xs text-gray-600 mt-1">{action.description}</p>
    </div>
    <ArrowUpRight size={17} aria-hidden="true" />
  </Link>;
}

export const AdminDashboardPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { hasPermission } = usePermissions();
  const { indicators, volunteerRegistration, ngoFinance, projectFinance } = useScopedDashboardActions();
  const [roleDisplayName, setRoleDisplayName] = useState<string>('');
  const canAccessManagementScreen = (module: SystemModule) =>
    hasPermission(module, PermissionAction.Update)
    || hasPermission(module, PermissionAction.Manage);
  const canOperateNotifications =
    hasPermission(SystemModule.Notifications, PermissionAction.Create)
    || canAccessManagementScreen(SystemModule.Notifications);

  useEffect(() => {
    if (currentUser?.role) {
      const displayName = permissionService.getRoleDisplayNameSync(currentUser.role);
      setRoleDisplayName(displayName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.role]);
  
  // Organized by category for better UX
  const allActions = [
    // Core Management
    {
      title: 'Gerenciar Usuários',
      description: 'Visualizar e gerenciar usuários do sistema',
      href: '/admin/users',
      show: canAccessManagementScreen(SystemModule.Users)
    },
    {
      title: 'Gerenciar Membros',
      description: 'Administrar membros da igreja e seus dados',
      href: '/admin/members',
      show: canAccessManagementScreen(SystemModule.Members)
    },
    {
      title: 'Gerenciar Permissões',
      description: 'Configurar permissões de funções e usuários',
      href: '/admin/permissions',
      show: currentUser?.role === 'admin' || hasPermission(SystemModule.Permissions, PermissionAction.View)
    },

    // Content Management
    {
      title: 'Gerenciar Blog',
      description: 'Administrar postagens e categorias',
      href: '/admin/blog',
      show: canAccessManagementScreen(SystemModule.Blog)
    },
    {
      title: 'Gerenciar Eventos',
      description: 'Administrar eventos e confirmações',
      href: '/admin/events',
      show: canAccessManagementScreen(SystemModule.Events)
    },
    {
      title: 'Gerenciar Devocionais',
      description: 'Criar e gerenciar devocionais diários',
      href: '/admin/devotionals',
      show: canAccessManagementScreen(SystemModule.Devotionals)
    },
    {
      title: 'Gerenciar Transmissões',
      description: 'Administrar transmissões ao vivo',
      href: '/admin/live',
      show: canAccessManagementScreen(SystemModule.Transmissions)
    },
    {
      title: 'Gerenciar Projetos',
      description: 'Administrar projetos e participantes',
      href: '/admin/projects',
      show: canAccessManagementScreen(SystemModule.Projects)
    },
    {
      title: 'Gerenciar Fórum',
      description: 'Administrar discussões e categorias do fórum',
      href: '/admin/forum',
      show: canAccessManagementScreen(SystemModule.Forum)
    },
    {
      title: 'Gerenciar Liderança',
      description: 'Administrar líderes e equipe pastoral',
      href: '/admin/leadership',
      show: hasPermission(SystemModule.Leadership, PermissionAction.Manage)
    },

    // Church Management
    {
      title: 'Gerenciar Visitantes',
      description: 'Gerenciar visitantes e acompanhamento',
      href: '/admin/visitors',
      show: canAccessManagementScreen(SystemModule.Visitors)
    },
    {
      title: 'Secretaria de Assistência',
      description: 'Agendamentos e cadastro de profissionais (dias e horários)',
      href: '/admin/secretaria-assistencia',
      // Manage (não Update): profissionais têm Assistance/Update e não usam a secretaria
      show: hasPermission(SystemModule.Assistance, PermissionAction.Manage)
    },
    {
      title: 'Gerenciamento de Assistências',
      description: 'Coordenação: relatórios, estatísticas, pedidos de ajuda e novos atendimentos',
      href: '/admin/assistencias',
      show: hasPermission(SystemModule.AssistanceCoordination, PermissionAction.Manage)
    },
    {
      title: 'Coordenação Pedagógica',
      description: 'Diretrizes e registros da igreja e da ONG',
      href: '/admin/pedagogia',
      show: currentUser?.role === 'admin'
        || hasPermission(SystemModule.Pedagogy, PermissionAction.Manage)
        || canAccessManagementScreen(SystemModule.Pedagogy)
    },
    {
      title: 'Gerenciar Assistidos',
      description: 'Administrar pessoas assistidas pela igreja',
      href: '/admin/assistidos',
      show: canAccessManagementScreen(SystemModule.Assistidos)
    },
    {
      title: 'Gerenciar Notificações',
      description: 'Criar e enviar notificações personalizadas',
      href: '/admin/notifications',
      show: canOperateNotifications
    },
    {
      title: 'Pedidos de Oração',
      description: 'Gerenciar pedidos de oração recebidos',
      href: '/admin/prayer-requests',
      show: hasPermission(SystemModule.Communication, PermissionAction.Manage)
    },

    // Financial
    {
      title: 'Sistema Financeiro',
      description: 'Gerenciar transações financeiras e doações',
      href: '/admin/financial',
      show: hasPermission(SystemModule.Finance, PermissionAction.Manage)
    },
    {
      title: 'Gerenciar Patrimônio',
      description: 'Administrar bens e ativos da igreja',
      href: '/admin/assets',
      show: hasPermission(SystemModule.Assets, PermissionAction.View)
    },
    {
      title: 'Relatórios',
      description: 'Relatórios e análises do sistema',
      href: '/admin/reports',
      show: hasPermission(SystemModule.Reports, PermissionAction.View)
    },

    indicators,

    // System
    {
      title: 'Configurações',
      description: 'Configurações gerais do sistema',
      href: '/admin/settings',
      show: hasPermission(SystemModule.Settings, PermissionAction.Manage)
    },
    {
      title: 'Logs do Sistema',
      description: 'Visualizar logs e atividades',
      href: '/admin/logs',
      show: hasPermission(SystemModule.Logs, PermissionAction.View)
    },
    {
      title: 'Backup & Dados',
      description: 'Gerenciar backups e dados do sistema',
      href: '/admin/backup',
      show: hasPermission(SystemModule.Backup, PermissionAction.Manage)
    },
    {
      title: 'Migração de Dados',
      description: 'Importar dados do Firebase Realtime Database',
      href: '/admin/migration',
      show: currentUser?.role === 'admin'
    },
    {
      title: 'Configurar Home Page',
      description: 'Escolher estilo e configurar seções da home',
      href: '/admin/home-settings',
      show: hasPermission(SystemModule.Settings, PermissionAction.Update)
    }
  ];

  // Filter actions based on permissions (only show items where show is true or undefined)
  const quickActions = allActions.filter(action => action.show !== false);

  const canManageOng = hasPermission(SystemModule.ONG, PermissionAction.Manage);
  const ongActions = [
    { href: '/admin/ong/settings', title: 'Configurações', description: 'Informações da ONG',
      show: canManageOng },
    { href: '/admin/ong/volunteers', title: 'Voluntários', description: 'Gestão de voluntários',
      show: canManageOng },
    volunteerRegistration,
    { href: '/admin/ong/activities', title: 'Atividades', description: 'Planejamento de atividades',
      show: canManageOng },
    { ...ngoFinance, title: 'Financeiro' },
    projectFinance,
    { href: '/admin/ong/reports', title: 'Relatórios', description: 'Análises e relatórios',
      show: canManageOng },
    { href: '/admin/ong/pedagogia', title: 'Pedagogia', description: 'Diretrizes e registros da ONG',
      icon: '🎓', color: 'bg-sky-500', hoverColor: 'hover:bg-sky-600',
      show: canManageOng && hasPermission(SystemModule.Pedagogy, PermissionAction.Manage) }
  ].filter(action => action.show);

  return (
    <PageShell
      title="Painel Administrativo"
      subtitle="Visão geral do sistema e ações rápidas"
      actions={
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-indigo-100 text-indigo-800">
          {roleDisplayName || <LoadingState variant="inline" />}
        </span>
      }
    >
        {/* Admin Verse of the Day */}
        <VerseOfTheDay />

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Ações Rápidas</h3>
          </div>
          <div className="p-3 sm:p-6">
            <div className="grid dashboard-grid gap-3">
              {quickActions.map(action => <DashboardCard key={action.href} action={action} />)}
            </div>
          </div>
        </div>

        {/* ONG Quick Actions */}
        {ongActions.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 flex items-center">
                {canManageOng ? 'Ações Rápidas - Gerenciamento ONG' : 'Ações Rápidas - ONG'}
              </h3>
              {canManageOng && <p className="text-sm text-gray-600 mt-1">
                Acesso rápido às funcionalidades de gestão da ONG
              </p>}
            </div>

            <div className="p-3 sm:p-6">
              <div className="grid dashboard-grid gap-3">
                {ongActions.map(action => <DashboardCard key={action.href} action={action} />)}
              </div>
            </div>
          </div>
        )}

        {/* System Status */}
        <div className="mt-8 bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Status do Sistema</h3>
          </div>
          <div className="p-3 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <Database size={23} aria-hidden="true" />
                </div>
                <h4 className="text-sm font-medium text-gray-900">Banco de Dados</h4>
                <p className="text-sm text-green-600">Funcionando</p>
              </div>

              <div className="text-center">
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <ShieldCheck size={23} aria-hidden="true" />
                </div>
                <h4 className="text-sm font-medium text-gray-900">Autenticação</h4>
                <p className="text-sm text-green-600">Funcionando</p>
              </div>

              <div className="text-center">
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <Cloud size={23} aria-hidden="true" />
                </div>
                <h4 className="text-sm font-medium text-gray-900">Armazenamento</h4>
                <p className="text-sm text-green-600">Funcionando</p>
              </div>
            </div>
          </div>
        </div>
    </PageShell>
  );
};
