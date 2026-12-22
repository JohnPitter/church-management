import { PermissionAction, SystemModule } from '../../domain/entities/Permission';
import { usePermissions } from './usePermissions';
import { indicatorReports } from './useReportAccess';

export function useScopedDashboardActions() {
  const { hasPermission } = usePermissions();
  return {
    indicators: {
      title: 'Indicadores',
      description: 'Acompanhar os indicadores liberados para o perfil',
      href: '/indicadores',
      show: indicatorReports.some(report => hasPermission(report.module, PermissionAction.View))
    },
    volunteerRegistration: {
      title: 'Cadastrar voluntário da ONG',
      description: 'Registrar um novo voluntário',
      href: '/ong/voluntarios/cadastro',
      show: hasPermission(SystemModule.OngVolunteerRegistration, PermissionAction.Create)
    },
    ngoFinance: {
      title: 'Financeiro da ONG',
      description: 'Controle financeiro',
      href: '/admin/ong/financial',
      show: hasPermission(SystemModule.OngFinance, PermissionAction.View)
    },
    projectFinance: {
      title: 'Gestor Financeiro',
      description: 'Movimentações de programas e projetos',
      href: '/admin/ong/gestor-financeiro',
      show: hasPermission(SystemModule.OngFinance, PermissionAction.View)
    }
  };
}
