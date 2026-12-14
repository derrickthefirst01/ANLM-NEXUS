import type { RequestHandler } from 'express';
import type { Permission, RoleScope } from '@anlm/shared';
import { eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import { roles, users } from '../db/schema';
import { AppError } from '../utils/app-error';
import { ACCESS_COOKIE } from '../utils/cookies';
import { effectivePermissions } from '../utils/permissions';
import { verifyAccessToken } from '../utils/tokens';

export interface AuthContext {
  userId: string;
  sessionId: string;
  name: string;
  email: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  scope: RoleScope;
  permissions: Permission[];
  branchIds: string[];
  organizationId: string;
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE] as string | undefined;
  if (!token) {
    throw AppError.unauthorized();
  }

  const payload = await verifyAccessToken(token);
  if (!payload) {
    throw AppError.unauthorized('Your session has expired. Please sign in again.');
  }

  const db = getDb();
  const userRows = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
  const user = userRows[0];
  if (!user || !user.isActive) {
    throw AppError.unauthorized('Your account is not active.');
  }

  const roleRows = await db.select().from(roles).where(eq(roles.id, user.roleId)).limit(1);
  const role = roleRows[0];
  if (!role || !role.isActive) {
    throw AppError.forbidden('Your role is no longer active.');
  }

  req.auth = {
    userId: user.id,
    sessionId: payload.sessionId,
    name: user.name,
    email: user.email,
    roleId: role.id,
    roleKey: role.key,
    roleName: role.name,
    scope: role.scope as RoleScope,
    permissions: effectivePermissions(user, role),
    branchIds: [...(user.branchIds ?? [])],
    organizationId: user.organizationId,
  };

  next();
};
