import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';
import { functions } from '../../config/firebase';

export interface InstitutionalProgram { id: string; name: string }

interface Props {
  programs: InstitutionalProgram[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
}

const manageProgram = (data: object) => httpsCallable(functions, 'manageInstitutionalProgram')(data);

export function InstitutionalPrograms({ programs, canCreate, canUpdate, canDelete, onClose }: Props) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await manageProgram({ action: editing ? 'update' : 'create', id: editing, name });
      setName('');
      setEditing(undefined);
      toast.success('Programa salvo.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar o programa.');
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!window.confirm('Excluir este programa?')) return;
    setBusy(true);
    try {
      await manageProgram({ action: 'delete', id });
      toast.success('Programa excluído.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível excluir o programa.');
    } finally { setBusy(false); }
  }

  return <div className="fixed inset-0 dialog-shade overflow-y-auto z-50" role="dialog" aria-modal="true" aria-label="Gerenciar programas">
    <div className="managed-dialog-surface relative top-5 mx-auto p-6 w-full max-w-xl bg-white rounded-md">
      <h2 className="text-xl font-bold mb-4">Gerenciar Programas</h2>
      {(canCreate || (editing && canUpdate)) && <form onSubmit={save} className="flex gap-2 mb-4">
        <input aria-label="Nome do programa" value={name} onChange={e => setName(e.target.value)} maxLength={120} required className="w-full border rounded p-2" />
        <button disabled={busy} type="submit" className="screen-primary">{editing ? 'Salvar' : 'Adicionar'}</button>
        {editing && <button type="button" onClick={() => { setEditing(undefined); setName(''); }}>Cancelar edição</button>}
      </form>}
      {programs.length === 0 && <p>Nenhum programa cadastrado.</p>}
      <ul className="space-y-2">{programs.map(program => <li key={program.id} className="flex flex-wrap items-center gap-3 border-b py-2">
        <span className="flex-1">{program.name}</span>
        {canUpdate && <button type="button" onClick={() => { setEditing(program.id); setName(program.name); }}>Editar</button>}
        {canDelete && <button type="button" disabled={busy} onClick={() => remove(program.id)}>Excluir</button>}
      </li>)}</ul>
      <button type="button" className="mt-5 underline" onClick={onClose}>Fechar</button>
    </div>
  </div>;
}
