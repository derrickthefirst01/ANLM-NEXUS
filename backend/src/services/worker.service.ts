import { and, asc, count, eq, ilike, inArray, isNull, ne, or } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type Paginated,
  type UpdateWorkerInput,
  type WorkerAccountInput,
  type WorkerDto,
  type WorkerInput,
  type WorkerStatus,
} from '@anlm/shared';
import { getDb, newId } from '../db/client';
import {
  assignments,
  roles,
  sessions,
  users,
  workers,
  type BranchRow,
  type RoleRow,
  type UserRow,
  type WorkerRow,
} from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { toWorkerDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import { ensureBranchInScope, loadBranchMap, requireBranchAccess } from './access.service';
import { createUser } from './user.service';

export interface ListWorkersQuery {
  page: number;
  pageSize: number;
  search?: string;
  status?: WorkerStatus;
  branchId?: string;
}

const nullable = (value: string | undefined): string | null | undefined =>
  value === undefined ? undefined : value.trim() === '' ? null : value.trim();

async function activeCounts(workerIds: string[]): Promise<Map<string, number>> {
  if (workerIds.length === 0) return new Map();
  const rows = await getDb()
    .select({ workerId: assignments.workerId, total: count() })
    .from(assignments)
    .where(and(inArray(assignments.workerId, workerIds), eq(assignments.status, 'active')))
    .groupBy(assignments.workerId);
  return new Map(rows.map((row) => [row.workerId, Number(row.total)]));
}

async function countActiveAssignments(workerId: string): Promise<number> {
  const rows = await getDb()
    .select({ total: count() })
    .from(assignments)
    .where(and(eq(assignments.workerId, workerId), eq(assignments.status, 'active')));
  return Number(rows[0]?.total ?? 0);
}

async function loadWorker(auth: AuthContext, workerId: string): Promise<WorkerRow> {
  if (!isRecordId(workerId)) throw AppError.notFound('Worker not found');
  const rows = await getDb()
    .select()
    .from(workers)
    .where(and(eq(workers.id, workerId), eq(workers.organizationId, auth.organizationId)))
    .limit(1);
  const worker = rows[0];
  if (!worker) throw AppError.notFound('Worker not found');
  ensureBranchInScope(auth, worker.branchId);
  return worker;
}

interface WorkerAccount {
  user: UserRow;
  role?: RoleRow;
}

async function loadAccounts(workerRows: WorkerRow[]): Promise<Map<string, WorkerAccount>> {
  const userIds = [
    ...new Set(workerRows.map((worker) => worker.userId).filter((id): id is string => Boolean(id))),
  ];
  if (userIds.length === 0) return new Map();

  const db = getDb();
  const userRows = await db.select().from(users).where(inArray(users.id, userIds));
  const roleIds = [...new Set(userRows.map((user) => user.roleId))];
  const roleRows =
    roleIds.length > 0 ? await db.select().from(roles).where(inArray(roles.id, roleIds)) : [];
  const roleMap = new Map(roleRows.map((role) => [role.id, role]));

  const accounts = new Map<string, WorkerAccount>();
  for (const user of userRows) {
    accounts.set(user.id, { user, role: roleMap.get(user.roleId) });
  }
  return accounts;
}

export async function listWorkers(
  auth: AuthContext,
  query: ListWorkersQuery,
): Promise<Paginated<WorkerDto>> {
  const db = getDb();
  const conditions = [eq(workers.organizationId, auth.organizationId)];

  if (auth.scope === 'branch') {
    conditions.push(inArray(workers.branchId, auth.branchIds));
  } else if (query.branchId) {
    if (!isRecordId(query.branchId)) {
      throw AppError.badRequest('Selected branch is invalid');
    }
    conditions.push(eq(workers.branchId, query.branchId));
  }

  if (query.status) conditions.push(eq(workers.status, query.status));
  if (query.search) {
    const pattern = containsPattern(query.search);
    conditions.push(
      or(
        ilike(workers.firstName, pattern),
        ilike(workers.lastName, pattern),
        ilike(workers.employeeCode, pattern),
        ilike(workers.email, pattern),
        ilike(workers.phone, pattern),
        ilike(workers.jobTitle, pattern),
      )!,
    );
  }

  const where = and(...conditions);

  const [workerRows, totalRows] = await Promise.all([
    db
      .select()
      .from(workers)
      .where(where)
      .orderBy(asc(workers.firstName), asc(workers.lastName))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(workers).where(where),
  ]);

  const [branchMap, counts, accounts] = await Promise.all([
    loadBranchMap(workerRows.map((worker) => worker.branchId)),
    activeCounts(workerRows.map((worker) => worker.id)),
    loadAccounts(workerRows),
  ]);

  const items: WorkerDto[] = [];
  for (const worker of workerRows) {
    const branch = branchMap.get(worker.branchId);
    if (!branch) continue;
    const account = worker.userId ? accounts.get(worker.userId) : undefined;
    items.push(toWorkerDto(worker, branch, counts.get(worker.id) ?? 0, account));
  }

  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function getWorker(auth: AuthContext, workerId: string): Promise<WorkerDto> {
  const worker = await loadWorker(auth, workerId);
  const [branchMap, counts, accounts] = await Promise.all([
    loadBranchMap([worker.branchId]),
    activeCounts([worker.id]),
    loadAccounts([worker]),
  ]);
  const branch = branchMap.get(worker.branchId);
  if (!branch) throw AppError.notFound('Worker not found');
  const account = worker.userId ? accounts.get(worker.userId) : undefined;
  return toWorkerDto(worker, branch, counts.get(worker.id) ?? 0, account);
}

export async function createWorker(
  auth: AuthContext,
  input: WorkerInput,
): Promise<WorkerDto> {
  const branch = await requireBranchAccess(auth, input.branchId);

  const duplicate = await getDb()
    .select({ id: workers.id })
    .from(workers)
    .where(
      and(
        eq(workers.organizationId, auth.organizationId),
        eq(workers.employeeCode, input.employeeCode),
      ),
    )
    .limit(1);
  if (duplicate.length > 0) {
    throw AppError.conflict('A worker with this employee code already exists');
  }

  const rows = await getDb()
    .insert(workers)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: branch.id,
      employeeCode: input.employeeCode,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: nullable(input.phone) ?? null,
      email: nullable(input.email) ?? null,
      jobTitle: input.jobTitle,
      employmentType: input.employmentType,
      status: input.status ?? 'active',
      startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
      notes: nullable(input.notes) ?? null,
      createdBy: auth.userId,
    })
    .returning();

  const worker = rows[0];
  if (!worker) throw new Error('Could not create worker');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'worker.created',
    entityType: 'worker',
    entityId: worker.id,
    branchId: branch.id,
    metadata: { employeeCode: worker.employeeCode, jobTitle: worker.jobTitle },
  });

  return toWorkerDto(worker, branch, 0);
}

