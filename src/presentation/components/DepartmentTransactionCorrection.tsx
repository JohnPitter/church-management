import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';
import { DepartmentTransaction } from '@modules/church-management/departments/domain/entities/Department';

export type CorrectionSelection = { transaction: DepartmentTransaction; action: 'edit' | 'cancel' };
type Props = CorrectionSelection & { onClose: () => void; onCorrected: () => void };

export function DepartmentTransactionCorrection({ transaction, action, onClose, onCorrected }: Props) {
  const [amount, setAmount] = useState(String(transaction.amount));
  const [description, setDescription] = useState(transaction.description);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const editing = action === 'edit';

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await httpsCallable(functions, 'correctDepartmentTransaction')({
        id: transaction.id, version: transaction.updatedAt.getTime(), reason,
        ...(editing ? { amount: Number(amount), description } : {})
      });
      onCorrected();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível corrigir o lançamento.');
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mb-4 space-y-3 rounded border bg-gray-50 p-4">
    <h3 className="font-semibold">{editing ? 'Editar lançamento' : 'Excluir do saldo'}</h3>
    {!editing && <p className="text-sm">O lançamento será cancelado e continuará visível no histórico.</p>}
    {editing && <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1">Valor
        <input className="rounded border p-2" type="number" min="0.01" step="0.01"
          value={amount} onChange={event => setAmount(event.target.value)} required />
      </label>
      <label className="grid gap-1">Descrição
        <input className="rounded border p-2" value={description} maxLength={250}
          onChange={event => setDescription(event.target.value)} required />
      </label>
    </div>}
    <label className="grid gap-1">Motivo da correção
      <input className="rounded border p-2" value={reason} maxLength={300}
        onChange={event => setReason(event.target.value)} required />
    </label>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-3">
      <button type="submit" disabled={busy || !reason.trim()} className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-60">
        {editing ? 'Salvar correção' : 'Confirmar exclusão'}
      </button>
      <button type="button" onClick={onClose} disabled={busy} className="rounded border px-4 py-2">Voltar</button>
    </div>
  </form>;
}

