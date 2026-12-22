import React from 'react';
import { PermissionAction, SystemModule } from '@/domain/entities/Permission';
import PageShell from '../components/common/PageShell';
import { ProjectFinanceWorkspace } from '../components/project-finance/ProjectFinanceManager';
import { useActivityLinks } from '../hooks/useActivityLinks';
import { usePermissions } from '../hooks/usePermissions';

export function ProjectFinancePage() {
  const { hasPermission } = usePermissions();
  const { programs, projects, error } = useActivityLinks();
  return <PageShell title="Gestor Financeiro" subtitle="Movimentações e comprovantes de programas e projetos">
    <div className="bg-white rounded-lg shadow p-6">
      {error && <p role="alert" className="mb-4 text-red-700">Não foi possível carregar os programas e projetos.</p>}
      <ProjectFinanceWorkspace programs={programs} projects={projects}
        canCreate={hasPermission(SystemModule.OngFinance, PermissionAction.Create)}
        canUpload={hasPermission(SystemModule.OngFinance, PermissionAction.Update)} />
    </div>
  </PageShell>;
}
