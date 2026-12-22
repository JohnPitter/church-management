import React, { useCallback, useEffect, useState } from 'react';
import { DocumentTarget, Evidence, evidenceCall } from './contracts';

function fileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result.split(',')[1] || '') : reject(new Error('Arquivo inválido.'));
    reader.readAsDataURL(file);
  });
}

interface Props { transactionId?: string; person?: { familyId: string; personId: string }; canUpload: boolean; onChanged?: () => void }

export function EvidencePanel({ transactionId, person, canUpload, onChanged }: Props) {
  const familyId = person?.familyId;
  const personId = person?.personId;
  const target = React.useMemo<DocumentTarget>(() => transactionId ? { transactionId }
    : { familyId: familyId || '', personId: personId || '' }, [transactionId, familyId, personId]);
  const noun = person ? 'documento' : 'comprovante';
  const [documents, setDocuments] = useState<Evidence[]>([]);
  const [policy, setPolicy] = useState<{ kinds: string[]; canDelete: boolean }>({ kinds: [], canDelete: false });
  const [kind, setKind] = useState('Outro');
  const [retainUntil, setRetainUntil] = useState('');
  const [replaces, setReplaces] = useState('');
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const result = await evidenceCall<{ documents: Evidence[]; kinds: string[]; canDelete: boolean }>(target, { action: 'list' });
    setPolicy(result.data);
    setDocuments(result.data.documents);
  }, [target]);
  useEffect(() => { load().catch(() => setError('Não foi possível carregar os arquivos.')); }, [load]);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!file) return;
    const form = event.currentTarget;
    setBusy(true); setError(''); setNotice('');
    try {
      const data = await fileAsBase64(file);
      await evidenceCall(target, { action: 'upload', replaces, kind, retainUntil, name: file.name, contentType: file.type, data });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível enviar o arquivo.'); setBusy(false); return;
    }
    setRetainUntil(''); setKind('Outro'); setFile(undefined); setReplaces(''); form.reset(); onChanged?.();
    try { await load(); setNotice('Arquivo anexado.'); }
    catch { setNotice('Arquivo anexado, mas a lista não pôde ser atualizada.'); }
    finally { setBusy(false); }
  }

  async function remove(item: Evidence) {
    const reason = window.prompt('Justifique a exclusão permanente de ' + item.name);
    if (!reason?.trim() || !window.confirm('Excluir definitivamente este arquivo?')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await evidenceCall(target, { action: 'delete', documentId: item.id, reason });
      setReplaces('');
      await load();
      setNotice('Documento excluído.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível excluir o arquivo.'); }
    finally { setBusy(false); }
  }

  async function download(document: Evidence) {
    setBusy(true); setError('');
    try {
      const result = await evidenceCall<{ name: string; contentType: string; data: string }>(target, { action: 'download', documentId: document.id });
      const bytes = Uint8Array.from(atob(result.data.data), character => character.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: result.data.contentType }));
      const link = window.document.createElement('a'); link.href = url; link.download = result.data.name; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível baixar o arquivo.'); }
    finally { setBusy(false); }
  }

  return <section aria-label={person ? 'Documentos individuais' : 'Comprovantes do lançamento'} className="rounded border p-3 mt-3 space-y-2">
    <h5 className="font-semibold">{person ? 'Documentos individuais' : 'Comprovantes'}</h5>
    <p className="text-sm">PDF, JPEG ou PNG, até 5 MB por arquivo.</p>
    {canUpload && <form onSubmit={upload} className="flex flex-wrap gap-2">
      {person && <>
        <label>Tipo de documento<select className="block border p-1" value={kind} onChange={e => setKind(e.target.value)}>
          {policy.kinds.map(k => <option key={k}>{k}</option>)}
        </select></label>
        <label>Impedir exclusão até<input className="block border p-1" type="date" value={retainUntil} onChange={e => setRetainUntil(e.target.value)} /></label>
      </>}
      {person && <label>Atualizar documento<select className="block border p-1" value={replaces} onChange={e => setReplaces(e.target.value)}>
        <option value="">Novo documento</option>
        {documents.filter(item => !item.previous).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      <label>Selecionar {noun}<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={event => setFile(event.target.files?.[0])} className="block" /></label>
      <button type="submit" disabled={busy || !file} className="screen-primary">Anexar</button>
    </form>}
    {!documents.length && <p>Nenhum {noun} anexado.</p>}
    <ul>{documents.map(document => <li key={document.id} className="mt-2">
      <button type="button" disabled={busy} className="underline" onClick={() => download(document)}>Baixar {document.name}</button>{document.previous && ' (versão anterior)'}
      {person && <span> · {document.kind}{document.retainUntil && ' · Guarda até ' + document.retainUntil}</span>}
      {person && policy.canDelete && <button type="button" className="ml-3 underline" disabled={busy} onClick={() => remove(document)}>Excluir {document.name}</button>}
    </li>)}</ul>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {notice && <p role="status" className="text-green-700">{notice}</p>}
  </section>;
}
