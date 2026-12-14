import { and, count, desc, eq, inArray, type SQL } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type Paginated,
  type ReportHistoryEntryDto,
  type ReportRequest,
  type ReportReviewInput,
  type ReportSubmissionDto,
  type ReportSubmissionStatus,
  type ReportSubmitInput,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import {
  branches,
  reportSubmissions,
  type BranchRow,
  type ReportHistoryJson,
  type ReportSubmissionRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { isRecordId } from '../utils/ids';
import { recordAudit } from './audit.service';
import { hasPermission } from '../middleware/authorize';

export interface ListSubmissionsQuery {
  page: number;
  pageSize: number;
  status?: ReportSubmissionStatus;
}

function branchIdFor(auth: AuthContext): string | null {
  if (auth.scope === 'organization') return null;
  const first = auth.branchIds[0];
  return first && isRecordId(first) ? first : null;
}

function toSubmissionDto(
  submission: ReportSubmissionRow,
  branch?: Pick<BranchRow, 'id' | 'name' | 'code'> | null,
): ReportSubmissionDto {
  const history: ReportHistoryEntryDto[] = submission.history.map((entry) => ({
    status: entry.status as ReportSubmissionStatus,
    actorName: entry.actorName,
    at: new Date(entry.at).toISOString(),
    note: entry.note ?? undefined,
  }));
  return {
    id: submission.id,
    type: submission.type as ReportSubmissionDto['type'],
    title: submission.title,
    status: submission.status as ReportSubmissionStatus,
    params: submission.params as unknown as ReportRequest,
    branch: branch
      ? { id: branch.id, name: branch.name, code: branch.code }
      : undefined,
    requestedByName: submission.requestedByName ?? undefined,
    submittedAt: submission.submittedAt
      ? new Date(submission.submittedAt).toISOString()
      : undefined,
    reviewedByName: submission.reviewedByName ?? undefined,
    reviewedAt: submission.reviewedAt ? new Date(submission.reviewedAt).toISOString() : undefined,
    reviewNote: submission.reviewNote ?? undefined,
    history,
    createdAt: submission.createdAt
      ? new Date(submission.createdAt).toISOString()
      : new Date(0).toISOString(),
  };
}

async function loadBranchFor(submission: ReportSubmissionRow): Promise<BranchRow | null> {
  if (!submission.branchId) return null;
  const rows = await getDb()
    .select()
    .from(branches)
    .where(eq(branches.id, submission.branchId))
    .limit(1);
  return rows[0] ?? null;
}

export async function listSubmissions(
  auth: AuthContext,
  query: ListSubmissionsQuery,
): Promise<Paginated<ReportSubmissionDto>> {
  const conditions: SQL[] = [eq(reportSubmissions.organizationId, auth.organizationId)];
  const canReview = hasPermission(auth, 'reports:approve');

  if (!canReview) {
    conditions.push(eq(reportSubmissions.requestedBy, auth.userId));
  } else if (auth.scope === 'branch') {
    conditions.push(inArray(reportSubmissions.branchId, auth.branchIds));
  }
  if (query.status) conditions.push(eq(reportSubmissions.status, query.status));

  const where = and(...conditions);
  const db = getDb();
  const [submissions, totalRows] = await Promise.all([
    db
      .select()
      .from(reportSubmissions)
      .where(where)
      .orderBy(desc(reportSubmissions.createdAt))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(reportSubmissions).where(where),
  ]);

  const branchIds = [
    ...new Set(
      submissions
        .map((row) => row.branchId)
        .filter((branchId): branchId is string => Boolean(branchId)),
    ),
  ];
  const branchRows =
    branchIds.length > 0
      ? await db.select().from(branches).where(inArray(branches.id, branchIds))
      : [];
  const branchMap = new Map(branchRows.map((branch) => [branch.id, branch]));

  const items = submissions.map((submission) =>
    toSubmissionDto(
      submission,
      submission.branchId ? branchMap.get(submission.branchId) ?? null : null,
    ),
  );
  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

async function loadSubmission(
  auth: AuthContext,
  submissionId: string,
): Promise<ReportSubmissionRow> {
  if (!isRecordId(submissionId)) throw AppError.notFound('Report submission not found');
  const rows = await getDb()
    .select()
    .from(reportSubmissions)
    .where(
      and(
        eq(reportSubmissions.id, submissionId),
        eq(reportSubmissions.organizationId, auth.organizationId),
      ),
    )
    .limit(1);
  const submission = rows[0];
  if (!submission) throw AppError.notFound('Report submission not found');

  const canReview = hasPermission(auth, 'reports:approve');
  const isOwner = submission.requestedBy === auth.userId;
  if (!canReview && !isOwner) throw AppError.notFound('Report submission not found');
  if (canReview && auth.scope === 'branch' && submission.branchId) {
    if (!auth.branchIds.includes(submission.branchId)) {
      throw AppError.notFound('Report submission not found');
    }
  }
  return submission;
}

export async function getSubmission(
  auth: AuthContext,
  submissionId: string,
): Promise<ReportSubmissionDto> {
  const submission = await loadSubmission(auth, submissionId);
  return toSubmissionDto(submission, await loadBranchFor(submission));
}

export async function createSubmission(
  auth: AuthContext,
  input: ReportSubmitInput,
): Promise<ReportSubmissionDto> {
  if (input.params.type !== input.type) {
    throw AppError.badRequest('The report parameters do not match the selected report type');
  }
  const now = new Date();
  const status: ReportSubmissionStatus = input.draft ? 'draft' : 'submitted';
  const rows = await getDb()
    .insert(reportSubmissions)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: branchIdFor(auth),
      type: input.type,
      title: input.title,
      status,
      params: input.params,
      requestedBy: auth.userId,
      requestedByName: auth.name,
      submittedAt: input.draft ? null : now,
      history: [
        {
          status,
          actorName: auth.name,
          at: now,
          note: input.note?.trim() || null,
        },
      ],
    })
    .returning();

  const submission = rows[0];
  if (!submission) throw new Error('Could not create report submission');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: input.draft ? 'report.draft_saved' : 'report.submitted',
    entityType: 'report_submission',
    entityId: submission.id,
    branchId: submission.branchId,
    metadata: { type: input.type, status },
  });

  return toSubmissionDto(submission, await loadBranchFor(submission));
}

