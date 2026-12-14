import { and, count, desc, eq, gte, ilike, inArray, lte, or } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type AssignmentDto,
  type AssignmentInput,
  type AssignmentStatus,
  type BulkAssignmentInput,
  type BulkAssignmentResult,
  type BulkRangeAssignmentInput,
  type EndAssignmentInput,
  type Paginated,
  type TransferAssignmentInput,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import {
  assignments,
  children,
  workers,
  type AssignmentRow,
  type BranchRow,
  type ChildRow,
  type WorkerRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { toAssignmentDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import { ensureBranchInScope, loadBranchMap } from './access.service';

export interface ListAssignmentsQuery {
  page: number;
  pageSize: number;
  search?: string;
  status?: AssignmentStatus;
  workerId?: string;
  childId?: string;
  branchId?: string;
}

const WORKER_SUMMARY = {
  id: workers.id,
  employeeCode: workers.employeeCode,
  firstName: workers.firstName,
  lastName: workers.lastName,
  status: workers.status,
};

const CHILD_SUMMARY = {
  id: children.id,
  officialId: children.officialId,
  firstName: children.firstName,
  lastName: children.lastName,
  status: children.status,
  isArchived: children.isArchived,
};

async function loadAssignment(auth: AuthContext, id: string): Promise<AssignmentRow> {
  if (!isRecordId(id)) throw AppError.notFound('Assignment not found');
  const rows = await getDb()
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, id), eq(assignments.organizationId, auth.organizationId)))
    .limit(1);
  const assignment = rows[0];
  if (!assignment) throw AppError.notFound('Assignment not found');
  ensureBranchInScope(auth, assignment.branchId);
  return assignment;
}

async function loadAssignableWorker(auth: AuthContext, workerId: string): Promise<WorkerRow> {
  if (!isRecordId(workerId)) throw AppError.notFound('Worker not found');
  const rows = await getDb()
    .select()
    .from(workers)
    .where(and(eq(workers.id, workerId), eq(workers.organizationId, auth.organizationId)))
    .limit(1);
  const worker = rows[0];
  if (!worker) throw AppError.notFound('Worker not found');
  ensureBranchInScope(auth, worker.branchId);
  if (worker.status !== 'active') {
    throw AppError.badRequest('Inactive workers cannot receive new assignments');
  }
  return worker;
}

async function loadAssignableChild(auth: AuthContext, childId: string): Promise<ChildRow> {
  if (!isRecordId(childId)) throw AppError.notFound('Child not found');
  const rows = await getDb()
    .select()
    .from(children)
    .where(and(eq(children.id, childId), eq(children.organizationId, auth.organizationId)))
    .limit(1);
  const child = rows[0];
  if (!child) throw AppError.notFound('Child not found');
  ensureBranchInScope(auth, child.branchId);
  if (child.isArchived) throw AppError.badRequest('Archived child records cannot be assigned');
  if (child.status !== 'active') throw AppError.badRequest('Only active children can be assigned');
  return child;
}

function assertSameBranch(worker: WorkerRow, child: ChildRow): void {
  if (worker.branchId !== child.branchId) {
    throw AppError.badRequest('Worker and child must belong to the same branch');
  }
}

/**
 * Insert the active assignments that do not exist yet. `($setOnInsert`, i.e. an
 * existing active row is left untouched) becomes ON CONFLICT DO NOTHING, so only
 * freshly inserted rows come back from RETURNING.
 */
async function insertPendingAssignments(
  auth: AuthContext,
  worker: WorkerRow,
  pending: ChildRow[],
  notes: string | null,
  now: Date,
): Promise<AssignmentRow[]> {
  if (pending.length === 0) return [];
  return getDb()
    .insert(assignments)
    .values(
      pending.map((child) => ({
        id: newId(),
        organizationId: auth.organizationId,
        branchId: worker.branchId,
        workerId: worker.id,
        childId: child.id,
        status: 'active',
        assignedAt: now,
        assignedBy: auth.userId,
        assignedByName: auth.name,
        notes,
      })),
    )
    .onConflictDoNothing()
    .returning();
}

function buildBulkResults(
  inserted: AssignmentRow[],
  childrenRows: ChildRow[],
  worker: WorkerRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'> | undefined,
): AssignmentDto[] {
  if (inserted.length === 0 || !branch) return [];
  const childMap = new Map(childrenRows.map((child) => [child.id, child]));
  return inserted.flatMap((assignment) => {
    const child = childMap.get(assignment.childId);
    return child ? [toAssignmentDto(assignment, worker, child, branch)] : [];
  });
}

