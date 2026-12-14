import {
  and,
  arrayOverlaps,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  ne,
  or,
} from 'drizzle-orm';
import {
  ASSIGNED_SCOPE_EXCLUDED_PERMISSIONS,
  buildPaginated,
  isPermission,
  paginationSkip,
  type AdminSetPasswordInput,
  type CreateUserInput,
  type Paginated,
  type Permission,
  type RoleDto,
  type RoleScope,
  type UpdateUserInput,
  type UserDto,
} from '@anlm/shared';
import { getDb, newId } from '../db/client';
import {
  branches,
  roles,
  sessions,
  users,
  workers,
  type RoleRow,
  type UserRow,
} from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { toRoleDto, toUserDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { hashPassword } from '../utils/password';
import { effectivePermissions } from '../utils/permissions';
import { containsPattern } from '../utils/search';
import { deleteStoredFile } from '../utils/storage';
import { recordAudit } from './audit.service';

const SCOPE_RANK: Record<RoleScope, number> = {
  assigned: 1,
  branch: 2,
  organization: 3,
};

export interface ListUsersQuery {
  page: number;
  pageSize: number;
  search?: string;
  roleKey?: string;
  isActive?: boolean;
}

function canAssignRole(auth: AuthContext, role: RoleRow): boolean {
  if (auth.roleKey === 'super_admin') return true;
  if (SCOPE_RANK[role.scope as RoleScope] > SCOPE_RANK[auth.scope]) return false;
  const allowed = new Set<string>(auth.permissions);
  return role.permissions.every((permission) => allowed.has(permission));
}

function assertUserAdministration(auth: AuthContext): void {
  if (auth.scope === 'assigned') {
    throw AppError.forbidden('Mentor-level access cannot manage user accounts');
  }
}

function samePermissionSet(left: readonly Permission[], right: readonly Permission[]): boolean {
  if (left.length !== right.length) return false;
  const expected = new Set(right);
  return left.every((permission) => expected.has(permission));
}

function validateDelegatedPermissions(
  auth: AuthContext,
  role: RoleRow,
  requested: readonly string[],
): Permission[] {
  const unique = [...new Set(requested)];
  if (unique.some((permission) => !isPermission(permission))) {
    throw AppError.badRequest('One or more selected permissions are invalid');
  }
  const selected = unique as Permission[];

  if (role.scope === 'assigned') {
    const blocked = selected.filter((permission) =>
      ASSIGNED_SCOPE_EXCLUDED_PERMISSIONS.includes(permission),
    );
    if (blocked.length > 0) {
      throw AppError.badRequest(
        'Mentor-level accounts cannot include organization or account administration permissions',
      );
    }
  }

  if (auth.roleKey !== 'super_admin') {
    const denied = selected.filter((permission) => !auth.permissions.includes(permission));
    if (denied.length > 0) {
      throw AppError.forbidden('You cannot grant permissions that you do not hold');
    }
  }

  return selected;
}

function normalizePermissionOverrides(
  auth: AuthContext,
  role: RoleRow,
  requested: readonly string[] | null | undefined,
): Permission[] | null {
  if (requested == null) return null;
  const selected = validateDelegatedPermissions(auth, role, requested);
  return samePermissionSet(selected, role.permissions as Permission[]) ? null : selected;
}

function canManageTarget(auth: AuthContext, target: UserRow, targetRole: RoleRow): boolean {
  if (auth.roleKey === 'super_admin') return true;
  if (SCOPE_RANK[targetRole.scope as RoleScope] > SCOPE_RANK[auth.scope]) return false;
  const allowed = new Set<string>(auth.permissions);
  return effectivePermissions(target, targetRole).every((permission) => allowed.has(permission));
}

async function resolveBranchIds(auth: AuthContext, requested: string[]): Promise<string[]> {
  const unique = [...new Set(requested)];
  if (unique.length === 0) return [];
  if (unique.some((id) => !isRecordId(id))) {
    throw AppError.badRequest('One or more selected branches are invalid');
  }

  const found = await getDb()
    .select()
    .from(branches)
    .where(
      and(
        inArray(branches.id, unique),
        eq(branches.organizationId, auth.organizationId),
        eq(branches.isActive, true),
      ),
    );

  if (found.length !== unique.length) {
    throw AppError.badRequest('One or more selected branches do not belong to your organization');
  }

  if (auth.scope === 'branch') {
    const allowed = new Set(auth.branchIds);
    if (found.some((branch) => !allowed.has(branch.id))) {
      throw AppError.forbidden('You cannot assign users to branches outside your access');
    }
  }

  return found.map((branch) => branch.id);
}

async function loadManageableUser(auth: AuthContext, userId: string): Promise<UserRow> {
  if (!isRecordId(userId)) throw AppError.notFound('User not found');

  const rows = await getDb()
    .select()
    .from(users)
    .where(and(eq(users.id, userId), eq(users.organizationId, auth.organizationId)))
    .limit(1);
  const user = rows[0];

  if (!user) throw AppError.notFound('User not found');

  if (auth.scope === 'branch') {
    const overlaps = (user.branchIds ?? []).some((branchId) => auth.branchIds.includes(branchId));
    if (!overlaps) throw AppError.notFound('User not found');
  }

  const roleRows = await getDb()
    .select()
    .from(roles)
    .where(eq(roles.id, user.roleId))
    .limit(1);
  const targetRole = roleRows[0];
  if (!targetRole || !canManageTarget(auth, user, targetRole)) {
    throw AppError.notFound('User not found');
  }

  return user;
}

export async function listUsers(
  auth: AuthContext,
  query: ListUsersQuery,
): Promise<Paginated<UserDto>> {
  if (auth.scope === 'assigned') throw AppError.forbidden();

  const db = getDb();
  const conditions = [eq(users.organizationId, auth.organizationId)];

  if (auth.scope === 'branch') {
    conditions.push(arrayOverlaps(users.branchIds, auth.branchIds));
  }

  if (query.search) {
    const pattern = containsPattern(query.search);
    conditions.push(
      or(ilike(users.name, pattern), ilike(users.email, pattern))!,
    );
  }

  let allowedRoleIds: string[] | null = null;
  if (auth.roleKey !== 'super_admin') {
    const roleRows = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, auth.organizationId), eq(roles.isActive, true)));
    allowedRoleIds = roleRows.filter((role) => canAssignRole(auth, role)).map((role) => role.id);
    if (allowedRoleIds.length === 0) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
  }

  if (query.roleKey) {
    const roleRows = await db
      .select()
      .from(roles)
      .where(
        and(eq(roles.organizationId, auth.organizationId), eq(roles.key, query.roleKey)),
      )
      .limit(1);
    const role = roleRows[0];
    if (!role) return buildPaginated([], 0, query.page, query.pageSize);
    if (allowedRoleIds && !allowedRoleIds.includes(role.id)) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(eq(users.roleId, role.id));
  } else if (allowedRoleIds) {
    conditions.push(inArray(users.roleId, allowedRoleIds));
  }

  if (query.isActive !== undefined) {
    conditions.push(eq(users.isActive, query.isActive));
  }

  const where = and(...conditions);

  const [userRows, totalRows] = await Promise.all([
    db
      .select()
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(users).where(where),
  ]);

  const roleIds = [...new Set(userRows.map((user) => user.roleId))];
  const roleRows =
    roleIds.length > 0
      ? await db.select().from(roles).where(inArray(roles.id, roleIds))
      : [];
  const roleMap = new Map(roleRows.map((role) => [role.id, role]));

  const items = userRows.map((user) => toUserDto(user, roleMap.get(user.roleId)));
  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function createUser(
  auth: AuthContext,
  input: CreateUserInput,
): Promise<UserDto> {
  assertUserAdministration(auth);

  const db = getDb();
  const roleRows = await db
    .select()
    .from(roles)
    .where(
      and(
        eq(roles.organizationId, auth.organizationId),
        eq(roles.key, input.roleKey),
        eq(roles.isActive, true),
      ),
    )
    .limit(1);
  const role = roleRows[0];

  if (!role) throw AppError.badRequest('Selected role was not found');
  if (!canAssignRole(auth, role)) {
    throw AppError.forbidden('You cannot assign a role with broader scope or permissions');
  }

  const branchIds = await resolveBranchIds(auth, input.branchIds);
  if (role.scope !== 'organization' && branchIds.length === 0) {
    throw AppError.badRequest('Assign at least one branch for this role');
  }

  const permissionOverrides = normalizePermissionOverrides(auth, role, input.permissions);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);
  if (existing.length > 0) throw AppError.conflict('A user with this email already exists');

  const rows = await db
    .insert(users)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      roleId: role.id,
      branchIds,
      isActive: true,
      mustChangePassword: true,
      permissionOverrides,
      createdBy: auth.userId,
    })
    .returning();

  const created = rows[0];
  if (!created) throw new Error('Could not create user');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'user.created',
    entityType: 'user',
    entityId: created.id,
    metadata: {
      roleKey: role.key,
      branchIds,
      customAccess: permissionOverrides != null,
    },
  });

  return toUserDto(created, role);
}

