import type { PermissionAction, SystemModule } from './Permission';

export function indexPermissionModules(entries: Array<{ module: SystemModule; actions: PermissionAction[] }>) {
  return Object.fromEntries(entries.map(({ module, actions }) => [module, actions]));
}
