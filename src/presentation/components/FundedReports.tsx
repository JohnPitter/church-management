import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';
import { ReportDownloads } from './ReportDownloads';
import { currency, Option, Scope } from './project-finance/contracts';

type Choice = Scope & Option;
interface Partner { id: string; email: string; scopes: Scope[] }
interface Indicator { label: string; value: number | null }
interface Article {
  title: string; type: string; description: string; reviewed: boolean; results: string; challenges: string; nextSteps: string;
  assessment: string; participants: number | null; source: string; hours: number | null; start: string; end: string;
}
interface Report {
  retention: number | null;
  comparison: { planned: number; remaining: number; plans: number; projects: number };
  registrations: { total: number; approved: number; pending: number };
  articles: Article[];
  pedagogy: Indicator[];
  absences: { total: number; value: number | null } | null;
  averages: Indicator[];
  breakdowns: { title: string; base: string; total: number | null; items: Indicator[] }[];
  profiles: { label: string; families: number | null; items: (Indicator & { unit: string })[] }[];
  metrics: { label: string; value: number }[];
  months: { month: string; requests: number; retained: number | null; exitRate: number | null; active: number; starts: number; ends: number }[];
  summary: { incomeCents: number; expenseCents: number; balanceCents: number };
}
const call = <T,>(data: object) => httpsCallable<object, T>(functions, 'fundedReports')(data);
const label = (item: Choice) => (item.type === 'program' ? 'Programa · ' : 'Projeto · ') + item.name;

export function PartnerAccess({ programs, projects }: { programs: Option[]; projects: Option[] }) {
  const options: Choice[] = [...programs.map(({ id, name }) => ({ id, name, type: 'program' as const })),
    ...projects.map(({ id, name }) => ({ id, name, type: 'project' as const }))];
  const [partners, setPartners] = useState<Partner[]>();
  async function consult() {
    try { setPartners((await call<{ partners: Partner[] }>({ action: 'partners' })).data.partners); }
    catch { setNotice('Falha ao carregar vínculos.'); }
  }
  const [email, setEmail] = useState('');
  const [key, setKey] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const scope = options.find(o => o.type + ':' + o.id === key);
  async function change(action: 'grant' | 'revoke') {
    if (!scope) return;
    setBusy(true);
    setNotice('');
    try {
      await call({ action, scope, email });
      setPartners(undefined);
      setNotice(action === 'grant' ? 'Acesso concedido.' : 'Acesso revogado.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível alterar o acesso.');
    } finally { setBusy(false); }
  }
  return <details className="rounded border p-4">
    <summary className="cursor-pointer font-semibold">Acesso de parceiros</summary>
    <p>Conceder acesso muda uma conta de membro para Parceiro IT. Um programa inclui todos os seus projetos vinculados.
      Revogar um vínculo mantém o perfil de parceiro e os demais vínculos.</p>
    <button type="button" className="underline" onClick={consult}>Consultar vínculos concedidos</button>
    {partners?.length === 0 && <p>Sem parceiros cadastrados.</p>}
    {partners?.map(p => <div key={p.id} className="break-words my-2">
      <strong>{p.email || 'Conta indisponível'}</strong>
      {!p.scopes.length && <span> · Sem vínculos</span>}
      {p.scopes.map(item => {
        const choice = options.find(o => o.type === item.type && o.id === item.id);
        return <button type="button" className="underline block" key={item.type + item.id} disabled={!p.email || !choice}
          onClick={() => { setEmail(p.email); setKey(item.type + ':' + item.id); setNotice(''); }}>
          {choice ? label(choice) : 'Vínculo indisponível'}
        </button>;
      })}
    </div>)}
    <fieldset disabled={busy} className="flex flex-wrap gap-3 items-end mt-3">
      <label>E-mail do parceiro<input type="email" className="block border rounded p-2" value={email} onChange={e => { setEmail(e.target.value); setNotice(''); }} /></label>
      <label>Financiamento<select className="block border rounded p-2" value={key} onChange={e => { setKey(e.target.value); setNotice(''); }}>
        <option value="">Selecione</option>
        {options.map(o => <option key={o.type + o.id} value={o.type + ':' + o.id}>{label(o)}</option>)}
      </select></label>
      <button type="button" className="screen-primary" disabled={!scope || !email} onClick={() => change('grant')}>Conceder acesso</button>
      <button type="button" className="underline" disabled={!scope || !email} onClick={() => change('revoke')}>Revogar acesso</button>
    </fieldset>
    {notice && <p role="status">{notice}</p>}
  </details>;
}

