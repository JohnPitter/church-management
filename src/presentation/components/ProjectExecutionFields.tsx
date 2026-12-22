import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';
import { currency } from './project-finance/contracts';

const categories = [
  ['Recursos Humanos', 'Remuneração de profissionais, técnicos, educadores, prestadores de serviços e demais colaboradores envolvidos na execução do projeto.'],
  ['Material de Consumo e Pedagógico', 'Aquisição de materiais de limpeza, expediente, materiais didáticos, pedagógicos e demais insumos utilizados na realização das atividades.'],
  ['Equipamentos e Bens Permanentes', 'Aquisição de equipamentos, mobiliários, utensílios e manutenção de equipamentos utilizados na execução do projeto.'],
  ['Alimentação', 'Aquisição de alimentos, lanches, refeições e insumos destinados à alimentação dos participantes e demais pessoas envolvidas nas atividades.'],
  ['Despesas Administrativas', 'Despesas relacionadas à manutenção e ao funcionamento da estrutura necessária à execução do projeto, incluindo energia elétrica, água, internet, telefone, contabilidade, tarifas bancárias, transporte, manutenção predial e serviços de terceiros.'],
  ['Despesas com Atividades e Eventos', 'Recursos destinados à realização de mostras culturais, encontros familiares, atividades externas, transporte dos participantes e aquisição de materiais estruturais necessários à realização dos eventos.']
];
export interface Execution {
  requestedCents: number; contributionCents: number; totalCents: number;
  basisPoints: number[]; totalBasisPoints: number; allocationCents: number[];
}
export interface ExecutionValues { requested: string; contribution: string; percentages: string[] }

export const asDecimal = (value: number) => (value / 100).toFixed(2);
export const executionCall = (data: object) =>
  httpsCallable<object, { execution: Execution | null }>(functions, 'projectExecution')(data);
export const emptyExecution = (value = ''): ExecutionValues => ({ requested: value, contribution: value, percentages: categories.map(() => value) });
export const filledExecution = ({ requested, contribution, percentages }: ExecutionValues): ExecutionValues =>
  ({ requested: requested || '0', contribution: contribution || '0', percentages: percentages.map(value => value || '0') });
export const isExecutionEmpty = ({ requested, contribution, percentages }: ExecutionValues) =>
  ![requested, contribution, ...percentages].some(value => Number(value));
export const isExecutionComplete = ({ percentages }: ExecutionValues) =>
  percentages.reduce((sum, value) => sum + Math.round(Number(value) * 100), 0) === 10000;

interface Props { values: ExecutionValues; onChange?: (values: ExecutionValues) => void; saved?: Execution | null; required?: boolean }

export function ProjectExecutionFields({ values, onChange, saved = null, required }: Props) {
  const [result, setResult] = useState<Execution | null>(saved);
  const [error, setError] = useState('');
  const editable = Boolean(onChange);
  const change = (patch: Partial<ExecutionValues>) => onChange?.({ ...values, ...patch });

  useEffect(() => {
    if (!editable) return;
    if (isExecutionEmpty(values)) { setResult(null); setError(''); return; }
    let active = true;
    const timeout = window.setTimeout(() => {
      executionCall({ action: 'preview', values: filledExecution(values) })
        .then(({ data }) => { if (active) { setResult(data.execution); setError(''); } })
        .catch(() => { if (active) { setResult(null); setError('Confira os valores e percentuais informados.'); } });
    }, 350);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [values, editable]);

  return <div className="space-y-4">
    <div className="grid sm:grid-cols-2 gap-4">
      <label>Valor solicitado (R$)<input aria-label="Valor solicitado" type="number" min="0" max="999999999.99" step="0.01" required={required} value={values.requested} onChange={e => change({ requested: e.target.value })} className="block w-full border rounded p-2" /></label>
      <label>Contrapartida institucional (R$)<input aria-label="Contrapartida institucional" type="number" min="0" max="999999999.99" step="0.01" required={required} value={values.contribution} onChange={e => change({ contribution: e.target.value })} className="block w-full border rounded p-2" /></label>
    </div>
    <p>Valor total de execução: <strong>{result ? currency(result.totalCents) : '—'}</strong></p>
    <h3 className="font-bold">Como serão investidos os recursos</h3>
    {categories.map(([name, description], index) => <div key={name} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
      <div className="sm:col-span-2">
        <p className="font-medium">{name}</p>
        <p id={'execution-help-' + index} className="text-sm text-gray-600">{description}</p>
      </div>
      <label className="text-sm">Percentual (%)
        <input type="number" min="0" max="100" step="0.01" required={required} value={values.percentages[index]}
          aria-label={'Percentual (%) de ' + name} aria-describedby={'execution-help-' + index}
          onChange={e => change({ percentages: values.percentages.map((value, i) => i === index ? e.target.value : value) })} className="block w-full border rounded p-2" />
      </label>
      <span>{result ? currency(result.allocationCents[index]) : '—'}</span>
    </div>)}
    <p>Total dos percentuais: {result ? asDecimal(result.totalBasisPoints) + '%' : '—'} (necessário: 100%)</p>
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>;
}
