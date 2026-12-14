import type { Express } from 'express';
import type { Response as SupertestResponse } from 'supertest';
import request from 'supertest';
import { ROLE_DEFINITIONS } from '@anlm/shared';
import { sql } from 'drizzle-orm';
import { getDb, newId } from '../src/db/client';
import {
  branches,
  organizations,
  roles,
  users,
  type UserRow,
} from '../src/db/schema';
import { hashPassword } from '../src/utils/password';

export const TEST_PASSWORD = 'TestPassword#2026';

const ALL_TABLES = [
  'report_submissions',
  'documents',
  'attendance',
  'events',
  'academic_records',
  'schools',
  'assignments',
  'workers',
  'sponsorships',
  'sponsors',
  'child_history',
  'guardians',
  'children',
  'developer_profiles',
  'system_settings',
  'audit_logs',
  'sessions',
  'users',
  'roles',
  'branches',
  'organizations',
];

export async function createAppForTest(): Promise<Express> {
  const { createApp } = await import('../src/app');
  return createApp();
}

export async function resetDatabase(): Promise<void> {
  await getDb().execute(sql.raw(`TRUNCATE TABLE ${ALL_TABLES.join(', ')} CASCADE`));
}

export interface SeededCore {
  orgId: string;
  branchA: string;
  branchB: string;
  roleIds: Map<string, string>;
}

export async function seedCore(): Promise<SeededCore> {
  const db = getDb();
  const orgId = newId();
  await db.insert(organizations).values({
    id: orgId,
    name: 'ANLM Test Organization',
    shortName: 'TST',
    timezone: 'Africa/Kigali',
  });

  const branchA = newId();
  const branchB = newId();
  await db.insert(branches).values([
    { id: branchA, organizationId: orgId, name: 'Branch Alpha', code: 'BRA' },
    { id: branchB, organizationId: orgId, name: 'Branch Beta', code: 'BRB' },
  ]);

  const roleIds = new Map<string, string>();
  for (const def of ROLE_DEFINITIONS) {
    const id = newId();
    await db.insert(roles).values({
      id,
      organizationId: orgId,
      key: def.key,
      name: def.name,
      description: def.description,
      scope: def.scope,
      permissions: [...def.permissions],
      isSystem: true,
      isActive: true,
    });
    roleIds.set(def.key, id);
  }

  return { orgId, branchA, branchB, roleIds };
}

export interface CreateTestUserOptions {
  orgId: string;
  roleKey: string;
  email: string;
  branchIds?: string[];
  name?: string;
  password?: string;
  isActive?: boolean;
  mustChangePassword?: boolean;
}

export type TestUserRow = UserRow & { _id: string };

export async function createTestUser(options: CreateTestUserOptions): Promise<TestUserRow> {
  const db = getDb();
  const roleRows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(sql`${roles.organizationId} = ${options.orgId} AND ${roles.key} = ${options.roleKey}`)
    .limit(1);
  const role = roleRows[0];
  if (!role) throw new Error(`Role ${options.roleKey} was not seeded`);

  const rows = await db
    .insert(users)
    .values({
      id: newId(),
      organizationId: options.orgId,
      name: options.name ?? 'Test User',
      email: options.email.toLowerCase(),
      passwordHash: await hashPassword(options.password ?? TEST_PASSWORD),
      roleId: role.id,
      branchIds: options.branchIds ?? [],
      isActive: options.isActive ?? true,
      mustChangePassword: options.mustChangePassword ?? false,
    })
    .returning();

  const user = rows[0];
  if (!user) throw new Error('Could not create test user');
  return { ...user, _id: user.id };
}

export async function login(
  app: Express,
  email: string,
  password: string = TEST_PASSWORD,
): Promise<SupertestResponse> {
  return request(app).post('/api/auth/login').send({ email, password });
}

export function setCookieHeaders(res: SupertestResponse): string[] {
  const header = res.headers['set-cookie'] as unknown;
  if (!header) return [];
  return Array.isArray(header) ? (header as string[]) : [String(header)];
}

export function cookieHeader(res: SupertestResponse): string {
  return setCookieHeaders(res)
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

export function refreshCookieHeader(res: SupertestResponse): string {
  const refresh = setCookieHeaders(res).find((cookie) => cookie.startsWith('anlm_rt='));
  return refresh ? (refresh.split(';')[0] ?? '') : '';
}