const omitted = 'Grupo pequeno, omitido por privacidade';
const pending = 'O detalhamento desta atividade aguarda revisão da equipe.';
const shown = (value: number | null) => value === null ? omitted : value.toLocaleString('pt-BR');
const absenceText = ({ total, value }: NonNullable<Report['absences']>) => value === null ? omitted : shown(value) + ' de ' + shown(total);
const day = (value: string) => value.split('-').reverse().join('/');
const period = ({ start, end }: Article) => !start ? 'Período não informado' : end && end !== start ? day(start) + ' a ' + day(end) : day(start);

function Bar({ label: name, value, max, text = shown(value) }: Indicator & { max: number; text?: string }) {
  return <label className="block">{name} · {text}
    {value !== null && <progress className="block w-full" value={value} max={Math.max(1, max)} />}</label>;
}

function compareProfiles(profiles: Report['profiles']) {
  const indicators = profiles.find(profile => profile.items.length)?.items || [];
  return indicators.map(({ label: name, unit }, index) => ({ name, unit, rows: profiles.map(profile => {
    const value = profile.items[index]?.value ?? null;
    const share = unit === 'famílias' && value !== null && profile.families ? Math.round(100 * value / profile.families) : null;
    return { label: profile.label, value: share ?? value, text: value === null ? omitted
      : unit === 'R$' ? currency(value * 100) : shown(value) + ' ' + unit + (share === null ? '' : ' (' + share + '%)') };
  }) }));
}

function exportRows(report: Report): [string, string | number][] {
  const { summary, months, metrics, absences } = report;
  const cell = (value: number | null) => value ?? omitted;
  return [
    ...[...metrics, ...report.averages].map<[string, string | number]>(m => [m.label, cell(m.value)]),
    ...report.breakdowns.flatMap<[string, string | number]>(group => group.items.length
      ? group.items.map<[string, string | number]>(item => [group.title + ' · ' + item.label, cell(item.value)]) : [[group.title, omitted]]),
    ...report.profiles.map<[string, string | number]>(p => ['Famílias por perfil · ' + p.label, cell(p.families)]),
    ...compareProfiles(report.profiles).flatMap(item => item.rows.map<[string, string]>(row => [item.name + ' · ' + row.label, row.text])),
    ...report.pedagogy.map<[string, string | number]>(m => [m.label, cell(m.value)]),
    ...(absences ? [['Participantes com três faltas consecutivas', absenceText(absences)] as [string, string]] : []),
    ['Inscrições', report.registrations.total], ['Permanência (%)', report.retention ?? 'Sem dados'],
    ['Planejado (R$)', report.comparison.planned / 100], ['Entradas (R$)', summary.incomeCents / 100],
    ['Saídas (R$)', summary.expenseCents / 100], ['Saldo (R$)', summary.balanceCents / 100],
    ...months.map<[string, string]>(m => [m.month, m.requests + ' inscrições, ' + m.starts + ' matrículas, ' + m.ends + ' desligamentos, permanência ' + (m.retained ?? '—') + '%, saída ' + (m.exitRate ?? '—') + '%']),
    ...report.articles.flatMap(a => ([['Atividade', a.title], ['Tipo', a.type], ['Objetivos e descrição', a.description], ['Período', period(a)],
      ['Horas realizadas', a.hours === null ? '' : String(a.hours)], [a.source, String(a.participants ?? '—')],
      ['Situação do detalhamento', a.reviewed ? '' : pending], ['Resultados', a.results], ['Desafios', a.challenges],
      ['Próximos passos', a.nextSteps], ['Síntese coletiva', a.assessment]] as [string, string][]).filter(([, value]) => value))
  ];
}

