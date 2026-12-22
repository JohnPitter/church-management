import { renderHook } from '@testing-library/react';
import { DEFAULT_ROLE_PERMISSIONS, PermissionAction, SystemModule } from '@/domain/entities/Permission';
import { useScopedDashboardActions } from '../useScopedDashboardActions';

let mockRole = 'finance';
const mockHasPermission = (module: SystemModule, action: PermissionAction) =>
  DEFAULT_ROLE_PERMISSIONS[mockRole].some(entry => entry.module === module && entry.actions.includes(action));
jest.mock('../usePermissions', () => ({
  usePermissions: () => ({ hasPermission: mockHasPermission })
}));

it.each([['finance', true], ['admin', true], ['secretary', false], ['member', false]])(
  'atalho do Gestor Financeiro para %s: %s', (role, show) => {
    mockRole = role as string;
    const { result } = renderHook(() => useScopedDashboardActions());
    expect(result.current.projectFinance).toMatchObject({ href: '/admin/ong/gestor-financeiro', show });
  });

it('o perfil financeiro continua sem edição de projetos', () => {
  expect(DEFAULT_ROLE_PERMISSIONS.finance.some(entry => entry.module === SystemModule.Projects)).toBe(false);
});
