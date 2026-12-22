import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';

interface Option { id: string; name: string }
interface Article extends Option { followGroup?: boolean; title: string; description: string; results: string; challenges: string; nextSteps: string;
  assessment: string; classGroups: string[]; rollIds: string[] }
interface Choices { alerts: string[]; assessment?: string; activities: Article[]; rolls: Option[] }
const request = httpsCallable<object, Choices>(functions, 'activityPublication');

export function ActivityPublication() {
  const [choices, setChoices] = useState<Choices>();
  const [draft, setDraft] = useState<Article>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(action: 'choices' | 'publish' | 'remove' | 'synthesis') {
    setBusy(true);
    setNotice('');
    try {
      const { data } = await request({ action, activityId: draft?.id, followGroup: draft?.followGroup, title: draft?.title, description: draft?.description,
        results: draft?.results, challenges: draft?.challenges, nextSteps: draft?.nextSteps, assessment: draft?.assessment, rollIds: draft?.rollIds });
      if (action === 'synthesis' && draft) {
        setDraft({ ...draft, assessment: data.assessment || '' });
        return;
      }
      if (action === 'choices') setChoices(data);
      else {
        setNotice(action === 'publish' ? 'Relatório publicado.' : 'Publicação retirada.');
        setChoices(undefined);
      }
      setDraft(undefined);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Falha na operação.'); }
    finally { setBusy(false); }
  }
  return <details className="border rounded p-4">
    <summary className="font-semibold cursor-pointer">Relatórios de atividades para parceiros</summary>
    <fieldset disabled={busy} className="space-y-3 mt-3">
      <button type="button" className="underline" onClick={() => run('choices')}>Carregar atividades concluídas</button>
      {!!choices?.alerts.length && <aside className="p-3 border rounded">
        <strong>Baixa frequência · verificar risco de afastamento</strong>
        {choices.alerts.map((alert, i) => <p key={i}>{alert}</p>)}
      </aside>}
      {choices && <label className="block">Atividade vinculada<select className="block border p-2" value={draft?.id || ''}
        onChange={e => setDraft(choices.activities.find(a => a.id === e.target.value))}>
        <option value="">Selecione</option>
        {choices.activities.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select></label>}
      {draft && <form key={draft.id} className="space-y-3" onSubmit={e => { e.preventDefault(); run('publish'); }}>
        <p>Nome, descrição, resultados, desafios e próximos passos vêm do registro interno e só chegam aos parceiros depois desta revisão.
          Remova nomes, contatos e informações individuais. Confira as chamadas antes de compartilhar os indicadores com os financiadores.</p>
        <label className="block">Título público<input className="block border w-full p-2" required maxLength={160} value={draft.title}
          onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
        <label className="block">Objetivos e descrição para parceiros<textarea className="block border w-full p-2" maxLength={4000} value={draft.description}
          onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
        <label className="block">Resultados para parceiros<textarea className="block border w-full p-2" required maxLength={4000} value={draft.results}
          onChange={e => setDraft({ ...draft, results: e.target.value })} /></label>
        <label className="block">Desafios para parceiros<textarea className="block border w-full p-2" maxLength={4000} value={draft.challenges}
          onChange={e => setDraft({ ...draft, challenges: e.target.value })} /></label>
        <label className="block">Próximos passos para parceiros<textarea className="block border w-full p-2" maxLength={4000} value={draft.nextSteps}
          onChange={e => setDraft({ ...draft, nextSteps: e.target.value })} /></label>
        <button type="button" className="underline" disabled={!draft.rollIds.length} onClick={() => run('synthesis')}>Gerar síntese das avaliações</button>
        <label className="block">Síntese psicossocial coletiva<textarea className="block border w-full p-2" maxLength={2000} value={draft.assessment}
          onChange={e => setDraft({ ...draft, assessment: e.target.value })} /></label>
        {!!draft.classGroups.length && <p>Turmas da atividade · {draft.classGroups.join(', ')}. As chamadas delas no período já são contadas automaticamente.</p>}
        <p>Chamadas da turma com o mesmo nome e período da atividade são pré-selecionadas quando o vínculo é único. Confira a seleção.</p>
        <label className="block">Chamadas da ONG<select multiple className="block border w-full p-2" value={draft.rollIds}
          onChange={e => setDraft({ ...draft, rollIds: Array.from(e.target.selectedOptions, item => item.value) })}>
          {choices?.rolls.map(roll => <option key={roll.id} value={roll.id}>{roll.name}</option>)}
        </select></label>
        <label className="block"><input type="checkbox" checked={!!draft.followGroup} onChange={e => setDraft({ ...draft, followGroup: e.target.checked })} />
          Incluir automaticamente todas as chamadas da ONG das turmas selecionadas no período da atividade. Confirme que os nomes das turmas são exclusivos.
        </label>
        <label className="block"><input required type="checkbox" /> Revisei o conteúdo e os vínculos para compartilhamento.</label>
        <button type="submit" className="screen-primary">Publicar relatório</button>
        <button type="button" className="ml-4 underline" onClick={() => run('remove')}>Retirar publicação</button>
      </form>}
    </fieldset>
    {notice && <p role="status">{notice}</p>}
  </details>;
}