function ArticleReport({ article, max }: { article: Article; max: number }) {
  return <article className="border rounded p-3 space-y-2">
    <h3 className="font-bold">{article.title}</h3>
    <p>{[article.type, period(article), article.hours === null ? '' : article.hours.toLocaleString('pt-BR') + ' h'].filter(Boolean).join(' · ')}</p>
    {article.participants !== null && <Bar label={article.source} value={article.participants} max={max} />}
    {!article.reviewed && <p>{pending}</p>}
    {([['Objetivos e descrição', article.description], ['Resultados', article.results], ['Desafios', article.challenges],
      ['Próximos passos', article.nextSteps], ['Avaliação psicossocial coletiva', article.assessment]]).map(([title, text]) => text && <div key={title}>
      <h4 className="font-semibold">{title}</h4><p className="whitespace-pre-wrap">{text}</p></div>)}
  </article>;
}

function Results({ report, name }: { report: Report; name: string }) {
  const { summary, months, metrics } = report;
  return <section className="space-y-4">
    <header className="rounded-xl bg-teal-900 text-white p-5">
      <p className="text-sm uppercase tracking-wider">Instituto Transformar</p>
      <h2 className="text-2xl font-bold break-words">{name}</h2>
      <p>Impacto social e prestação de contas</p>
    </header>
    <ReportDownloads title={name} file="indicadores-it" rows={exportRows(report)} />
    {report.retention !== null && <label className="block">Matrículas que permanecem ativas · {report.retention}%
      <progress className="block w-full" value={report.retention} max={100} /></label>}
    {report.comparison.plans > 0 && <p>Planejado em {report.comparison.plans} de {report.comparison.projects} projetos · {currency(report.comparison.planned)}
      {' '}· Diferença após despesas · {currency(report.comparison.remaining)}</p>}
    <dl className="grid gap-4 sm:grid-cols-3">
      {metrics.map(m => <div key={m.label}><dt>{m.label}</dt><dd className="text-xl font-bold">{m.value.toLocaleString('pt-BR')}</dd></div>)}
      <div><dt>Entradas</dt><dd>{currency(summary.incomeCents)}</dd></div>
      <div><dt>Saídas</dt><dd>{currency(summary.expenseCents)}</dd></div>
      <div><dt>Saldo</dt><dd>{currency(summary.balanceCents)}</dd></div>
    </dl>
    <p>Inscrições pelo sistema · {report.registrations.total} no total, {report.registrations.approved} aprovadas e {report.registrations.pending} pendentes.
      As matrículas da ficha de assistido são contabilizadas separadamente.</p>
    <h3 className="font-bold">Comparação das famílias e dos participantes</h3>
    {!report.breakdowns.length && <p>Sem dados suficientes para comparar os perfis com privacidade.</p>}
    {report.averages.map(item => <p key={item.label}>{item.label} · {shown(item.value)}</p>)}
    <div className="grid gap-4 md:grid-cols-2">
      {report.breakdowns.map(group => <section key={group.title} className="border rounded p-3">
        <h4 className="font-semibold">{group.title}</h4>
        <p className="text-sm">{group.total === null ? omitted : 'Total · ' + shown(group.total) + ' ' + group.base}</p>
        {group.items.map(item => <Bar key={item.label} {...item} max={group.total || 0} />)}
      </section>)}
    </div>
    {!!report.profiles.length && <><h3 className="font-bold">Comparação entre perfis familiares</h3>
      <p>{report.profiles.map(p => p.label + ' · ' + (p.families === null ? omitted : p.families + ' famílias')).join(' | ')}</p></>}
    <div className="grid gap-4 md:grid-cols-2">
      {compareProfiles(report.profiles).map(item => <section key={item.name} className="border rounded p-3">
        <h4 className="font-semibold">{item.name}</h4>
        {item.rows.map(row => <Bar key={row.label} {...row} max={item.unit === 'famílias' ? 100 : Math.max(...item.rows.map(r => r.value || 0))} />)}
      </section>)}
    </div>
    <h3 className="font-bold">Frequência e engajamento</h3>
    {!report.pedagogy.length && <p>Sem registros coletivos suficientes nas chamadas vinculadas.</p>}
    {report.pedagogy.map(m => <Bar key={m.label} {...m} max={100} />)}
    {report.absences && <Bar label="Participantes com três faltas consecutivas" value={report.absences.value} max={report.absences.total}
      text={absenceText(report.absences)} />}
    {!!report.articles.length && <h3 className="font-bold">Distribuição por atividade</h3>}
    {report.articles.map((article, index) => <ArticleReport key={index} article={article}
      max={Math.max(...report.articles.map(a => a.participants || 0))} />)}
    <p className="text-sm">Contagens e complementos de 1 a 4 são omitidos, com outro recorte quando necessário para impedir a dedução. O histórico conta cada período de matrícula.</p>
    {!!months.length && <h3 className="font-bold">Evolução mensal das matrículas</h3>}
    <p>As taxas consideram as matrículas abertas no início do mês e as iniciadas nele. Desligamentos não indicam necessariamente abandono.</p>
    {months.map(m => <div className="border rounded p-2" key={m.month}>
      <strong>{m.month}</strong> · {m.requests} inscrições pelo sistema · {m.active} matrículas ativas no encerramento
      {m.retained !== null && <p>Permanência {m.retained}% · Saída {m.exitRate}%<progress className="block w-full" max={100} value={m.retained} /></p>}
    </div>)}
    {!!months.length && <table className="w-full text-left"><thead><tr><th>Mês</th><th>Matrículas</th><th>Desligamentos</th></tr></thead>
      <tbody>{months.map(m => <tr key={m.month}><td>{m.month}</td><td>{m.starts} <progress className="w-1/2" value={m.starts} max={Math.max(1, ...months.flatMap(row => [row.starts, row.ends]))} /></td>
        <td>{m.ends} <progress className="w-1/2" value={m.ends} max={Math.max(1, ...months.flatMap(row => [row.starts, row.ends]))} /></td></tr>)}</tbody></table>}
  </section>;
}