export async function updateUser(
  auth: AuthContext,
  userId: string,
  input: UpdateUserInput,
): Promise<UserDto> {
  assertUserAdministration(auth);
  const user = await loadManageableUser(auth, userId);

  if (user.id === auth.userId && input.isActive === false) {
    throw AppError.badRequest('You cannot deactivate your own account');
  }

  const db = getDb();
  const roleRows = await db.select().from(roles).where(eq(roles.id, user.roleId)).limit(1);
  let role: RoleRow | undefined = roleRows[0];
  if (!role) throw AppError.notFound('User not found');

  let roleChanged = false;
  let nextRoleId = user.roleId;
  if (input.roleKey && role.key !== input.roleKey) {
    if (user.id === auth.userId) {
      throw AppError.badRequest('You cannot change your own role');
    }
    const nextRoleRows = await db
      .select()
      .from(roles)
      .where(
        and(
          eq(roles.organizationId, auth.organizationId),
          eq(roles.key, input.roleKey),
          eq(roles.isActive, true),
        ),
      )
      .limit(1);
    const nextRole = nextRoleRows[0];
    if (!nextRole) throw AppError.badRequest('Selected role was not found');
    if (!canAssignRole(auth, nextRole)) {
      throw AppError.forbidden('You cannot assign a role with broader scope or permissions');
    }
    role = nextRole;
    nextRoleId = nextRole.id;
    roleChanged = true;
  }

  let nextBranchIds = user.branchIds ?? [];
  if (input.branchIds) {
    nextBranchIds = await resolveBranchIds(auth, input.branchIds);
  }
  if (
    role.scope !== 'organization' &&
    (roleChanged || input.branchIds !== undefined) &&
    nextBranchIds.length === 0
  ) {
    throw AppError.badRequest('Assign at least one branch for this role');
  }

  let nextPermissionOverrides: Permission[] | null = roleChanged
    ? null
    : ((user.permissionOverrides ?? null) as Permission[] | null);
  if (input.permissions !== undefined) {
    nextPermissionOverrides = normalizePermissionOverrides(auth, role, input.permissions);
  }

  const rows = await db
    .update(users)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      roleId: nextRoleId,
      branchIds: nextBranchIds,
      permissionOverrides: nextPermissionOverrides,
    })
    .where(eq(users.id, user.id))
    .returning();

  if (input.isActive === false) {
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt)));
  }

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'user.updated',
    entityType: 'user',
    entityId: user.id,
    metadata: {
      fields: Object.keys(input),
      roleKey: role.key,
      isActive: input.isActive,
      customAccess: nextPermissionOverrides != null,
    },
  });

  const updated = rows[0];
  if (!updated) throw AppError.notFound('User not found');
  return toUserDto(updated, role);
}