export async function listAssignments(
  auth: AuthContext,
  query: ListAssignmentsQuery,
): Promise<Paginated<AssignmentDto>> {
  const conditions = [eq(assignments.organizationId, auth.organizationId)];

  if (auth.scope === 'branch') {
    conditions.push(inArray(assignments.branchId, auth.branchIds));
  } else if (query.branchId) {
    if (!isRecordId(query.branchId)) {
      throw AppError.badRequest('Selected branch is invalid');
    }
    conditions.push(eq(assignments.branchId, query.branchId));
  }

  if (query.status) conditions.push(eq(assignments.status, query.status));
  if (query.workerId) {
    if (!isRecordId(query.workerId)) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(eq(assignments.workerId, query.workerId));
  }
  if (query.childId) {
    if (!isRecordId(query.childId)) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(eq(assignments.childId, query.childId));
  }

  if (query.search) {
    const pattern = containsPattern(query.search);
    const db = getDb();
    const [workerRows, childRows] = await Promise.all([
      db
        .select({ id: workers.id })
        .from(workers)
        .where(
          and(
            eq(workers.organizationId, auth.organizationId),
            or(
              ilike(workers.firstName, pattern),
              ilike(workers.lastName, pattern),
              ilike(workers.employeeCode, pattern),
            ),
          ),
        ),
      db
        .select({ id: children.id })
        .from(children)
        .where(
          and(
            eq(children.organizationId, auth.organizationId),
            or(
              ilike(children.officialId, pattern),
              ilike(children.firstName, pattern),
              ilike(children.lastName, pattern),
            ),
          ),
        ),
    ]);
    if (workerRows.length === 0 && childRows.length === 0) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(
      or(
        inArray(assignments.workerId, workerRows.map((row) => row.id)),
        inArray(assignments.childId, childRows.map((row) => row.id)),
      )!,
    );
  }

  const db = getDb();
  const where = and(...conditions);

  const [assignmentRows, totalRows] = await Promise.all([
    db
      .select()
      .from(assignments)
      .where(where)
      .orderBy(desc(assignments.assignedAt))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(assignments).where(where),
  ]);

  const [workerRows, childRows, branchMap] = await Promise.all([
    db
      .select(WORKER_SUMMARY)
      .from(workers)
      .where(inArray(workers.id, assignmentRows.map((row) => row.workerId)))
      .then((rows) => new Map(rows.map((row) => [row.id, row]))),
    db
      .select(CHILD_SUMMARY)
      .from(children)
      .where(inArray(children.id, assignmentRows.map((row) => row.childId)))
      .then((rows) => new Map(rows.map((row) => [row.id, row]))),
    loadBranchMap(assignmentRows.map((row) => row.branchId)),
  ]);

  const items: AssignmentDto[] = [];
  for (const assignment of assignmentRows) {
    const worker = workerRows.get(assignment.workerId);
    const child = childRows.get(assignment.childId);
    const branch = branchMap.get(assignment.branchId);
    if (!worker || !child || !branch) continue;
    items.push(toAssignmentDto(assignment, worker, child, branch));
  }

  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function createAssignment(
  auth: AuthContext,
  input: AssignmentInput,
): Promise<AssignmentDto> {
  const [worker, child] = await Promise.all([
    loadAssignableWorker(auth, input.workerId),
    loadAssignableChild(auth, input.childId),
  ]);
  assertSameBranch(worker, child);

  const existingRows = await getDb()
    .select()
    .from(assignments)
    .where(and(eq(assignments.childId, child.id), eq(assignments.status, 'active')))
    .limit(1);
  const existing = existingRows[0];
  if (existing) {
    throw AppError.conflict(
      existing.workerId === worker.id
        ? 'This child is already assigned to this worker'
        : 'This child is already assigned to another worker. Use transfer instead.',
    );
  }

  const inserted = await getDb()
    .insert(assignments)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: worker.branchId,
      workerId: worker.id,
      childId: child.id,
      status: 'active',
      assignedAt: new Date(),
      assignedBy: auth.userId,
      assignedByName: auth.name,
      notes: input.notes?.trim() || null,
    })
    .returning();
  const assignment = inserted[0];
  if (!assignment) throw new Error('Could not create assignment');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'assignment.created',
    entityType: 'assignment',
    entityId: assignment.id,
    branchId: worker.branchId,
    metadata: { workerId: worker.id, childId: child.id },
  });

  const branch = (await loadBranchMap([worker.branchId])).get(worker.branchId);
  if (!branch) throw AppError.notFound('Branch not found');
  return toAssignmentDto(assignment, worker, child, branch);
}

