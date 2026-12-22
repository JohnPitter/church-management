import React, { useEffect, useState } from 'react';
import { Category, currency, financeCall, FinanceSummary, FinanceTransaction, Option, Scope, ScopeType } from './contracts';
import { LedgerTools } from './LedgerTools';
import { ReportDownloads } from '../ReportDownloads';
import { FinanceTransactionForm } from './FinanceTransactionForm';
import { FinanceTransactionList } from './FinanceTransactionList';

interface Props { programs: Option[]; projects: Option[]; canCreate: boolean; canUpload: boolean }
interface FinanceResult { comparison: { planned: number; remaining: number; plans: number; projects: number }; transactions: FinanceTransaction[]; reversed: FinanceTransaction[]; summary: FinanceSummary }

export function ProjectFinanceManager({ onClose, ...props }: Props & { onClose: () => void }) {
  return <div className="fixed inset-0 dialog-shade overflow-y-auto z-50" role="dialog" aria-modal="true" aria-label="Gestor Financeiro">
    <div className="managed-dialog-surface relative top-5 mx-auto p-6 w-full max-w-5xl bg-white rounded-md space-y-4">
      <h2 className="text-xl font-bold">Gestor Financeiro</h2>
      <ProjectFinanceWorkspace {...props} />
      <button type="button" className="underline" onClick={onClose}>Fechar</button>
    </div>
  </div>;
}

export function ProjectFinanceWorkspace({ programs, projects, canCreate, canUpload }: Props) {
  const [type, setType] = useState<ScopeType>('program');
  const [id, setId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; data: FinanceResult }>();
  const [error, setError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const scope: Scope = { type, id };
  const name = (type === 'program' ? programs : projects).find(o => o.id === id)?.name || '';
  const key = JSON.stringify([type, id, start, end, filterType, filterCategory]);

  useEffect(() => {
    let active = true;
    financeCall<{ categories: Category[] }>({ action: 'categories' }).then(({ data }) => { if (active) setCategories(data.categories); })
      .catch(() => { if (active) setCategoryError('Não foi possível carregar as categorias financeiras.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    financeCall<FinanceResult>({ action: 'list', scope: { type, id }, start, end, filterType, filterCategory })
      .then(({ data }) => { if (active) { setResult({ key, data }); setError(''); } })
      .catch(reason => { if (active) { setResult(undefined); setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os lançamentos.'); } });
    return () => { active = false; };
  }, [type, id, start, end, filterType, filterCategory, key, version]);

  const refresh = () => setVersion(value => value + 1);
  const current = result?.key === key ? result.data : undefined;
  return <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <label>Ambiente<select value={type} onChange={event => { setType(event.target.value as ScopeType); setId(''); }} className="block w-full border rounded p-2">
          <option value="program">Programa</option><option value="project">Projeto</option>
        </select></label>
        <label>{type === 'program' ? 'Programa' : 'Projeto'}<select value={id} onChange={event => setId(event.target.value)} className="block w-full border rounded p-2">
          <option value="">Selecione</option>{(type === 'program' ? programs : projects).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
      </div>
      {id && <>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label>De<input type="date" value={start} onChange={event => setStart(event.target.value)} className="block w-full border rounded p-2" /></label>
          <label>Até<input type="date" value={end} onChange={event => setEnd(event.target.value)} className="block w-full border rounded p-2" /></label>
          <label>Filtrar tipo<select value={filterType} onChange={event => setFilterType(event.target.value)} className="block w-full border rounded p-2">
            <option value="">Todos</option><option value="income">Entrada</option><option value="expense">Saída</option>
          </select></label>
          <label>Filtrar categoria<select value={filterCategory} onChange={event => setFilterCategory(event.target.value)} className="block w-full border rounded p-2">
            <option value="">Todas</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
        </div>
        {current && <p className="text-sm text-gray-600">Valores conforme o período e os filtros selecionados.</p>}
        {current && <dl className="grid sm:grid-cols-3 gap-3">{[
          ['Entrada', current.summary.incomeCents], ['Saída', current.summary.expenseCents], ['Saldo', current.summary.balanceCents]
        ].map(([label, value]) => <div key={label} className="rounded border p-3"><dt>{label}</dt><dd className="font-bold">{currency(value as number)}</dd></div>)}</dl>}
        {!current && !error && <p>Carregando lançamentos...</p>}
        {current && <section className="space-y-2 rounded border p-3">
          <h3 className="font-semibold">Prestação de contas · {name}</h3>
          <p>Planejamento integral de {current.comparison.plans} de {current.comparison.projects} projetos · {currency(current.comparison.planned)}</p>
          {current.comparison.plans > 0 && <p>Planejado menos saídas filtradas · {currency(current.comparison.remaining)}</p>}
          <ReportDownloads title={'Prestação de contas · ' + name} file="prestacao-de-contas" rows={[
            ['Período', (start || 'Início') + ' a ' + (end || 'sem limite final')],
            ['Tipo', filterType === 'income' ? 'Entrada' : filterType === 'expense' ? 'Saída' : 'Todos'], ['Categoria', categories.find(c => c.id === filterCategory)?.name || 'Todas'],
            ['Planejamento integral (R$)', current.comparison.planned / 100],
            ['Entradas (R$)', current.summary.incomeCents / 100], ['Saídas (R$)', current.summary.expenseCents / 100],
            ['Saldo (R$)', current.summary.balanceCents / 100],
            ...current.transactions.map<[string, number]>(t => [[t.date, t.description, t.categoryName, t.type === 'income' ? 'Entrada' : 'Saída',
              t.evidenceCount + ' comprovantes'].join(' · '), t.amountCents / 100])
          ]} />
          <LedgerTools key={key + version} scope={scope} canEdit={canUpload} refresh={refresh} />
        </section>}
        {canCreate && <FinanceTransactionForm key={`${type}:${id}`} scope={scope} categories={categories} onSaved={refresh} />}
        {current && <FinanceTransactionList categories={categories} transactions={[...current.transactions, ...current.reversed]} programs={programs} projects={projects} canUpload={canUpload} onChanged={refresh} />}
      </>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {categoryError && <p role="alert" className="text-red-700">{categoryError}</p>}
  </div>;
}
