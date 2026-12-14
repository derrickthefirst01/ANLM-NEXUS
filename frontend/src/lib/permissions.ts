import type { AuthUserDto, Permission } from '@anlm/shared';

export function can(user: AuthUserDto | null | undefined, permission: Permission): boolean {
  return Boolean(user?.role.permissions.includes(permission));
}

export function canAny(
  user: AuthUserDto | null | undefined,
  permissions: readonly Permission[],
): boolean {
  return permissions.some((permission) => can(user, permission));
}
