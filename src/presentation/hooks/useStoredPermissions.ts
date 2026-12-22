import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { permissionService } from '@modules/user-management/permissions/application/services/PermissionService';
import { PermissionAction, SystemModule } from '@/domain/entities/Permission';

/**
 * Permissões como as Cloud Functions de programas e matrículas as enxergam: exceto para
 * admin, os padrões do perfil não valem, só o que foi gravado para o perfil ou usuário.
 */
export function useStoredPermissions() {
  const userId = useAuth().currentUser?.id;
  const [snapshot, setSnapshot] = useState<{ userId: string; permissions: Map<SystemModule, Set<PermissionAction>> }>();
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const load = () => permissionService.getStoredPermissionsMap(userId)
      .catch(error => { console.error('Erro ao carregar permissões gravadas:', error); return new Map(); })
      .then(permissions => { if (active) setSnapshot({ userId, permissions }); });
    load();
    const unsubscribe = permissionService.subscribeToUserPermissions(userId, load);
    return () => { active = false; unsubscribe(); };
  }, [userId]);
  return useCallback((module: SystemModule, action: PermissionAction) =>
    snapshot?.userId === userId && Boolean(snapshot?.permissions.get(module)?.has(action)), [snapshot, userId]);
}
