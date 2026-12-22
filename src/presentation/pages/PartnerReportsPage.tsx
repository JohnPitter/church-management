import { useAuth } from '../contexts/AuthContext';
import { FundedReports } from '../components/FundedReports';
import { LoadingState } from '../components/common/LoadingState';
import React, { useEffect, useState } from 'react';
import { CalendarDays, ChartNoAxesCombined, CircleCheck, HandHeart, Heart, House, RefreshCw, UserCheck, Users } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../../config/firebase';
import { indicatorReports, useReportAccess } from '../hooks/useReportAccess';
import PageShell from '../components/common/PageShell';

type ReportId = typeof indicatorReports[number]['id'];
type Summary = { updatedAt: string; sourceVersion: string; metrics: Array<{ label: string; value: number; format?: 'currency' | 'percent' }> };
const getSummary = (id: ReportId) =>
  httpsCallable<{ report: ReportId }, Summary>(functions, 'getPartnerReport')({ report: id });
const quantity = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function Indicators({ id }: { id: ReportId }) {
  const [summary, setSummary] = useState<Summary>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let sourceVersion: string | undefined;
    let requestedVersion: string | undefined;
    let servedVersion: string | undefined;
    let loading = false;

    const refresh = () => {
      loading = true;
      requestedVersion = sourceVersion;
      getSummary(id).then(({ data }) => {
        if (!active) return;
        servedVersion = data.sourceVersion;
        setSummary(data);
        setError('');
        loading = false;
        if (sourceVersion !== undefined && sourceVersion !== requestedVersion
          && sourceVersion !== data.sourceVersion) refresh();
      }).catch(() => {
        if (!active) return;
        loading = false;
        setError('Não foi possível consultar os indicadores.');
      });
    };

    refresh();
    const unsubscribe = onSnapshot(doc(db, 'partnerReportVersions', id), { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.fromCache) return;
      const timestamp = snapshot.get('changedAt');
      const version = timestamp ? timestamp.seconds + ':' + timestamp.nanoseconds : 'initial';
      if (version === sourceVersion) return;
      sourceVersion = version;
      if (!loading && version !== servedVersion) refresh();
    }, () => {
      active = false;
      setSummary(undefined);
      setError('A atualização dos indicadores foi interrompida.');
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [id, retry]);

  if (error) return <div role="alert" className="py-6">{error}{' '}
    <button className="underline text-blue-700" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>
  </div>;
  if (!summary) return <LoadingState label="Carregando indicadores…" />;

  return <ReportSummary summary={summary} />;
}

const metricIcons: Record<string, typeof Users> = {
  'Total de assistidos': Users,
  'Famílias cadastradas': House,
  'Famílias com atendimento': HandHeart,
  'Atendimentos registrados': HandHeart,
  'Voluntários cadastrados': Users,
  'Voluntários ativos': UserCheck,
  'Atividades no calendário': CalendarDays,
  'Atividades concluídas': CircleCheck
};

function ReportMetric({ metric }: { metric: Summary['metrics'][number] }) {
  const Icon = metricIcons[metric.label] ?? (metric.format === 'currency' ? Heart : ChartNoAxesCombined);
  const formatter = metric.format === 'currency' ? currency : metric.format === 'percent' ? percent : quantity;
  return <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4">
    <span className="modern-icon metric-icon mb-3"><Icon size={21} aria-hidden="true" /></span>
    <dt className="text-sm text-gray-600">{metric.label}</dt>
    <dd className="mt-1 break-words text-xl font-extrabold sm:text-2xl">{formatter.format(metric.value)}</dd>
  </div>;
}

function ReportSummary({ summary }: { summary: Summary }) {
  const visits = summary.metrics.filter(metric => metric.label.startsWith('Atendimentos · '));
  const main = summary.metrics.filter(metric => !visits.includes(metric));
  const largest = Math.max(1, ...visits.map(metric => metric.value));
  return <>
    <p className="flex items-center gap-2 my-4 text-sm text-teal-800" role="status">
      <RefreshCw size={15} aria-hidden="true" />
      Atualizado em {new Date(summary.updatedAt).toLocaleString('pt-BR')}
    </p>
    <dl className="grid modern-metrics gap-3">
      {main.map(metric => <ReportMetric key={metric.label} metric={metric} />)}
    </dl>
    {visits.length > 0 && <section className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="font-bold text-lg">Atendimentos por tipo</h2>
      <dl className="mt-4 space-y-4">
        {visits.map(metric => <div key={metric.label}>
          <div className="flex items-baseline justify-between gap-3">
            <dt>{metric.label.replace('Atendimentos · ', '')}</dt>
            <dd className="font-semibold">{quantity.format(metric.value)}</dd>
          </div>
          <div className="mt-2 h-2 rounded-full bg-teal-50" aria-hidden="true">
            <div className="h-full rounded-full bg-teal-700" style={{ width: (metric.value / largest * 100) + '%' }} />
          </div>
        </div>)}
      </dl>
    </section>}
  </>;
}

export default function PartnerReportsPage() {
  const { currentUser } = useAuth();
  const available = useReportAccess();
  const [selected, setSelected] = useState<ReportId>();
  const report = available.find(item => item.id === selected) ?? available[0];

  if (String(currentUser?.role) === 'parceiro_it') return <PageShell title="Indicadores" subtitle="Instituto Transformar"><FundedReports /></PageShell>;
  return <PageShell title="Indicadores"  subtitle="Relatórios disponíveis para seu perfil">
    {!report ? <p>Seu perfil não tem acesso aos indicadores.</p> : <>
      <div role="group" aria-label="Relatório" className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {available.map(item => <button key={item.id} type="button" aria-pressed={report.id === item.id}
          className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold ${report.id === item.id ? 'bg-teal-100 text-teal-900' : 'text-gray-700 hover:bg-teal-50'}`}
          onClick={() => setSelected(item.id)}>{item.title}</button>)}
      </div>
      <Indicators key={report.id} id={report.id} />
    </>}
  </PageShell>;
}
