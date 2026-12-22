import { firestore } from 'firebase-admin';
import { https, logger } from 'firebase-functions/v1';

export interface ModuleGrant { module: string; actions: string[] }

export const builtInRoles = ['admin', 'secretary', 'professional', 'leader', 'member', 'finance',
  'pedagogical_coordinator', 'educator'];

interface Account {
  role: string;
  status: string;
  displayName?: string;
  customPermissions?: { granted?: ModuleGrant[]; revoked?: ModuleGrant[] };
}

export async function loadAccess(context: https.CallableContext) {
  if (!context.auth) throw new https.HttpsError('unauthenticated', 'Entre no sistema para continuar');
  const uid = context.auth.uid;
  const db = firestore();
  const account = (await db.collection('users').doc(uid).get()).data() as Account | undefined;
  if (!account || account.status !== 'approved') {
    throw new https.HttpsError('permission-denied', 'Conta sem acesso ao sistema');
  }
  const builtIn = builtInRoles.includes(account.role);
  const role = (await db.collection(builtIn ? 'rolePermissions' : 'customRoles').doc(account.role).get()).data();
  const modules = (builtIn || role?.isActive === true ? role?.modules : []) as ModuleGrant[] | undefined;

  function allowed(module: string, action: string, defaults = false): boolean {
    const matches = (entry: ModuleGrant) => entry.module === module && entry.actions.includes(action);
    if (account?.customPermissions?.revoked?.some(matches)) return false;
    if (account?.customPermissions?.granted?.some(matches)) return true;
    return modules?.find(entry => entry.module === module)?.actions.includes(action) ?? defaults;
  }

  function requireAction(module: string, action: string, defaults = false) {
    if (allowed(module, action, defaults)) return;
    logger.warn('Permission denied', { uid, module, action });
    throw new https.HttpsError('permission-denied', 'Ação não autorizada para este perfil');
  }

  return { uid, account, db, allowed, requireAction };
}

