import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';
import { Option } from './project-finance/contracts';

type Item = { id: string; revision: string; label: string };
const request = httpsCallable<object, { items: Item[]; count: number }>(functions, 'bulkLinks');

export function BulkLinks({ programs, projects }: { programs: Option[]; projects: Option[] }) {
  const [kind, setKind] = useState('projects');
  const [items, setItems] = useState<Item[]>([]);
  const [selected, select] = useState<Item[]>([]);
  const [key, setKey] = useState('');
  const [search, filter] = useState('');
  const [reason, justify] = useState('');
  const [notice, notify] = useState('');
  const [busy, wait] = useState(false);
  const [preview, review] = useState(false);
  const options = [...programs.map(p => ({ ...p, type: 'program', label: 'Programa · ' + p.name })),
    ...(kind === 'projects' ? [] : projects.map(p => ({ ...p, type: 'project', label: 'Projeto · ' + p.name })))];
  const target = options.find(o => o.type + ':' + o.id === key);
  const visible = items.filter(i => i.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  async function run(action: 'list' | 'apply') {
    wait(true); notify('');
    try {
      const { data } = await request({ action, kind, reason, items: selected.map(({ id, revision }) => ({ id, revision })),
        scope: target && { type: target.type, id: target.id } });
      setItems(data.items || []); select([]); filter(''); justify(''); review(false);
      if (action === 'apply') notify(data.count + ' vínculo(s) aplicado(s). Atualize as consultas abertas.');
      else if (!data.items.length) notify('Nenhum registro disponível.');
    } catch (error) { notify(error instanceof Error ? error.message : 'Falha ao vincular.'); review(false); }
    finally { wait(false); }
  }
  return <details className="border rounded p-4">
    <summary className="cursor-pointer font-semibold">Vinculação em lote de registros antigos</summary>
    <fieldset className="space-y-3 mt-3" disabled={busy}>
      {!preview ? <>
        <label className="block">Origem do lote<select className="block border p-2 w-full" value={kind} onChange={e => {
          setKind(e.target.value); setItems([]); select([]); setKey(''); notify('');
        }}>
          <option value="projects">Projetos</option><option value="activities">Atividades</option><option value="finance">Lançamentos aprovados</option>
        </select></label>
        <button className="underline" onClick={() => run('list')}>Carregar sem vínculo</button>
        {!!items.length && <>
          <label className="block">Destino do lote<select className="block w-full border p-2" value={key} onChange={e => setKey(e.target.value)}>
            <option value="">Selecione</option>
            {options.map(o => <option key={o.type + o.id} value={o.type + ':' + o.id}>{o.label}</option>)}
          </select></label>
          <input aria-label="Filtrar lote" placeholder="Filtrar lote" className="block border p-2" value={search} onChange={e => filter(e.target.value)} />
          <button className="underline mr-4" onClick={() => select(visible.slice(0, 200))}>Selecionar até 200 da busca</button>
          <button className="underline" onClick={() => select([])}>Limpar seleção</button>
          <div className="max-h-64 overflow-auto">{visible.map(item => <label key={item.id} className="block py-1">
            <input type="checkbox" checked={selected.includes(item)} onChange={e => select(e.target.checked ? [...selected, item] : selected.filter(i => i !== item))} /> {item.label} · {item.id}
          </label>)}</div>
          <label className="block">Justificativa do lote<input className="block border p-2 w-full" maxLength={300} value={reason} onChange={e => justify(e.target.value)} /></label>
          <button className="screen-primary" disabled={!target || !selected.length || !reason.trim()} onClick={() => review(true)}>Revisar lote ({selected.length})</button>
        </>}
      </> : <>
        <p>{selected.length} registro(s) para {target?.label} · {reason}</p>
        <p>Os indicadores dos parceiros autorizados passarão a incluir estes registros.</p>
        <ul>{selected.map(i => <li key={i.id}>{i.label} · {i.id}</li>)}</ul>
        <button className="underline mr-4" onClick={() => review(false)}>Voltar</button>
        <button className="screen-primary" disabled={!target} onClick={() => run('apply')}>Confirmar vinculação</button>
      </>}
    </fieldset>
    {notice && <p role="status">{notice}</p>}
  </details>;
}
