import { FieldValue } from 'firebase-admin/firestore';
import { firestore } from 'firebase-admin';
import { https, logger, region } from 'firebase-functions/v1';
import { loadAccess } from './access';
import { DevelopmentEvaluation } from './pedagogy/contracts';
import { buildEvaluationReport } from './pedagogy/evaluationReport';
import { evaluationInstrument } from './pedagogy/instrument';

const reports = {
  assistidos: { module: 'assistidos_reports', collections: ['assistidos'] },
  ong: { module: 'ong_reports', collections: ['voluntarios', 'atividadesONG', 'doacoesONG'] },
  pedagogia_ong: { module: 'pedagogy_ong_reports', collections: ['pedagogicalGuidelines', 'classSessionRecords',
    'classRosters', 'classAttendanceRolls', 'guidelineApplications', 'developmentEvaluations', 'users'] },
  pedagogia_igreja: { module: 'pedagogy_church_reports', collections: ['pedagogicalGuidelines', 'classSessionRecords',
    'classRosters', 'classAttendanceRolls', 'guidelineApplications', 'developmentEvaluations', 'users'] }
} as const;

type ReportId = keyof typeof reports;
type RecordData = firestore.DocumentData;
type Metric = { label: string; value: number; format?: 'currency' | 'percent' };

const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const rows = (value: unknown): RecordData[] => Array.isArray(value) ? value : [];

function assistance(data: RecordData[]): Metric[] {
  const visits = data.flatMap(entry => rows(entry.atendimentos));
  const byType = new Map<string, number>();
  for (const entry of visits) {
    const type = typeof entry.tipo === 'string' && /^[a-z_]{1,45}$/.test(entry.tipo) ? entry.tipo : 'outros';
    byType.set(type, (byType.get(type) ?? 0) + 1);
  }
  return [
    { label: 'Total de assistidos', value: data.length },
    { label: 'Famílias cadastradas', value: data.filter(entry => rows(entry.familiares).length > 0).length },
    { label: 'Famílias com atendimento', value: data.filter(entry => rows(entry.familiares).length > 0 && rows(entry.atendimentos).length > 0).length },
    { label: 'Atendimentos registrados', value: visits.length },
    { label: 'Valor de doações nos atendimentos', value: visits.reduce((total, entry) => total + number(entry.valorDoacao), 0), format: 'currency' },
    ...[...byType.entries()].map(([type, value]) => ({ label: 'Atendimentos · ' + type.replace(/_/g, ' '), value }))
  ];
}

function ngo([volunteers, activities, donations]: RecordData[][]): Metric[] {
  const received = donations.filter(entry => entry.status === 'recebida');
  return [
    { label: 'Voluntários cadastrados', value: volunteers.length },
    { label: 'Voluntários ativos', value: volunteers.filter(entry => entry.status === 'ativo').length },
    { label: 'Atividades no calendário', value: activities.length },
    { label: 'Atividades concluídas', value: activities.filter(entry => entry.status === 'concluida').length },
    { label: 'Total arrecadado', value: received.reduce((total, entry) => total + number(entry.valor)
        + rows(entry.itens).reduce((sum, item) => sum + number(item.valorEstimado) * number(item.quantidade), 0), 0), format: 'currency' },
    { label: 'Doações em dinheiro', value: received.filter(entry => entry.tipo === 'dinheiro')
        .reduce((total, entry) => total + number(entry.valor), 0), format: 'currency' }
  ];
}

function developmentMetrics(evaluations: RecordData[], organization: 'church' | 'ong'): Metric[] {
  const records = evaluations.filter(record => typeof record.evaluationDate === 'string'
    && typeof record.createdAt === 'string' && typeof record.studentId === 'string'
    && typeof record.period === 'string' && /^20[0-9]{2}-[12]$/.test(record.period)
    && Number.isInteger(record.cycle) && record.answers) as DevelopmentEvaluation[];
  const latest = records.reduce<DevelopmentEvaluation | undefined>((best, item) =>
    !best || item.evaluationDate > best.evaluationDate ? item : best, undefined);
  if (!latest) return [];
  const { period, cycle } = latest;
  const report = buildEvaluationReport(records, { organization, period, cycle });
  return report.evolution.flatMap((item, index) => item.indices.idg === null ? [] : [{
    label: 'Desenvolvimento · ' + period + ' · Ciclo ' + cycle + ' · ' + evaluationInstrument.moments[index].label,
    value: item.indices.idg / 100,
    format: 'percent'
  }]);
}

