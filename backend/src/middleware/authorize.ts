import type { RequestHandler } from 'express';
import type { Permission } from '@anlm/shared';
import { AppError } from '../utils/app-error';
import type { AuthContext } from './authenticate';

export function hasPermission(auth: AuthContext, permission: Permission): boolean {
  return auth.permissions.includes(permission);
}

export function hasAnyPermission(
  auth: AuthContext,
  permissions: readonly Permission[],
): boolean {
  return permissions.some((permission) => auth.permissions.includes(permission));
}

/** Requires every listed permission. Authorization is always enforced server-side. */
export function requirePermission(...permissions: Permission[]): RequestHandler {
  return (req, _res, next) => {
    const auth = req.auth;
    if (!auth) {
      next(AppError.unauthorized());
      return;
    }
    const allowed = permissions.every((permission) => auth.permissions.includes(permission));
    if (!allowed) {
      next(AppError.forbidden());
      return;
    }
    next();
  };
}
