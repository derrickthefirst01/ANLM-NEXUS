import type { Permission } from '@anlm/shared';
import type { RoleRow, UserRow } from '../db/schema';

/**
 * A user's effective permissions are their explicit overrides when present;
 * otherwise the role catalog applies. An empty override array intentionally
 * means "no access" and must not fall back to the role defaults.
 */
export function effectivePermissions(
  user: Pick<UserRow, 'permissionOverrides'>,
  role: Pick<RoleRow, 'permissions'>,
): Permission[] {
  return (user.permissionOverrides != null
    ? user.permissionOverrides
    : role.permissions) as Permission[];
}