export async function bulkAssign(
  auth: AuthContext,
  input: BulkAssignmentInput,
): Promise<BulkAssignmentResult> {
  const worker = await loadAssignableWorker(auth, input.workerId);
  const childIds = input.childIds;

  const childrenRows = await getDb()
    .select()
    .from(children)
    .where(
      and(
        inArray(children.id, childIds),
        eq(children.organizationId, auth.organizationId),
        eq(children.branchId, worker.branchId),
      ),
    );

  if (childrenRows.length !== childIds.length) {
    throw AppError.badRequest(
      'Some selected children do not exist or belong to another branch',
    );
  }
  for (const child of childrenRows) {
    if (child.isArchived) throw AppError.badRequest('Archived child records cannot be assigned');
    if (child.status !== 'active') throw AppError.badRequest('Only active children can be assigned');
  }

  const existingRows = await getDb()
    .select({ childId: assignments.childId })
    .from(assignments)
    .where(and(inArray(assignments.childId, childIds), eq(assignments.status, 'active')));
  const existingChildIds = new Set(existingRows.map((row) => row.childId));

  const now = new Date();
  const notes = input.notes?.trim() || null;
  const pending = childrenRows.filter((child) => !existingChildIds.has(child.id));

  const inserted = await insertPendingAssignments(auth, worker, pending, notes, now);

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'assignment.bulk_created',
    entityType: 'assignment',
    entityId: worker.id,
    branchId: worker.branchId,
    metadata: {
      workerId: worker.id,
      requested: childIds.length,
      assigned: inserted.length,
      skipped: childIds.length - inserted.length,
    },
  });

  let results: AssignmentDto[] = [];
  if (inserted.length > 0) {
    const branch = (await loadBranchMap([worker.branchId])).get(worker.branchId);
    results = buildBulkResults(inserted, childrenRows, worker, branch);
  }

  return {
    assigned: inserted.length,
    skipped: childIds.length - inserted.length,
    results,
  };
}

export async function bulkAssignByRange(
  auth: AuthContext,
  input: BulkRangeAssignmentInput,
): Promise<BulkAssignmentResult> {
  const worker = await loadAssignableWorker(auth, input.workerId);

  const childrenRows = await getDb()
    .select()
    .from(children)
    .where(
      and(
        eq(children.organizationId, auth.organizationId),
        eq(children.branchId, worker.branchId),
        eq(children.isArchived, false),
        eq(children.status, 'active'),
        gte(children.officialId, input.fromOfficialId),
        lte(children.officialId, input.toOfficialId),
      ),
    );

  if (childrenRows.length === 0) {
    throw AppError.badRequest('No active children were found in that ID range');
  }

  const childIds = childrenRows.map((child) => child.id);
  const existingRows = await getDb()
    .select({ childId: assignments.childId })
    .from(assignments)
    .where(and(inArray(assignments.childId, childIds), eq(assignments.status, 'active')));
  const existingChildIds = new Set(existingRows.map((row) => row.childId));

  const now = new Date();
  const notes = input.notes?.trim() || null;
  const pending = childrenRows.filter((child) => !existingChildIds.has(child.id));

  const inserted = await insertPendingAssignments(auth, worker, pending, notes, now);

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'assignment.range_assigned',
    entityType: 'assignment',
    entityId: worker.id,
    branchId: worker.branchId,
    metadata: {
      workerId: worker.id,
      fromOfficialId: input.fromOfficialId,
      toOfficialId: input.toOfficialId,
      matched: childrenRows.length,
      assigned: inserted.length,
      skipped: childrenRows.length - inserted.length,
    },
  });

  let results: AssignmentDto[] = [];
  if (inserted.length > 0) {
    const branch = (await loadBranchMap([worker.branchId])).get(worker.branchId);
    results = buildBulkResults(inserted, childrenRows, worker, branch);
  }

  return {
    assigned: inserted.length,
    skipped: childrenRows.length - inserted.length,
    results,
  };
}

