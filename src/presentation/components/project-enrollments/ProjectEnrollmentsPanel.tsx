import React, { useCallback, useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../../config/firebase';
import { useConfirmDialog } from '../ConfirmDialog';
import { Enrollment, IdentificationIssue, PersonDetails, PersonOption } from './contracts';
import { EnrollmentHistory } from './EnrollmentHistory';
import { EvidencePanel } from '../project-finance/EvidencePanel';
import { FamilyDetails } from './FamilyDetails';

const request = <T,>(data: Record<string, string>) => httpsCallable<Record<string, string>, T>(functions, 'projectEnrollments')(data);

export function ProjectEnrollmentsPanel({ projectId, canEdit, canRepair, onChanged }: { projectId: string; canEdit: boolean; canRepair: boolean; onChanged: () => void }) {
  const { confirm } = useConfirmDialog();
  const [search, setSearch] = useState('');
  const [people, setPeople] = useState<PersonOption[]>([]);
  const [issues, setIssues] = useState<IdentificationIssue[]>([]);
  const [page, setPage] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [searched, setSearched] = useState(false);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [details, setDetails] = useState<PersonDetails>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const result = await request<{ enrollments: Enrollment[] }>({ action: 'list', projectId });
    setEnrollments(result.data.enrollments);
  }, [projectId]);
  useEffect(() => { load().catch(() => setError('Não foi possível carregar as matrículas.')); }, [load]);

  async function searchPeople(event: React.FormEvent, next = 0) {
    setPage(next);
    event.preventDefault(); setBusy(true); setError(''); setNotice(''); setPeople([]); setIssues([]); setDetails(undefined); setSearched(false);
    try {
      const result = await request<{ people: PersonOption[]; issues: IdentificationIssue[]; truncated: boolean }>({ action: 'search', search, page: String(next) });
      setPeople(result.data.people); setIssues(result.data.issues || []); setTruncated(result.data.truncated); setSearched(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Erro ao buscar assistidos.'); }
    finally { setBusy(false); }
  }

  async function repair(familyId: string) {
    const next = page;
    setBusy(true); setError(''); setNotice('');
    try {
      await request({ action: 'repair', projectId, familyId });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível corrigir a ficha.');
      setBusy(false);
      return;
    }
    try {
      const result = await request<{ people: PersonOption[]; issues: IdentificationIssue[]; truncated: boolean }>({ action: 'search', search, page: String(next) });
      setPeople(result.data.people); setIssues(result.data.issues); setTruncated(result.data.truncated);
      setNotice('Identificações da família atualizadas.');
    } catch { setNotice('Identificações atualizadas, mas não foi possível atualizar a busca.'); }
    finally { setBusy(false); }
  }

  async function showDetails(person: PersonOption) {
    setBusy(true); setError(''); setDetails(undefined);
    try {
      const result = await request<PersonDetails>({ action: 'details', projectId, familyId: person.familyId, personId: person.personId });
      setDetails(result.data);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Erro ao carregar a ficha.'); }
    finally { setBusy(false); }
  }

  async function attendance(person: PersonOption, activityId: string, present: boolean) {
    setBusy(true); setError(''); setNotice('');
    try {
      await request({ action: present ? 'attend' : 'unmark', activityId, projectId, familyId: person.familyId, personId: person.personId });
      await showDetails(person);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha ao atualizar presença.'); }
    finally { setBusy(false); }
  }

  async function changeEnrollment(action: 'enroll' | 'withdraw', person: PersonOption) {
    if (action === 'withdraw' && !await confirm({ title: 'Desligar participante', message: `Desligar ${person.name} deste projeto?`, variant: 'warning' })) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await request({ action, projectId, familyId: person.familyId, personId: person.personId });
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível atualizar a matrícula.');
      setBusy(false);
      return;
    }
    const confirmation = action === 'enroll' ? 'Matrícula realizada.' : 'Participante desligado.';
    try {
      await load();
      if (details?.person.familyId === person.familyId && details.person.personId === person.personId) {
        const refreshed = await request<PersonDetails>({ action: 'details', projectId, familyId: person.familyId, personId: person.personId });
        setDetails(refreshed.data);
      }
      setNotice(confirmation);
    } catch {
      setNotice(`${confirmation} Não foi possível atualizar a lista; reabra a janela para consultá-la.`);
    } finally { setBusy(false); }
  }

  return <section aria-label="Matrículas de assistidos" className="mt-6 space-y-4 border-t pt-5">
    <h4 className="font-bold text-lg">Matrículas de assistidos</h4>
    <p>Matriculados ativos: {enrollments.filter(item => item.status === 'active').length}</p>
    {canEdit && <form onSubmit={event => searchPeople(event)} className="flex flex-wrap gap-2">
      <label className="flex-1 min-w-[200px]">Buscar Assistido
        <input value={search} onChange={event => { setSearch(event.target.value); setSearched(false); setPeople([]); setIssues([]); }} minLength={2} maxLength={120} required className="block w-full border rounded p-2" />
      </label>
      <button className="screen-primary self-end" type="submit" disabled={busy}>Buscar</button>
    </form>}
    {searched && !people.length && !issues.length && <p>Nenhuma pessoa encontrada.</p>}
    {searched && (truncated || page > 0) && <nav className="flex gap-3">
      <button disabled={busy || !page} onClick={e => searchPeople(e, page - 1)}>Anterior</button>
      Página {page + 1}
      <button disabled={busy || !truncated} onClick={e => searchPeople(e, page + 1)}>Próxima</button>
    </nav>}
    {people.length > 0 && <ul className="space-y-2">{people.map(person => <li key={`${person.familyId}:${person.personId}`}>
      <button type="button" className="underline" disabled={busy} onClick={() => showDetails(person)}>{person.name}{person.personId !== 'responsavel' && person.familyName ? ` — família ${person.familyName}` : ''}</button>
    </li>)}</ul>}
    {issues.length > 0 && <div className="rounded border border-amber-300 p-3">
      <p>Alguns familiares precisam de identificação individual antes da matrícula.</p>
      <ul>{issues.map((issue, index) => <li key={`${issue.familyId}:${index}`} className="mt-2">
        {issue.name} — família {issue.familyName}{' '}
        {canEdit && canRepair && <button type="button" disabled={busy} className="underline" onClick={() => repair(issue.familyId)}>Corrigir identificações</button>}
      </li>)}</ul>
      {!canRepair && <p>Solicite a atualização da ficha a quem pode editar assistidos.</p>}
    </div>}
    {details && <><FamilyDetails details={details} />
      {canEdit && details.options.length > 0 && <fieldset disabled={busy}>
        <legend>Participação em atividades concluídas</legend>
        {details.options.map(option => <label key={option.id} className="block">
          <input type="checkbox" checked={details.history.some(h => h.projectId === projectId && h.activities.some(a => a.id === option.id))}
            onChange={e => attendance(details.person, option.id, e.target.checked)} /> {option.name}
        </label>)}
      </fieldset>}
      <EvidencePanel key={JSON.stringify([details.person.familyId, details.person.personId])} person={details.person} canUpload={canRepair && !details.person.removed} />
      {canEdit && !details.person.removed && <button type="button" className="screen-primary" disabled={busy} onClick={() => changeEnrollment('enroll', details.person)}>Matricular participante</button>}
    </>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {notice && <p role="status" className="text-green-700">{notice}</p>}
    <EnrollmentHistory enrollments={enrollments} canEdit={canEdit} onDetails={showDetails} onWithdraw={person => changeEnrollment('withdraw', person)} />
  </section>;
}