export function FundedReports() {
  const [options, setOptions] = useState<Choice[]>();
  const [selected, setSelected] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const scope = options?.[selected];
  useEffect(() => {
    let active = true;
    call<{ options: Choice[] }>({ action: 'list' }).then(({ data }) => {
      if (active) setOptions(data.options);
    }).catch(() => { if (active) setError('Falha ao consultar os vínculos.'); });
    return () => { active = false; };
  }, [version]);
  useEffect(() => {
    if (!scope) return;
    let active = true;
    call<Report>({ action: 'report', scope }).then(({ data }) => {
      if (active) setReport(data);
    }).catch(() => { if (active) setError('Relatório indisponível. Atualize seus vínculos.'); });
    return () => { active = false; };
  }, [scope]);
  return <section className="space-y-5">
    <button className="underline" onClick={() => { setReport(undefined); setOptions(undefined); setSelected(0); setError(''); setVersion(v => v + 1); }}>Atualizar vínculos</button>
    {options?.length === 0 && <p>Nenhum financiamento autorizado.</p>}
    {scope && <label> Financiamento<select className="block border rounded p-2" value={selected} onChange={e => {
      setReport(undefined); setError(''); setSelected(Number(e.target.value));
    }}>{options?.map((item, i) => <option key={item.type + item.id} value={i}>{label(item)}</option>)}</select></label>}
    {error ? <p role="alert">{error}</p> : report ? <Results report={report} name={scope ? label(scope) : ''} /> : options?.length !== 0 && <p>Carregando indicadores...</p>}
  </section>;
}
