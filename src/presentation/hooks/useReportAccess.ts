import { PermissionAction, SystemModule } from '../../domain/entities/Permission';
import { usePermissions } from './usePermissions';

export const indicatorReports = [
  { id: 'assistidos', title: 'Assistidos', module: SystemModule.AssistidosReports },
  { id: 'ong', title: 'ONG', module: SystemModule.OngReports },
  { id: 'pedagogia_ong', title: 'Pedagogia da ONG', module: SystemModule.PedagogyOngReports },
  { id: 'pedagogia_igreja', title: 'Pedagogia da Igreja', module: SystemModule.PedagogyChurchReports }
] as const;

export function useReportAccess() {
  const { hasPermission } = usePermissions();
  return indicatorReports.filter(report => hasPermission(report.module, PermissionAction.View));
}