function pedagogy(data: RecordData[][], organization: 'church' | 'ong'): Metric[] {
  const [guidelines, sessions, rosters, attendance, applications, evaluations] = data
    .map(entries => entries.filter(entry => (entry.organization ?? 'church') === organization));
  const educators = data[6].filter(entry => entry.role === 'educator' && entry.status === 'approved');
  const withSessions = new Set(sessions.map(entry => entry.educatorId));
  return [
    { label: 'Educadores sem registro de encontro', value: educators.filter(entry => !withSessions.has(entry.documentId)).length },
    { label: 'Diretrizes publicadas', value: guidelines.filter(entry => entry.status === 'published').length },
    { label: 'Encontros registrados', value: sessions.length },
    { label: 'Turmas cadastradas', value: rosters.length },
    { label: 'Chamadas registradas', value: attendance.length },
    { label: 'Aplicações registradas', value: applications.length },
    { label: 'Avaliações de desenvolvimento', value: evaluations.length },
    ...developmentMetrics(evaluations, organization)
  ];
}

const reportFields: Record<string, readonly string[]> = {
  assistidos: ['familiares', 'atendimentos'],
  voluntarios: ['status'],
  atividadesONG: ['status'],
  doacoesONG: ['status', 'tipo', 'valor', 'itens'],
  pedagogicalGuidelines: ['organization', 'status'],
  classSessionRecords: ['organization', 'educatorId'],
  classRosters: ['organization'],
  classAttendanceRolls: ['organization'],
  guidelineApplications: ['organization'],
  developmentEvaluations: ['organization', 'evaluationDate', 'createdAt', 'studentId', 'period', 'cycle', 'moment', 'answers'],
  users: []
};

type Summary = { updatedAt: string; sourceVersion: string; metrics: Metric[] };
const pendingReports = new Map<string, Promise<Summary>>();

function versionOf(timestamp?: firestore.Timestamp): string {
  return timestamp ? timestamp.seconds + ':' + timestamp.nanoseconds : 'initial';
}

async function calculateReport(db: firestore.Firestore, id: ReportId, sourceVersion: string): Promise<Summary> {
  const source = await Promise.all(reports[id].collections.map(async name => {
    const collection = db.collection(name);
    const query = name === 'users' ? collection.where('role', '==', 'educator').select('role', 'status')
      : collection.select(...reportFields[name]);
    const snapshot = await query.get();
    return snapshot.docs.map(doc => ({ ...doc.data(), documentId: doc.id }));
  }));
  const metrics = id === 'assistidos' ? assistance(source[0]) : id === 'ong' ? ngo(source)
    : pedagogy(source, id === 'pedagogia_ong' ? 'ong' : 'church');
  return { updatedAt: new Date().toISOString(), sourceVersion, metrics };
}

async function readSummary(db: firestore.Firestore, id: ReportId): Promise<Summary> {
  const versionRef = db.collection('partnerReportVersions').doc(id);
  const summaryRef = db.collection('partnerReportSummaries').doc(id);
  const [version, cached] = await db.getAll(versionRef, summaryRef);
  const sourceVersion = versionOf(version.get('changedAt'));
  const summary = cached.data() as Summary | undefined;
  if (summary?.sourceVersion === sourceVersion) return summary;

  const key = id + '/' + sourceVersion;
  const pending = pendingReports.get(key);
  if (pending) return pending;

  const calculation = calculateReport(db, id, sourceVersion).then(async result => {
    await db.runTransaction(async transaction => {
      const current = await transaction.get(versionRef);
      if (versionOf(current.get('changedAt')) === sourceVersion) transaction.set(summaryRef, result);
    });
    return result;
  });
  pendingReports.set(key, calculation);
  try {
    return await calculation;
  } finally {
    pendingReports.delete(key);
  }
}

export const getPartnerReport = region('southamerica-east1').https.onCall(async (data: unknown, context) => {
  const report = (data as { report?: unknown } | null)?.report;
  if (typeof report !== 'string' || !Object.prototype.hasOwnProperty.call(reports, report)) {
    throw new https.HttpsError('invalid-argument', 'Relatório inválido');
  }
  const id = report as ReportId;
  const access = await loadAccess(context);
  if (access.account.role === 'parceiro_it') throw new https.HttpsError('permission-denied', 'Consulte os financiamentos autorizados');
  const { module } = reports[id];
  access.requireAction(module, 'view', access.account.role === 'admin');
  try {
    return await readSummary(access.db, id);
  } catch (error) {
    logger.error('Partner report failed', { id, error });
    throw new https.HttpsError('internal', 'Não foi possível carregar os indicadores');
  }
});

const sourceCollections = [...new Set(Object.values(reports).flatMap(report => [...report.collections]))];

export const partnerReportUpdates = Object.fromEntries(sourceCollections.map(collection => [
  collection,
  region('southamerica-east1').firestore.document(collection + '/{id}').onWrite(async () => {
    const db = firestore();
    const batch = db.batch();
    for (const [id, report] of Object.entries(reports)) {
      if ((report.collections as readonly string[]).includes(collection)) {
        batch.set(db.collection('partnerReportVersions').doc(id), { changedAt: FieldValue.serverTimestamp() });
      }
    }
    await batch.commit();
  })
]));

