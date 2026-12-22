import React, { useState } from 'react';
import { todayLocalString } from '../../../utils/dateUtils';
import { Category, financeCall, FinanceTransaction, Scope } from './contracts';

interface Props { entry?: FinanceTransaction; scope: Scope; categories: Category[]; onSaved: () => void }

export function FinanceTransactionForm({ scope, categories, onSaved, entry }: Props) {
  const attempt = React.useRef<{ payload: string; id: string } | undefined>(undefined);
  const [type, setType] = useState<'income' | 'expense'>(entry?.type || 'income');
  const [categoryId, setCategoryId] = useState(entry?.categoryId || '');
  const [date, setDate] = useState(entry?.date || todayLocalString());
  const [description, setDescription] = useState(entry?.description || '');
  const [amount, setAmount] = useState(entry ? (entry.amountCents / 100).toFixed(2) : '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const request = { action: entry ? 'correct' : 'create', id: entry?.id, revision: entry?.revision, reason, scope, date, type, categoryId, description, amount };
      const payload = JSON.stringify(request);
      if (attempt.current?.payload !== payload) attempt.current = { payload, id: crypto.randomUUID() };
      await financeCall({ ...request, requestId: attempt.current.id });
      attempt.current = undefined;
      setDescription(''); setAmount(''); setNotice('Lançamento registrado.'); onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível registrar o lançamento.'); }
    finally { setBusy(false); }
  }

  return <form onSubmit={save} className="rounded border p-4 space-y-3">
    <h4 className="font-bold">{entry ? 'Corrigir lançamento' : 'Novo lançamento'}</h4>
    {entry && <label>Motivo da correção<input required className="block border p-2 w-full" maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label>}
    <div className="grid sm:grid-cols-2 gap-3">
      <label>Data<input type="date" required value={date} onChange={event => setDate(event.target.value)} className="block w-full border rounded p-2" /></label>
      <label>Tipo<select value={type} onChange={event => { setType(event.target.value as 'income' | 'expense'); setCategoryId(''); }} className="block w-full border rounded p-2">
        <option value="income">Entrada</option><option value="expense">Saída</option>
      </select></label>
      <label>Categoria<select required value={categoryId} onChange={event => setCategoryId(event.target.value)} className="block w-full border rounded p-2">
        <option value="">Selecione</option>{categories.filter(category => category.type === type).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select></label>
      <label>Valor (R$)<input type="number" min="0.01" max="999999999.99" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} className="block w-full border rounded p-2" /></label>
    </div>
    <label className="block">Descrição<input required maxLength={300} value={description} onChange={event => setDescription(event.target.value)} className="block w-full border rounded p-2" /></label>
    {!categories.some(category => category.type === type) && <p>Cadastre uma categoria deste tipo no financeiro da ONG.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {notice && <p role="status" className="text-green-700">{notice}</p>}
    <button type="submit" className="screen-primary" disabled={busy}>{entry ? 'Salvar correção' : 'Registrar lançamento'}</button>
  </form>;
}
