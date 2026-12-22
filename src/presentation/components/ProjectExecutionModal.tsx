import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';

const categories = [
  'Recursos Humanos', 'Material de Consumo e Pedagógico', 'Equipamentos e Bens Permanentes',
  'Alimentação', 'Despesas Administrativas', 'Despesas com Atividades e Eventos'
];
type Execution = {
  requestedCents: number; contributionCents: number; totalCents: number;
  basisPoints: number[]; totalBasisPoints: number; allocationCents: number[];
};
type Values = { requested: string; contribution: string; percentages: string[] };
type Response = { execution: Execution | null };
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const asDecimal = (value: number) => (value / 100).toFixed(2);
const request = (data: object) => httpsCallable<object, Response>(functions, 'projectExecution')(data);
const initialValues: Values = { requested: '0', contribution: '0', percentages: categories.map(() => '0') };

interface Props { projectId: string; projectName: string; canEdit: boolean; onClose: () => void }

export function ProjectExecutionModal({ projectId, projectName, canEdit, onClose }: Props) {
  const [values, setValues] = useState<Values>(initialValues);
  const [result, setResult] = useState<Execution | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    request({ action: 'get', projectId }).then(({ data }) => {
      if (!active) return;
      if (data.execution) {
        const item = data.execution;
        setValues({ requested: asDecimal(item.requestedCents), contribution: asDecimal(item.contributionCents),
          percentages: item.basisPoints.map(asDecimal) });
        setResult(item);
      }
      setLoading(false);
    }).catch(() => { if (active) { setLoadFailed(true); setError('Não foi possível carregar o valor de execução.'); setLoading(false); } });
    return () => { active = false; };
  }, [projectId]);

  useEffect(() => {
    if (loading || loadFailed || !canEdit) return;
    let active = true;
    const timeout = window.setTimeout(() => {
      request({ action: 'preview', projectId, values: {
        ...values, requested: values.requested || '0', contribution: values.contribution || '0',
        percentages: values.percentages.map(value => value || '0')
      } }).then(({ data }) => { if (active) { setResult(data.execution); setError(''); } })
        .catch(() => { if (active) { setResult(null); setError('Confira os valores e percentuais informados.'); } });
    }, 350);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [values, loading, loadFailed, canEdit, projectId]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await request({ action: 'save', projectId, values });
      setResult(response.data.execution);
      setNotice('Valor de execução salvo.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar.');
    } finally { setSaving(false); }
  }

  return <div className="fixed inset-0 dialog-shade overflow-y-auto z-50" role="dialog" aria-modal="true" aria-label="Valor de execução">
    <div className="managed-dialog-surface relative top-5 mx-auto p-6 w-full max-w-3xl bg-white rounded-md">
      <h2 className="text-xl font-bold">Valor de execução · {projectName}</h2>
      <p className="text-sm mt-2">O orçamento anterior é preservado. Os valores abaixo são específicos da execução.</p>
      {loading ? <p className="mt-4">Carregando...</p> : loadFailed ? <p role="alert" className="text-red-700">{error}</p> : <form onSubmit={save} className="space-y-4 mt-4">
        <fieldset disabled={!canEdit || saving} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <label>Valor solicitado (R$)<input aria-label="Valor solicitado" type="number" min="0" max="999999999.99" step="0.01" required value={values.requested} onChange={e => setValues({ ...values, requested: e.target.value })} className="block w-full border rounded p-2" /></label>
            <label>Contrapartida institucional (R$)<input aria-label="Contrapartida institucional" type="number" min="0" max="999999999.99" step="0.01" required value={values.contribution} onChange={e => setValues({ ...values, contribution: e.target.value })} className="block w-full border rounded p-2" /></label>
          </div>
          <p>Valor total de execução: <strong>{result ? money.format(result.totalCents / 100) : '—'}</strong></p>
          <h3 className="font-bold">Como serão investidos os recursos</h3>
          {categories.map((category, index) => <div key={category} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
            <label htmlFor={'execution-' + index}>{category}</label>
            <input id={'execution-' + index} type="number" min="0" max="100" step="0.01" required value={values.percentages[index]}
              onChange={e => setValues({ ...values, percentages: values.percentages.map((value, i) => i === index ? e.target.value : value) })} className="border rounded p-2" />
            <span>{result ? money.format(result.allocationCents[index] / 100) : '—'}</span>
          </div>)}
          <p>Total dos percentuais: {result ? asDecimal(result.totalBasisPoints) + '%' : '—'} (necessário: 100%)</p>
        </fieldset>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {notice && <p role="status" className="text-green-700">{notice}</p>}
        {canEdit && <button className="screen-primary" disabled={saving} type="submit">Salvar valor de execução</button>}
      </form>}
      <button type="button" className="mt-5 underline" onClick={onClose}>Fechar</button>
    </div>
  </div>;
}
