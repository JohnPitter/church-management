import React, { useState } from 'react';
import { Category, currency, financeCall, FinanceTransaction, Scope } from './contracts';
import { FinanceTransactionForm } from './FinanceTransactionForm';

interface Props { scope: Scope; refresh: () => void }
interface Event {
  id: string; action: 'correct' | 'link' | 'reverse'; uid: string; at: string; reason: string;
  before: FinanceTransaction; after: Partial<FinanceTransaction>;
}

function Change({ scope, refresh, item, link }: Props & { item: FinanceTransaction; link?: boolean }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await financeCall({ action: link ? 'link' : 'reverse', id: item.id, revision: item.revision, scope, reason });
      refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível alterar o lançamento.'); }
    finally { setBusy(false); }
  }
  return <form className="flex flex-wrap gap-2 my-2" onSubmit={submit}>
    <label>{link ? 'Motivo do vínculo' : 'Motivo do estorno'}
      <input className="border block p-2" required maxLength={300} value={reason} onChange={e => setReason(e.target.value)} />
    </label>
    <button className="underline" disabled={busy}>{link ? 'Confirmar vínculo' : 'Confirmar estorno'}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function EntryTools({ item, categories, refresh }: { item: FinanceTransaction; categories: Category[]; refresh: () => void }) {
  const [mode, setMode] = useState('');
  const done = () => { setMode(''); refresh(); };
  return <>
    <button className="underline mr-4" onClick={() => setMode(mode === 'edit' ? '' : 'edit')}>Corrigir</button>
    <button className="underline" onClick={() => setMode(mode === 'reverse' ? '' : 'reverse')}>Estornar</button>
    {mode === 'edit' && <FinanceTransactionForm entry={item} categories={categories} scope={item.scope} onSaved={done} />}
    {mode === 'reverse' && <Change item={item} scope={item.scope} refresh={done} />}
  </>;
}

export function LedgerTools({ scope, refresh, canEdit }: Props & { canEdit: boolean }) {
  const [legacy, setLegacy] = useState<FinanceTransaction[]>();
  const [history, setHistory] = useState<Event[]>();
  const [error, setError] = useState('');
  async function load(action: string) {
    setError('');
    try {
      const { data } = await financeCall<{ transactions?: FinanceTransaction[]; events?: Event[] }>({ action, scope });
      setLegacy(data.transactions);
      setHistory(data.events);
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha ao consultar lançamentos.'); }
  }
  return <section className="space-y-2">
    {canEdit && <button className="underline mr-4" onClick={() => load('unlinked')}>Vincular lançamento antigo</button>}
    <button className="underline" onClick={() => load('history')}>Histórico de alterações deste vínculo</button>
    {legacy?.length === 0 && <p>Sem lançamentos aprovados disponíveis.</p>}
    {legacy?.map(item => <details key={item.id}><summary>{item.date} · {item.description} · {currency(item.amountCents)}</summary>
      <Change link item={item} scope={scope} refresh={() => { setLegacy(undefined); refresh(); }} />
    </details>)}
    {history?.length === 0 && <p>Sem alterações neste vínculo.</p>}
    {history?.map(event => <div className="border p-2 break-words" key={event.id}>
      <strong>{{ correct: 'Correção', reverse: 'Estorno', link: 'Vínculo' }[event.action]} · {event.reason}</strong>
      <p>{event.before.date} · {event.before.description} · {event.before.categoryName} · {currency(event.before.amountCents)}</p>
      {event.after.amountCents && <p>Após correção · {event.after.date} · {event.after.description} · {currency(event.after.amountCents)}</p>}
      <small>{new Date(event.at).toLocaleString('pt-BR')} · {event.uid}</small>
    </div>)}
    {error && <p role="alert">{error}</p>}
  </section>;
}
