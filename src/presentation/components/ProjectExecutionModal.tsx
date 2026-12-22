import React, { useEffect, useState } from 'react';
import { asDecimal, emptyExecution, Execution, executionCall, ExecutionValues, ProjectExecutionFields } from './ProjectExecutionFields';

interface Props {
  projectId: string; projectName: string; canEdit: boolean; onClose: () => void; onSaved?: () => void;
  /** Valores que não foram salvos na criação do projeto */
  draft?: ExecutionValues;
}

export function ProjectExecutionModal({ projectId, projectName, canEdit, onClose, onSaved, draft }: Props) {
  const [values, setValues] = useState<ExecutionValues>(draft || emptyExecution('0'));
  const [saved, setSaved] = useState<Execution | null>(null);
  const [loading, setLoading] = useState(!draft);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(Boolean(draft));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (draft) return;
    let active = true;
    executionCall({ action: 'get', projectId }).then(({ data }) => {
      if (!active) return;
      if (data.execution) {
        const item = data.execution;
        setValues({ requested: asDecimal(item.requestedCents), contribution: asDecimal(item.contributionCents),
          percentages: item.basisPoints.map(asDecimal) });
        setSaved(item);
      }
      setLoading(false);
    }).catch(() => { if (active) { setLoadFailed(true); setError('Não foi possível carregar o valor de execução.'); setLoading(false); } });
    return () => { active = false; };
  }, [projectId, draft]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      await executionCall({ action: 'save', projectId, values });
      setPending(false);
      setNotice('Valor de execução salvo.');
      onSaved?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar.');
    } finally { setSaving(false); }
  }

  return <div className="fixed inset-0 dialog-shade overflow-y-auto z-50" role="dialog" aria-modal="true" aria-label="Valor de execução">
    <div className="managed-dialog-surface relative top-5 mx-auto p-6 w-full max-w-3xl bg-white rounded-md">
      <h2 className="text-xl font-bold">Valor de execução · {projectName}</h2>
      <p className="text-sm mt-2">Informe os recursos do projeto e como serão distribuídos. O total é calculado automaticamente.</p>
      {pending && <p role="alert" className="mt-3 text-amber-800">O projeto foi criado, mas o valor de execução ainda não foi salvo. Confira os dados e salve por aqui, sem criar o projeto de novo.</p>}
      {loading ? <p className="mt-4">Carregando...</p> : loadFailed ? <p role="alert" className="text-red-700">{error}</p> : <form onSubmit={save} className="space-y-4 mt-4">
        <fieldset disabled={!canEdit || saving}>
          <ProjectExecutionFields values={values} onChange={canEdit ? setValues : undefined} saved={saved} required />
        </fieldset>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {notice && <p role="status" className="text-green-700">{notice}</p>}
        {canEdit && <button className="screen-primary" disabled={saving} type="submit">Salvar valor de execução</button>}
      </form>}
      <button type="button" className="mt-5 underline" onClick={onClose}>Fechar</button>
    </div>
  </div>;
}
