import { and, eq } from 'drizzle-orm';
import { getDb, newId } from '../src/db/client';
import {
  auditLogs,
  branches,
  children,
  organizations,
  users,
  workers,
  type ChildRow,
} from '../src/db/schema';

export type ChildFixture = ChildRow & { _id: string };

export async function createChildRow(input: {
  organizationId: string;
  branchId: string;
  officialId: string;
  firstName: string;
  lastName: string;
  sex: string;
  dateOfBirth: Date;
  status?: string;
  registrationDate?: Date;
}): Promise<ChildFixture> {
  const rows = await getDb()
    .insert(children)
    .values({
      id: newId(),
      organizationId: input.organizationId,
      branchId: input.branchId,
      officialId: input.officialId,
      firstName: input.firstName,
      lastName: input.lastName,
      sex: input.sex,
      dateOfBirth: input.dateOfBirth,
      status: input.status ?? 'active',
      registrationDate: input.registrationDate ?? new Date(),
    })
    .returning();
  const child = rows[0];
  if (!child) throw new Error('Could not create child fixture');
  return { ...child, _id: child.id };
}

export async function findChildByOfficialId(
  organizationId: string,
  officialId: string,
): Promise<ChildFixture | null> {
  const rows = await getDb()
    .select()
    .from(children)
    .where(and(eq(children.organizationId, organizationId), eq(children.officialId, officialId)))
    .limit(1);
  const child = rows[0];
  return child ? { ...child, _id: child.id } : null;
}

export async function setChildSchool(
  childId: string,
  schoolId: string,
  className: string,
): Promise<void> {
  await getDb()
    .update(children)
    .set({ schoolId, className })
    .where(eq(children.id, childId));
}

export async function linkWorkerUser(
  workerId: string,
  userId: string,
): Promise<{ modifiedCount: number }> {
  const rows = await getDb()
    .update(workers)
    .set({ userId })
    .where(eq(workers.id, workerId))
    .returning({ id: workers.id });
  return { modifiedCount: rows.length };
}

export async function findAuditLog(action: string, entityId: string) {
  const rows = await getDb()
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.action, action), eq(auditLogs.entityId, entityId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateUserById(
  userId: string,
  set: Partial<{ isActive: boolean; permissionOverrides: string[] | null }>,
): Promise<void> {
  await getDb().update(users).set(set).where(eq(users.id, userId));
}

export async function findOrganizationById(organizationId: string) {
  const rows = await getDb()
    .select()
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  return rows[0] ?? null;
}

export async function findBranchById(branchId: string) {
  const rows = await getDb().select().from(branches).where(eq(branches.id, branchId)).limit(1);
  return rows[0] ?? null;
}