export async function adminSetPassword(
  auth: AuthContext,
  userId: string,
  input: AdminSetPasswordInput,
): Promise<void> {
  assertUserAdministration(auth);
  const user = await loadManageableUser(auth, userId);

  const db = getDb();
  await db
    .update(users)
    .set({
      passwordHash: await hashPassword(input.newPassword),
      mustChangePassword: input.mustChangePassword,
      passwordChangedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt)));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'user.password.reset_by_admin',
    entityType: 'user',
    entityId: user.id,
    metadata: { mustChangePassword: input.mustChangePassword },
  });
}

export async function deleteUser(auth: AuthContext, userId: string): Promise<void> {
  assertUserAdministration(auth);
  const user = await loadManageableUser(auth, userId);

  if (user.id === auth.userId) {
    throw AppError.badRequest('You cannot delete your own account');
  }

  const db = getDb();
  const roleRows = await db.select().from(roles).where(eq(roles.id, user.roleId)).limit(1);
  const role = roleRows[0];
  if (!role) throw AppError.notFound('User not found');

  if (role.key === 'super_admin') {
    const remainingRows = await db
      .select({ total: count() })
      .from(users)
      .where(
        and(
          eq(users.organizationId, auth.organizationId),
          eq(users.roleId, role.id),
          eq(users.isActive, true),
          ne(users.id, user.id),
        ),
      );
    if (Number(remainingRows[0]?.total ?? 0) === 0) {
      throw AppError.conflict('The organization must keep at least one active super administrator');
    }
  }

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'user.deleted',
    entityType: 'user',
    entityId: user.id,
    metadata: {
      name: user.name,
      email: user.email,
      roleKey: role.key,
      branchIds: user.branchIds ?? [],
    },
  });

  await db.update(workers).set({ userId: null }).where(eq(workers.userId, user.id));
  await deleteStoredFile(user.avatarFileName);
  await db.delete(users).where(eq(users.id, user.id));
}

export async function listRoles(auth: AuthContext): Promise<RoleDto[]> {
  const rows = await getDb()
    .select()
    .from(roles)
    .where(and(eq(roles.organizationId, auth.organizationId), eq(roles.isActive, true)))
    .orderBy(asc(roles.name));
  return rows.map(toRoleDto);
}