export async function submitDraft(
  auth: AuthContext,
  submissionId: string,
): Promise<ReportSubmissionDto> {
  const submission = await loadSubmission(auth, submissionId);
  if (submission.requestedBy !== auth.userId) {
    throw AppError.forbidden('Only the person who saved this report can submit it');
  }
  if (submission.status !== 'draft' && submission.status !== 'requires_correction') {
    throw AppError.conflict('Only drafts or reports requiring correction can be submitted');
  }

  const now = new Date();
  const history: ReportHistoryJson[] = [
    ...submission.history,
    { status: 'submitted', actorName: auth.name, at: now, note: null },
  ];
  const rows = await getDb()
    .update(reportSubmissions)
    .set({ status: 'submitted', submittedAt: now, history })
    .where(
      and(
        eq(reportSubmissions.id, submission.id),
        eq(reportSubmissions.status, submission.status),
      ),
    )
    .returning();
  const updated = rows[0];
  if (!updated) throw AppError.conflict('This submission changed. Reload and try again.');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'report.submitted',
    entityType: 'report_submission',
    entityId: updated.id,
    branchId: updated.branchId,
    metadata: { type: updated.type },
  });

  return toSubmissionDto(updated, await loadBranchFor(updated));
}

const TRANSITIONS: Record<
  ReportReviewInput['action'],
  { from: ReportSubmissionStatus[]; to: ReportSubmissionStatus }
> = {
  start_review: { from: ['submitted', 'requires_correction'], to: 'under_review' },
  approve: { from: ['submitted', 'under_review'], to: 'approved' },
  reject: { from: ['submitted', 'under_review'], to: 'rejected' },
  request_correction: { from: ['submitted', 'under_review'], to: 'requires_correction' },
};

const ACTION_LABELS: Record<ReportReviewInput['action'], string> = {
  start_review: 'start review',
  approve: 'approve',
  reject: 'reject',
  request_correction: 'request correction on',
};

export async function reviewSubmission(
  auth: AuthContext,
  submissionId: string,
  input: ReportReviewInput,
): Promise<ReportSubmissionDto> {
  const submission = await loadSubmission(auth, submissionId);
  const transition = TRANSITIONS[input.action];
  if (!transition.from.includes(submission.status as ReportSubmissionStatus)) {
    throw AppError.conflict(
      `You cannot ${ACTION_LABELS[input.action]} this report while it is ${submission.status.replace('_', ' ')}`,
    );
  }

  const now = new Date();
  const history: ReportHistoryJson[] = [
    ...submission.history,
    {
      status: transition.to,
      actorName: auth.name,
      at: now,
      note: input.note?.trim() || null,
    },
  ];
  const rows = await getDb()
    .update(reportSubmissions)
    .set({
      status: transition.to,
      reviewedBy: auth.userId,
      reviewedByName: auth.name,
      reviewedAt: now,
      reviewNote: input.note?.trim() || null,
      history,
    })
    .where(
      and(
        eq(reportSubmissions.id, submission.id),
        eq(reportSubmissions.status, submission.status),
      ),
    )
    .returning();
  const updated = rows[0];
  if (!updated) throw AppError.conflict('This submission changed. Reload and try again.');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: `report.${transition.to}`,
    entityType: 'report_submission',
    entityId: updated.id,
    branchId: updated.branchId,
    metadata: { type: updated.type, action: input.action },
  });

  return toSubmissionDto(updated, await loadBranchFor(updated));
}
