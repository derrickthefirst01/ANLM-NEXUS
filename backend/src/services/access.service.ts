import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '../db/client';
import { assignments, branches, workers, type BranchRow } from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { isRecordId } from '../utils/ids';

export async function requireBranchAccess(auth: AuthContext, branchId: string): Promise<BranchRow> {
  if (!isRecordId(branchId)) throw AppError.badRequest('Selected branch is invalid');

  const rows = await getDb()
    .select()
    .from(branches)
    .where(
      and(
        eq(branches.id, branchId),
        eq(branches.organizationId, auth.organizationId),
        eq(branches.isActive, true),
      ),
    )
    .limit(1);

  const branch = rows[0];
  if (!branch) throw AppError.badRequest('Selected branch was not found');

  if (auth.scope === 'branch' && !auth.branchIds.includes(branch.id)) {
    throw AppError.forbidden('You cannot access records outside your assigned branches');
  }
  if (auth.scope === 'assigned') {
    throw AppError.forbidden('You cannot manage records at branch level');
  }

  return branch;
}

export function ensureBranchInScope(auth: AuthContext, branchId: string): void {
  if (auth.scope === 'branch' && !auth.branchIds.includes(branchId)) {
    throw AppError.notFound();
  }
}

export async function loadBranchMap(branchIds: string[]): Promise<Map<string, BranchRow>> {
  const unique = [...new Set(branchIds.filter((id) => isRecordId(id)))];
  if (unique.length === 0) return new Map();
  const rows = await getDb().select().from(branches).where(inArray(branches.id, unique));
  return new Map(rows.map((branch) => [branch.id, branch]));
}

/**
 * Children a worker may access through the "assigned" role scope.
 * Returns null when the caller is not assignment-scoped (branch/organization users).
 */
export async function assignedChildIds(auth: AuthContext): Promise<string[] | null> {
  if (auth.scope !== 'assigned') return null;

  const db = getDb();
  const workerRows = await db
    .select({ id: workers.id })
    .from(workers)
    .where(
      and(
        eq(workers.organizationId, auth.organizationId),
        eq(workers.userId, auth.userId),
        eq(workers.status, 'active'),
      ),
    )
    .limit(1);

  const worker = workerRows[0];
  if (!worker) return [];

  const rows = await db
    .selectDistinct({ childId: assignments.childId })
    .from(assignments)
    .where(
      and(
        eq(assignments.organizationId, auth.organizationId),
        eq(assignments.workerId, worker.id),
        eq(assignments.status, 'active'),
      ),
    );

  return rows.map((row) => row.childId);
}

export async function isChildAssignedToUser(
  auth: AuthContext,
  childId: string,
): Promise<boolean> {
  if (!isRecordId(childId)) return false;
  const db = getDb();
  const workerRows = await db
    .select({ id: workers.id })
    .from(workers)
    .where(
      and(
        eq(workers.organizationId, auth.organizationId),
        eq(workers.userId, auth.userId),
        eq(workers.status, 'active'),
      ),
    )
    .limit(1);
  const worker = workerRows[0];
  if (!worker) return false;
  const rows = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(
      and(
        eq(assignments.organizationId, auth.organizationId),
        eq(assignments.workerId, worker.id),
        eq(assignments.childId, childId),
        eq(assignments.status, 'active'),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
