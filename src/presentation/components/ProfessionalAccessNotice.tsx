import { LockKeyhole } from 'lucide-react';
import { EmptyState } from './common/EmptyState';
import { PageShell } from './common/PageShell';

export function ProfessionalAccessNotice({ title, description }: { title: string; description?: string }) {
  return (
    <PageShell title={title}>
      <EmptyState icon={LockKeyhole} title="Acesso Restrito"
        description={description ?? 'Esta área é exclusiva para profissionais cadastrados no sistema.'}>
        <p>Entre em contato com o administrador para verificar seu cadastro.</p>
      </EmptyState>
    </PageShell>
  );
}