export async function updateWorker(
  auth: AuthContext,
  workerId: string,
  input: UpdateWorkerInput,
): Promise<WorkerDto> {
  const worker = await loadWorker(auth, workerId);
  const db = getDb();

  let branch: BranchRow | undefined;
  if (input.branchId && input.branchId !== worker.branchId) {
    branch = await requireBranchAccess(auth, input.branchId);
    const active = await countActiveAssignments(worker.id);
    if (active > 0) {
      throw AppError.conflict('End active assignments before moving this worker to another branch');
    }
  }

  if (input.status === 'inactive' && worker.status === 'active') {
    const active = await countActiveAssignments(worker.id);
    if (active > 0) {
      throw AppError.conflict('End active assignments before deactivating this worker');
    }
  }

  if (input.employeeCode && input.employeeCode !== worker.employeeCode) {
    const duplicate = await db
      .select({ id: workers.id })
      .from(workers)
      .where(
        and(
          eq(workers.organizationId, auth.organizationId),
          eq(workers.employeeCode, input.employeeCode),
          ne(workers.id, worker.id),
        ),
      )
      .limit(1);
    if (duplicate.length > 0) {
      throw AppError.conflict('A worker with this employee code already exists');
    }
  }

  await db
    .update(workers)
    .set({
      ...(input.employeeCode !== undefined ? { employeeCode: input.employeeCode } : {}),
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
      ...(input.phone !== undefined ? { phone: nullable(input.phone) } : {}),
      ...(input.email !== undefined ? { email: nullable(input.email) } : {}),
      ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
      ...(input.employmentType !== undefined ? { employmentType: input.employmentType } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.startDate !== undefined
        ? { startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null }
        : {}),
      ...(input.notes !== undefined ? { notes: nullable(input.notes) } : {}),
      ...(input.branchId !== undefined && branch ? { branchId: branch.id } : {}),
    })
    .where(eq(workers.id, worker.id));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'worker.updated',
    entityType: 'worker',
    entityId: worker.id,
    branchId: branch?.id ?? worker.branchId,
    metadata: { fields: Object.keys(input) },
  });

  if (input.status === 'inactive' && worker.status === 'active' && worker.userId) {
    await db.update(users).set({ isActive: false }).where(eq(users.id, worker.userId));
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, worker.userId), isNull(sessions.revokedAt)));
  }

  return getWorker(auth, workerId);
}

export async function createWorkerAccount(
  auth: AuthContext,
  workerId: string,
  input: WorkerAccountInput,
): Promise<WorkerDto> {
  const worker = await loadWorker(auth, workerId);
  if (worker.userId) throw AppError.conflict('This worker already has a login account');
  if (worker.status !== 'active') {
    throw AppError.badRequest('Activate this worker before creating a login account');
  }

  const user = await createUser(auth, {
    name: `${worker.firstName} ${worker.lastName}`,
    email: input.email,
    password: input.password,
    roleKey: input.roleKey,
    branchIds: [worker.branchId],
    permissions: input.permissions,
  });

  await getDb()
    .update(workers)
    .set({ userId: user.id })
    .where(and(eq(workers.id, worker.id), isNull(workers.userId)));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'worker.account_created',
    entityType: 'worker',
    entityId: worker.id,
    branchId: worker.branchId,
    metadata: {
      userId: user.id,
      roleKey: input.roleKey,
      customAccess: input.permissions != null,
    },
  });

  return getWorker(auth, workerId);
}
