import { loadAccess } from '../access';
import { https, logger, region } from 'firebase-functions/v1';
import { evaluationAccess } from './evaluationAccess';
import { EvaluationValidationError, validateEvaluation, validateReportFilter } from './evaluationDomain';
import { buildEvaluationReport } from './evaluationReport';
import { EvaluationRepository } from './evaluationRepository';
import { evaluationInstrument } from './instrument';
import { EvaluationWorkspace } from './contracts';

async function authorize(context: https.CallableContext) {
  const { uid, account: user, db, allowed, requireAction } = await loadAccess(context);
  const defaults = evaluationAccess({ role: user.role, status: user.status });
  requireAction('pedagogy', 'view', defaults.view);
  const access = {
    view: true,
    create: allowed('pedagogy', 'create', defaults.create),
    collective: user.role !== 'educator' || allowed('pedagogy', 'manage')
  };
  return { uid, user, access, repository: new EvaluationRepository(db) };
}

async function handle<T>(operation: () => Promise<T>): Promise<T> {
  try { return await operation(); }
  catch (error) {
    if (error instanceof https.HttpsError) throw error;
    if (error instanceof EvaluationValidationError) throw new https.HttpsError('invalid-argument', error.message);
    logger.error('Pedagogical evaluation failed', { error: error instanceof Error ? error.message : 'Unknown error' });
    throw new https.HttpsError('internal', 'Não foi possível concluir a avaliação. Tente novamente.');
  }
}

export const getDevelopmentEvaluationInstrument = region('southamerica-east1').https.onCall((_data, context) => handle(async () => {
  await authorize(context);
  return evaluationInstrument;
}));

export const getDevelopmentEvaluationWorkspace = region('southamerica-east1').https.onCall((data: unknown, context) => handle(async (): Promise<EvaluationWorkspace> => {
  const { uid, access, repository } = await authorize(context);
  const request = data as { organization?: unknown; section?: unknown } | null;
  if (!request || typeof request.organization !== 'string' || !['church', 'ong'].includes(request.organization)
    || typeof request.section !== 'string' || !['context', 'evaluation', 'applications'].includes(request.section)) {
    throw new EvaluationValidationError('Selecione uma organização e uma seção válidas');
  }
  const organization = request.organization as 'church' | 'ong';
  const section = request.section as 'context' | 'evaluation' | 'applications';
  if (section === 'evaluation' && !access.create) throw new https.HttpsError('permission-denied', 'Sem permissão para registrar avaliações');
  const records = section === 'context' ? [] : await repository.workspace({
    organization, section, educatorId: access.collective ? undefined : uid
  });
  return { access, instrument: evaluationInstrument, records };
}));

export const createDevelopmentEvaluation = region('southamerica-east1').https.onCall((data: unknown, context) => handle(async () => {
  const { uid, user, access, repository } = await authorize(context);
  if (!access.create) throw new https.HttpsError('permission-denied', 'Sem permissão para registrar avaliações');
  const request = validateEvaluation(data);
  return repository.create(request, { id: uid, name: user.displayName || 'Arte-educador', collective: access.collective });
}));

export const getDevelopmentEvaluationReport = region('southamerica-east1').https.onCall((data: unknown, context) => handle(async () => {
  const { uid, access, repository } = await authorize(context);
  const filter = validateReportFilter(data);
  const records = await repository.list(filter, access.collective ? undefined : uid);
  logger.info('Qualitative evaluation report accessed', { uid, organization: filter.organization, period: filter.period, cycle: filter.cycle });
  return buildEvaluationReport(records, filter);
}));