export async function transferAssignment(
  auth: AuthContext,
  input: TransferAssignmentInput,
): Promise<{ previous: AssignmentDto; assignment: AssignmentDto }> {
  const [child, toWorker] = await Promise.all([
    loadAssignableChild(auth, input.childId),
    loadAssignableWorker(auth, input.toWorkerId),
  ]);
  assertSameBranch(toWorker, child);

  const currentRows = await getDb()
    .select()
    .from(assignments)
    .where(and(eq(assignments.childId, child.id), eq(assignments.status, 'active')))
    .limit(1);
  const current = currentRows[0];
  if (!current) {
    throw AppError.badRequest('This child is not currently assigned. Use assign instead.');
  }
  if (current.workerId === toWorker.id) {
    throw AppError.conflict('This child is already assigned to the selected worker');
  }

  const now = new Date();
  const reason = input.reason?.trim() || null;

  const endedRows = await getDb()
    .update(assignments)
    .set({
      status: 'ended',
      endedAt: now,
      endedBy: auth.userId,
      endedByName: auth.name,
      endedReason: reason ?? 'Transferred to another worker',
    })
    .where(and(eq(assignments.id, current.id), eq(assignments.status, 'active')))
    .returning();
  const ended = endedRows[0];
  if (!ended) throw AppError.conflict('This assignment was already ended. Reload and try again.');

  let created: AssignmentRow;
  try {
    const inserted = await getDb()
      .insert(assignments)
      .values({
        id: newId(),
        organizationId: auth.organizationId,
        branchId: toWorker.branchId,
        workerId: toWorker.id,
        childId: child.id,
        status: 'active',
        assignedAt: now,
        assignedBy: auth.userId,
        assignedByName: auth.name,
        notes: reason,
      })
      .returning();
    const row = inserted[0];
    if (!row) throw new Error('Could not create assignment');
    created = row;
  } catch (error) {
    await getDb()
      .update(assignments)
      .set({
        status: 'active',
        endedAt: null,
        endedBy: null,
        endedByName: null,
        endedReason: null,
      })
      .where(eq(assignments.id, ended.id));
    throw error;
  }

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'assignment.transferred',
    entityType: 'assignment',
    entityId: created.id,
    branchId: toWorker.branchId,
    metadata: {
      childId: child.id,
      fromWorkerId: current.workerId,
      toWorkerId: toWorker.id,
      hasReason: Boolean(reason),
    },
  });

  const db = getDb();
  const [fromWorkerRows, branch] = await Promise.all([
    db.select(WORKER_SUMMARY).from(workers).where(eq(workers.id, current.workerId)).limit(1),
    loadBranchMap([toWorker.branchId]).then((map) => map.get(toWorker.branchId)),
  ]);
  const fromWorker = fromWorkerRows[0];
  if (!fromWorker || !branch) throw AppError.notFound('Assignment not found');

  return {
    previous: toAssignmentDto(ended, fromWorker, child, branch),
    assignment: toAssignmentDto(created, toWorker, child, branch),
  };
}

export async function endAssignment(
  auth: AuthContext,
  assignmentId: string,
  input: EndAssignmentInput,
): Promise<AssignmentDto> {
  const assignment = await loadAssignment(auth, assignmentId);
  if (assignment.status !== 'active') {
    throw AppError.conflict('This assignment has already ended');
  }

  const endDate = input.endDate ? new Date(`${input.endDate}T00:00:00.000Z`) : new Date();
  const assignedDay = new Date(assignment.assignedAt);
  assignedDay.setUTCHours(0, 0, 0, 0);
  if (endDate < assignedDay) {
    throw AppError.badRequest('End date cannot be before the assignment date');
  }

  const updatedRows = await getDb()
    .update(assignments)
    .set({
      status: 'ended',
      endedAt: endDate,
      endedBy: auth.userId,
      endedByName: auth.name,
      endedReason: input.reason?.trim() || null,
    })
    .where(and(eq(assignments.id, assignment.id), eq(assignments.status, 'active')))
    .returning();

  const updated = updatedRows[0];
  if (!updated) throw AppError.conflict('This assignment has already ended');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'assignment.ended',
    entityType: 'assignment',
    entityId: assignment.id,
    branchId: assignment.branchId,
    metadata: { hasReason: Boolean(input.reason?.trim()) },
  });

  const db = getDb();
  const [workerRows, childRows, branch] = await Promise.all([
    db.select(WORKER_SUMMARY).from(workers).where(eq(workers.id, updated.workerId)).limit(1),
    db.select(CHILD_SUMMARY).from(children).where(eq(children.id, updated.childId)).limit(1),
    loadBranchMap([updated.branchId]).then((map) => map.get(updated.branchId)),
  ]);
  const worker = workerRows[0];
  const child = childRows[0];
  if (!worker || !child || !branch) throw AppError.notFound('Assignment not found');
  return toAssignmentDto(updated, worker, child, branch);
}
