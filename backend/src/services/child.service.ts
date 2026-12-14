import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import {
  buildPaginated,
  paginationSkip,
  CHILD_STATUS_LABELS,
  CHILD_SEX_LABELS,
  GUARDIAN_RELATIONSHIP_LABELS,
  type ArchiveChildInput,
  type ChildDto,
  type ChildHistoryDto,
  type ChildHistoryType,
  type ChildListItemDto,
  type ChildSex,
  type ChildStatus,
  type ChildStatusChangeInput,
  type CreateChildInput,
  type DeleteChildInput,
  type GuardianInput,
  type GuardianRelationship,
  type GuardianUpdateInput,
  type Paginated,
  type RestoreChildInput,
  type TransferChildInput,
  type UpdateChildInput,
} from '@anlm/shared';
import { getDb, newId } from '../db/client';
import {
  academicRecords,
  assignments,
  attendance,
  branches,
  childHistory,
  children,
  documents,
  guardians,
  schools,
  sponsorships,
  type BranchRow,
  type ChildHistoryChangeJson,
  type ChildRow,
  type GuardianRow,
  type SchoolRow,
} from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { resolveStoredPath } from '../utils/storage';
import {
  toChildDto,
  toChildHistoryDto,
  toChildListItemDto,
} from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import { assignedChildIds, isChildAssignedToUser } from './access.service';
import type { ListChildrenQuery } from '../validators/child.validators';

const CHILD_FIELD_LABELS: Record<string, string> = {
  officialId: 'Official child ID',
  firstName: 'First name',
  lastName: 'Last name',
  otherNames: 'Other names',
  sex: 'Sex',
  dateOfBirth: 'Date of birth',
  estimatedBirthDate: 'Estimated birth date',
  registrationDate: 'Registration date',
  district: 'District',
  sector: 'Sector',
  cell: 'Cell',
  village: 'Village',
  address: 'Address',
  healthNotes: 'Health notes',
  notes: 'Internal notes',
};

const SENSITIVE_CHANGE_FIELDS = new Set(['healthNotes', 'notes']);

type ChildEditStringField =
  | 'firstName'
  | 'lastName'
  | 'otherNames'
  | 'district'
  | 'sector'
  | 'cell'
  | 'village'
  | 'address'
  | 'healthNotes'
  | 'notes';

type ChildEditSet = {
  officialId?: string;
  firstName?: string;
  lastName?: string;
  otherNames?: string | null;
  district?: string | null;
  sector?: string | null;
  cell?: string | null;
  village?: string | null;
  address?: string | null;
  healthNotes?: string | null;
  notes?: string | null;
  sex?: ChildSex;
  dateOfBirth?: Date;
  estimatedBirthDate?: boolean;
  registrationDate?: Date;
};

type GuardianEditSet = {
  name?: string;
  phone?: string;
  altPhone?: string | null;
  email?: string | null;
  nationalId?: string | null;
  occupation?: string | null;
  address?: string | null;
  notes?: string | null;
  relationship?: string;
  isPrimary?: boolean;
};

interface NormalizedGuardian {
  name: string;
  relationship: string;
  phone: string;
  altPhone: string | null;
  email: string | null;
  nationalId: string | null;
  occupation: string | null;
  address: string | null;
  isPrimary: boolean;
  notes: string | null;
}

function dateOnlyFromDate(value: Date): string {
  return new Date(value).toISOString().slice(0, 10);
}

function dateOnlyToDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function nullIfBlank(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function branchFallback(branchId: string): Pick<BranchRow, 'id' | 'name' | 'code'> {
  return { id: branchId, name: 'Unknown branch', code: '—' };
}

async function resolveActiveBranch(auth: AuthContext, branchId: string): Promise<BranchRow> {
  if (!isRecordId(branchId)) {
    throw AppError.badRequest('Select a valid branch');
  }
  if (auth.scope === 'branch' && !auth.branchIds.includes(branchId)) {
    throw AppError.forbidden('You cannot use a branch outside your assigned branches');
  }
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
  if (!branch) throw AppError.badRequest('Selected branch was not found or is inactive');
  return branch;
}

export async function findChildOr404(auth: AuthContext, childId: string): Promise<ChildRow> {
  if (!isRecordId(childId)) throw AppError.notFound('Child not found');

  if (auth.scope === 'assigned') {
    const assigned = await isChildAssignedToUser(auth, childId);
    if (!assigned) throw AppError.notFound('Child not found');
    const rows = await getDb()
      .select()
      .from(children)
      .where(and(eq(children.id, childId), eq(children.organizationId, auth.organizationId)))
      .limit(1);
    const child = rows[0];
    if (!child) throw AppError.notFound('Child not found');
    return child;
  }

  const conditions: SQL[] = [
    eq(children.id, childId),
    eq(children.organizationId, auth.organizationId),
  ];
  if (auth.scope === 'branch') {
    conditions.push(inArray(children.branchId, auth.branchIds));
  }

  const rows = await getDb()
    .select()
    .from(children)
    .where(and(...conditions))
    .limit(1);
  const child = rows[0];
  if (!child) throw AppError.notFound('Child not found');
  return child;
}

function assertEditable(child: ChildRow): void {
  if (child.isArchived) {
    throw AppError.conflict('This child record is archived. Restore it before making changes.');
  }
}

async function loadBranchMap(branchIds: string[]): Promise<Map<string, BranchRow>> {
  const unique = [...new Set(branchIds)];
  if (unique.length === 0) return new Map();
  const rows = await getDb().select().from(branches).where(inArray(branches.id, unique));
  return new Map(rows.map((branch) => [branch.id, branch]));
}

async function loadGuardiansByChild(
  childIds: string[],
): Promise<Map<string, GuardianRow[]>> {
  if (childIds.length === 0) return new Map();
  const rows = await getDb()
    .select()
    .from(guardians)
    .where(inArray(guardians.childId, childIds))
    .orderBy(desc(guardians.isPrimary), asc(guardians.createdAt), asc(guardians.name));
  const map = new Map<string, GuardianRow[]>();
  for (const guardian of rows) {
    const list = map.get(guardian.childId);
    if (list) list.push(guardian);
    else map.set(guardian.childId, [guardian]);
  }
  return map;
}

async function buildChildDto(child: ChildRow): Promise<ChildDto> {
  const db = getDb();
  const schoolPromise: Promise<SchoolRow[]> = child.schoolId
    ? db.select().from(schools).where(eq(schools.id, child.schoolId)).limit(1)
    : Promise.resolve([]);
  const [branchRows, guardianRows, schoolRows] = await Promise.all([
    db.select().from(branches).where(eq(branches.id, child.branchId)).limit(1),
    db
      .select()
      .from(guardians)
      .where(eq(guardians.childId, child.id))
      .orderBy(desc(guardians.isPrimary), asc(guardians.createdAt), asc(guardians.name)),
    schoolPromise,
  ]);
  const school = schoolRows[0];
  return toChildDto(
    child,
    branchRows[0] ?? branchFallback(child.branchId),
    guardianRows,
    school ? { name: school.name, code: school.code } : undefined,
  );
}

async function addHistory(
  auth: AuthContext,
  child: Pick<ChildRow, 'id' | 'branchId'>,
  input: {
    type: ChildHistoryType;
    title: string;
    description?: string;
    reason?: string;
    changes?: ChildHistoryChangeJson[];
  },
): Promise<void> {
  await getDb()
    .insert(childHistory)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: child.branchId,
      childId: child.id,
      type: input.type,
      title: input.title,
      description: input.description ?? null,
      reason: input.reason ?? null,
      changes: input.changes ?? [],
      actorId: auth.userId,
      actorName: auth.name,
      occurredAt: new Date(),
    });
}

async function auditChildEvent(
  auth: AuthContext,
  action: string,
  child: Pick<ChildRow, 'id' | 'branchId'>,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action,
    entityType: 'child',
    entityId: child.id,
    branchId: child.branchId,
    metadata: metadata ?? null,
  });
}

async function endActiveAssignments(
  auth: AuthContext,
  childId: string,
  reason: string,
): Promise<number> {
  const now = new Date();
  const rows = await getDb()
    .update(assignments)
    .set({
      status: 'ended',
      endedAt: now,
      endedBy: auth.userId,
      endedByName: auth.name,
      endedReason: reason,
    })
    .where(
      and(
        eq(assignments.organizationId, auth.organizationId),
        eq(assignments.childId, childId),
        eq(assignments.status, 'active'),
      ),
    )
    .returning({ id: assignments.id });
  return rows.length;
}

async function endActiveSponsorships(
  auth: AuthContext,
  childId: string,
  reason: string,
): Promise<number> {
  const rows = await getDb()
    .update(sponsorships)
    .set({
      status: 'ended',
      endDate: new Date(),
      endedReason: reason,
      endedBy: auth.userId,
    })
    .where(
      and(
        eq(sponsorships.organizationId, auth.organizationId),
        eq(sponsorships.childId, childId),
        eq(sponsorships.status, 'active'),
      ),
    )
    .returning({ id: sponsorships.id });
  return rows.length;
}

function normalizeGuardianInputs(guardianInputs: GuardianInput[]): NormalizedGuardian[] {
  const primaryIndex = guardianInputs.findIndex((guardian) => guardian.isPrimary);
  return guardianInputs.map((guardian, index) => ({
    name: guardian.name,
    relationship: guardian.relationship,
    phone: guardian.phone,
    altPhone: nullIfBlank(guardian.altPhone),
    email: nullIfBlank(guardian.email),
    nationalId: nullIfBlank(guardian.nationalId),
    occupation: nullIfBlank(guardian.occupation),
    address: nullIfBlank(guardian.address),
    isPrimary: primaryIndex === -1 ? index === 0 : index === primaryIndex,
    notes: nullIfBlank(guardian.notes),
  }));
}

export async function listChildren(
  auth: AuthContext,
  query: ListChildrenQuery,
): Promise<Paginated<ChildListItemDto>> {
  const db = getDb();
  const conditions: SQL[] = [eq(children.organizationId, auth.organizationId)];

  if (auth.scope === 'branch') {
    conditions.push(inArray(children.branchId, auth.branchIds));
  }
  if (auth.scope === 'assigned') {
    const ids = await assignedChildIds(auth);
    if (!ids || ids.length === 0) {
      return buildPaginated([], 0, query.page, query.pageSize);
    }
    conditions.push(inArray(children.id, ids));
  }

  if (query.branchId) {
    if (!isRecordId(query.branchId)) {
      throw AppError.badRequest('Invalid branch filter');
    }
    if (auth.scope === 'branch' && !auth.branchIds.includes(query.branchId)) {
      throw AppError.forbidden('You cannot view children outside your assigned branches');
    }
    conditions.push(eq(children.branchId, query.branchId));
  }

  if (!query.includeArchived) conditions.push(eq(children.isArchived, false));
  if (query.status) conditions.push(eq(children.status, query.status));
  if (query.schoolId) {
    if (!isRecordId(query.schoolId)) {
      throw AppError.badRequest('Invalid school filter');
    }
    conditions.push(eq(children.schoolId, query.schoolId));
  }
  if (query.className) {
    conditions.push(sql`lower(${children.className}) = lower(${query.className})`);
  }

  if (query.search) {
    const pattern = containsPattern(query.search);
    const searchOr: SQL[] = [
      ilike(children.officialId, pattern),
      ilike(children.firstName, pattern),
      ilike(children.lastName, pattern),
      ilike(children.otherNames, pattern),
    ];

    const guardianFilter: SQL[] = [
      eq(guardians.organizationId, auth.organizationId),
      or(
        ilike(guardians.name, pattern),
        ilike(guardians.phone, pattern),
        ilike(guardians.altPhone, pattern),
      )!,
    ];
    if (auth.scope === 'branch') {
      guardianFilter.push(inArray(guardians.branchId, auth.branchIds));
    }
    const guardianMatches = await db
      .select({ childId: guardians.childId })
      .from(guardians)
      .where(and(...guardianFilter));
    if (guardianMatches.length > 0) {
      searchOr.push(
        inArray(children.id, [...new Set(guardianMatches.map((match) => match.childId))]),
      );
    }

    conditions.push(or(...searchOr)!);
  }

  const where = and(...conditions);

  const [childRows, totalRows] = await Promise.all([
    db
      .select()
      .from(children)
      .where(where)
      .orderBy(asc(children.lastName), asc(children.firstName))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(children).where(where),
  ]);

  const childIds = childRows.map((child) => child.id);
  const schoolIds = [
    ...new Set(childRows.map((child) => child.schoolId).filter((id): id is string => Boolean(id))),
  ];
  const [branchMap, guardianMap, schoolRows] = await Promise.all([
    loadBranchMap(childRows.map((child) => child.branchId)),
    loadGuardiansByChild(childIds),
    schoolIds.length > 0
      ? db.select().from(schools).where(inArray(schools.id, schoolIds))
      : Promise.resolve([] as SchoolRow[]),
  ]);
  const schoolMap = new Map(schoolRows.map((school) => [school.id, school]));

  const items = childRows.map((child) => {
    const school = child.schoolId ? schoolMap.get(child.schoolId) : undefined;
    return toChildListItemDto(
      child,
      branchMap.get(child.branchId) ?? branchFallback(child.branchId),
      guardianMap.get(child.id) ?? [],
      school ? { name: school.name, code: school.code } : undefined,
    );
  });

  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function getChild(auth: AuthContext, childId: string): Promise<ChildDto> {
  const child = await findChildOr404(auth, childId);
  return buildChildDto(child);
}

export async function createChild(
  auth: AuthContext,
  input: CreateChildInput,
): Promise<ChildDto> {
  const db = getDb();
  const branch = await resolveActiveBranch(auth, input.branchId);

  const duplicateRows = await db
    .select({ id: children.id })
    .from(children)
    .where(
      and(
        eq(children.organizationId, auth.organizationId),
        eq(children.officialId, input.officialId),
      ),
    )
    .limit(1);
  if (duplicateRows.length > 0) {
    throw AppError.conflict('A child with this official ID already exists');
  }

  const childRows = await db
    .insert(children)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: branch.id,
      officialId: input.officialId,
      firstName: input.firstName,
      lastName: input.lastName,
      otherNames: nullIfBlank(input.otherNames),
      sex: input.sex,
      dateOfBirth: dateOnlyToDate(input.dateOfBirth),
      estimatedBirthDate: input.estimatedBirthDate ?? false,
      status: 'active',
      registrationDate: input.registrationDate
        ? dateOnlyToDate(input.registrationDate)
        : new Date(),
      district: nullIfBlank(input.district),
      sector: nullIfBlank(input.sector),
      cell: nullIfBlank(input.cell),
      village: nullIfBlank(input.village),
      address: nullIfBlank(input.address),
      healthNotes: nullIfBlank(input.healthNotes),
      notes: nullIfBlank(input.notes),
      createdBy: auth.userId,
    })
    .returning();

  const child = childRows[0];
  if (!child) throw new Error('Could not create child');

  const normalizedGuardians = normalizeGuardianInputs(input.guardians ?? []);
  try {
    if (normalizedGuardians.length > 0) {
      await db.insert(guardians).values(
        normalizedGuardians.map((guardian) => ({
          id: newId(),
          ...guardian,
          organizationId: child.organizationId,
          branchId: child.branchId,
          childId: child.id,
          createdBy: auth.userId,
        })),
      );
    }
  } catch (err) {
    // Avoid leaving a child record without the guardians submitted with it.
    await db.delete(children).where(eq(children.id, child.id)).catch(() => undefined);
    throw err;
  }

  await addHistory(auth, child, {
    type: 'created',
    title: 'Child registered',
    description: `Registered in ${branch.name}.`,
  });
  await auditChildEvent(auth, 'child.created', child, {
    guardianCount: normalizedGuardians.length,
  });

  return buildChildDto(child);
}

export async function updateChild(
  auth: AuthContext,
  childId: string,
  input: UpdateChildInput,
): Promise<ChildDto> {
  const child = await findChildOr404(auth, childId);
  assertEditable(child);

  const set: ChildEditSet = {};
  const changes: ChildHistoryChangeJson[] = [];

  const pushStringChange = (
    field: ChildEditStringField,
    current: string | null | undefined,
    next: string | undefined,
  ) => {
    if (next === undefined) return;
    const normalized = nullIfBlank(next);
    if ((normalized ?? null) === (current ?? null)) return;
    // firstName/lastName are required at the database level; the other string
    // fields accept NULL, so the shared slot is typed as nullable.
    (set as Partial<Record<ChildEditStringField, string | null>>)[field] = normalized;
    if (!SENSITIVE_CHANGE_FIELDS.has(field)) {
      changes.push({
        field,
        label: CHILD_FIELD_LABELS[field] ?? field,
        from: current ?? undefined,
        to: normalized ?? undefined,
      });
    } else {
      changes.push({ field, label: CHILD_FIELD_LABELS[field] ?? field });
    }
  };

  if (input.officialId !== undefined && input.officialId !== child.officialId) {
    const duplicateRows = await getDb()
      .select({ id: children.id })
      .from(children)
      .where(
        and(
          eq(children.organizationId, auth.organizationId),
          eq(children.officialId, input.officialId),
          ne(children.id, child.id),
        ),
      )
      .limit(1);
    if (duplicateRows.length > 0) {
      throw AppError.conflict('A child with this official ID already exists');
    }
    set.officialId = input.officialId;
    changes.push({
      field: 'officialId',
      label: CHILD_FIELD_LABELS.officialId!,
      from: child.officialId,
      to: input.officialId,
    });
  }

  pushStringChange('firstName', child.firstName, input.firstName);
  pushStringChange('lastName', child.lastName, input.lastName);
  pushStringChange('otherNames', child.otherNames, input.otherNames);
  pushStringChange('district', child.district, input.district);
  pushStringChange('sector', child.sector, input.sector);
  pushStringChange('cell', child.cell, input.cell);
  pushStringChange('village', child.village, input.village);
  pushStringChange('address', child.address, input.address);
  pushStringChange('healthNotes', child.healthNotes, input.healthNotes);
  pushStringChange('notes', child.notes, input.notes);

  if (input.sex !== undefined && input.sex !== child.sex) {
    set.sex = input.sex;
    changes.push({
      field: 'sex',
      label: CHILD_FIELD_LABELS.sex!,
      from: CHILD_SEX_LABELS[child.sex as ChildSex],
      to: CHILD_SEX_LABELS[input.sex],
    });
  }

  if (input.dateOfBirth !== undefined) {
    const currentDate = dateOnlyFromDate(child.dateOfBirth);
    if (input.dateOfBirth !== currentDate) {
      set.dateOfBirth = dateOnlyToDate(input.dateOfBirth);
      changes.push({
        field: 'dateOfBirth',
        label: CHILD_FIELD_LABELS.dateOfBirth!,
        from: currentDate,
        to: input.dateOfBirth,
      });
    }
  }

  if (
    input.estimatedBirthDate !== undefined &&
    input.estimatedBirthDate !== child.estimatedBirthDate
  ) {
    set.estimatedBirthDate = input.estimatedBirthDate;
    changes.push({
      field: 'estimatedBirthDate',
      label: CHILD_FIELD_LABELS.estimatedBirthDate!,
      from: child.estimatedBirthDate ? 'Yes' : 'No',
      to: input.estimatedBirthDate ? 'Yes' : 'No',
    });
  }

  if (input.registrationDate !== undefined) {
    const currentDate = dateOnlyFromDate(child.registrationDate);
    if (input.registrationDate !== currentDate) {
      set.registrationDate = dateOnlyToDate(input.registrationDate);
      changes.push({
        field: 'registrationDate',
        label: CHILD_FIELD_LABELS.registrationDate!,
        from: currentDate,
        to: input.registrationDate,
      });
    }
  }

  if (Object.keys(set).length === 0) {
    return buildChildDto(child);
  }

  const updatedRows = await getDb()
    .update(children)
    .set(set)
    .where(eq(children.id, child.id))
    .returning();
  const updated = updatedRows[0];
  if (!updated) throw AppError.notFound('Child not found');

  const changedFields = Object.keys(set);
  await addHistory(auth, updated, {
    type: 'updated',
    title: 'Profile updated',
    changes,
  });
  await auditChildEvent(auth, 'child.updated', updated, { fields: changedFields });

  return buildChildDto(updated);
}

export async function changeChildStatus(
  auth: AuthContext,
  childId: string,
  input: ChildStatusChangeInput,
): Promise<ChildDto> {
  const child = await findChildOr404(auth, childId);
  assertEditable(child);

  if (child.status === input.status) {
    throw AppError.badRequest('The child is already in this status');
  }

  const updatedRows = await getDb()
    .update(children)
    .set({ status: input.status })
    .where(eq(children.id, child.id))
    .returning();
  const updated = updatedRows[0];
  if (!updated) throw AppError.notFound('Child not found');

  let endedAssignments = 0;
  if (input.status !== 'active') {
    endedAssignments = await endActiveAssignments(
      auth,
      child.id,
      `Child status changed to ${CHILD_STATUS_LABELS[input.status]}`,
    );
  }

  await addHistory(auth, updated, {
    type: 'status_changed',
    title: 'Status changed',
    description: `Status changed from ${CHILD_STATUS_LABELS[child.status as ChildStatus]} to ${CHILD_STATUS_LABELS[input.status]}.`,
    reason: input.reason,
    changes: [
      {
        field: 'status',
        label: 'Status',
        from: CHILD_STATUS_LABELS[child.status as ChildStatus],
        to: CHILD_STATUS_LABELS[input.status],
      },
    ],
  });
  await auditChildEvent(auth, 'child.status_changed', updated, {
    from: child.status,
    to: input.status,
    endedAssignments,
  });

  return buildChildDto(updated);
}

export async function transferChild(
  auth: AuthContext,
  childId: string,
  input: TransferChildInput,
): Promise<ChildDto> {
  const db = getDb();
  const child = await findChildOr404(auth, childId);
  assertEditable(child);

  const target = await resolveActiveBranch(auth, input.branchId);
  if (target.id === child.branchId) {
    throw AppError.badRequest('The child is already assigned to this branch');
  }

  const currentBranchRows = await db
    .select()
    .from(branches)
    .where(eq(branches.id, child.branchId))
    .limit(1);
  const currentBranch = currentBranchRows[0];

  const updatedRows = await db
    .update(children)
    .set({ branchId: target.id })
    .where(eq(children.id, child.id))
    .returning();
  const updated = updatedRows[0];
  if (!updated) throw AppError.notFound('Child not found');

  await db.update(guardians).set({ branchId: target.id }).where(eq(guardians.childId, child.id));

  const transferReason = `Child transferred to ${target.name}`;
  const [endedAssignments, endedSponsorships] = await Promise.all([
    endActiveAssignments(auth, child.id, transferReason),
    endActiveSponsorships(auth, child.id, transferReason),
  ]);

  await addHistory(auth, updated, {
    type: 'branch_transferred',
    title: 'Transferred to another branch',
    description: `Moved from ${currentBranch?.name ?? 'the previous branch'} to ${target.name}.`,
    reason: input.reason,
    changes: [
      {
        field: 'branch',
        label: 'Branch',
        from: currentBranch?.name,
        to: target.name,
      },
    ],
  });
  await auditChildEvent(auth, 'child.transferred', updated, {
    fromBranchId: child.branchId,
    toBranchId: target.id,
    endedAssignments,
    endedSponsorships,
  });

  return buildChildDto(updated);
}

export async function archiveChild(
  auth: AuthContext,
  childId: string,
  input: ArchiveChildInput,
): Promise<ChildDto> {
  const child = await findChildOr404(auth, childId);
  if (child.isArchived) throw AppError.conflict('This child record is already archived');

  const updatedRows = await getDb()
    .update(children)
    .set({
      isArchived: true,
      archivedAt: new Date(),
      archivedBy: auth.userId,
    })
    .where(eq(children.id, child.id))
    .returning();
  const updated = updatedRows[0];
  if (!updated) throw AppError.notFound('Child not found');

  const [endedAssignments, endedSponsorships] = await Promise.all([
    endActiveAssignments(auth, child.id, 'Child record archived'),
    endActiveSponsorships(auth, child.id, 'Child record archived'),
  ]);

  await addHistory(auth, updated, {
    type: 'archived',
    title: 'Record archived',
    reason: input.reason,
  });
  await auditChildEvent(auth, 'child.archived', updated, {
    reasonProvided: true,
    endedAssignments,
    endedSponsorships,
  });

  return buildChildDto(updated);
}

export async function restoreChild(
  auth: AuthContext,
  childId: string,
  input: RestoreChildInput,
): Promise<ChildDto> {
  const child = await findChildOr404(auth, childId);
  if (!child.isArchived) throw AppError.conflict('This child record is not archived');

  const updatedRows = await getDb()
    .update(children)
    .set({ isArchived: false, archivedAt: null, archivedBy: null })
    .where(eq(children.id, child.id))
    .returning();
  const updated = updatedRows[0];
  if (!updated) throw AppError.notFound('Child not found');

  await addHistory(auth, updated, {
    type: 'restored',
    title: 'Record restored',
    reason: input.reason,
  });
  await auditChildEvent(auth, 'child.restored', updated);

  return buildChildDto(updated);
}

export async function deleteChild(
  auth: AuthContext,
  childId: string,
  input: DeleteChildInput,
): Promise<void> {
  const db = getDb();
  const child = await findChildOr404(auth, childId);

  if (input.confirmOfficialId.trim().toUpperCase() !== child.officialId) {
    throw AppError.badRequest('The official ID does not match this child record');
  }

  await auditChildEvent(auth, 'child.deleted', child, {
    officialId: child.officialId,
    name: `${child.firstName} ${child.lastName}`,
    reason: input.reason,
    wasArchived: child.isArchived,
  });

  await Promise.all([
    db.delete(guardians).where(eq(guardians.childId, child.id)),
    db.delete(childHistory).where(eq(childHistory.childId, child.id)),
    db.delete(assignments).where(eq(assignments.childId, child.id)),
    db.delete(sponsorships).where(eq(sponsorships.childId, child.id)),
    db.delete(attendance).where(eq(attendance.childId, child.id)),
    db.delete(academicRecords).where(eq(academicRecords.childId, child.id)),
    db.delete(documents).where(eq(documents.childId, child.id)),
  ]);
  await db.delete(children).where(eq(children.id, child.id));

  try {
    await rm(
      resolveStoredPath(path.posix.join(auth.organizationId, child.branchId, child.id)),
      { recursive: true, force: true },
    );
  } catch {
    // Local files only; remote storage providers manage their own objects.
  }
}

export async function listChildHistory(
  auth: AuthContext,
  childId: string,
  page: number,
  pageSize: number,
): Promise<Paginated<ChildHistoryDto>> {
  const db = getDb();
  const child = await findChildOr404(auth, childId);

  const where = and(
    eq(childHistory.childId, child.id),
    eq(childHistory.organizationId, auth.organizationId),
  );
  const [entries, totalRows] = await Promise.all([
    db
      .select()
      .from(childHistory)
      .where(where)
      .orderBy(desc(childHistory.occurredAt))
      .offset(paginationSkip(page, pageSize))
      .limit(pageSize),
    db.select({ total: count() }).from(childHistory).where(where),
  ]);

  return buildPaginated(
    entries.map(toChildHistoryDto),
    Number(totalRows[0]?.total ?? 0),
    page,
    pageSize,
  );
}

async function ensurePrimaryGuardian(childId: string): Promise<void> {
  const db = getDb();
  const primaryRows = await db
    .select({ id: guardians.id })
    .from(guardians)
    .where(and(eq(guardians.childId, childId), eq(guardians.isPrimary, true)))
    .limit(1);
  if (primaryRows.length > 0) return;
  const fallbackRows = await db
    .select({ id: guardians.id })
    .from(guardians)
    .where(eq(guardians.childId, childId))
    .orderBy(asc(guardians.createdAt))
    .limit(1);
  const fallback = fallbackRows[0];
  if (fallback) {
    await db.update(guardians).set({ isPrimary: true }).where(eq(guardians.id, fallback.id));
  }
}

async function loadGuardianOr404(
  auth: AuthContext,
  childId: string,
  guardianId: string,
): Promise<{ child: ChildRow; guardian: GuardianRow }> {
  const child = await findChildOr404(auth, childId);
  assertEditable(child);

  if (!isRecordId(guardianId)) throw AppError.notFound('Guardian not found');
  const rows = await getDb()
    .select()
    .from(guardians)
    .where(
      and(
        eq(guardians.id, guardianId),
        eq(guardians.childId, child.id),
        eq(guardians.organizationId, auth.organizationId),
      ),
    )
    .limit(1);
  const guardian = rows[0];
  if (!guardian) throw AppError.notFound('Guardian not found');

  return { child, guardian };
}

export async function addGuardian(
  auth: AuthContext,
  childId: string,
  input: GuardianInput,
): Promise<ChildDto> {
  const db = getDb();
  const child = await findChildOr404(auth, childId);
  assertEditable(child);

  const countRows = await db
    .select({ total: count() })
    .from(guardians)
    .where(eq(guardians.childId, child.id));
  const existingCount = Number(countRows[0]?.total ?? 0);
  const shouldBePrimary = input.isPrimary === true || existingCount === 0;

  if (shouldBePrimary) {
    await db
      .update(guardians)
      .set({ isPrimary: false })
      .where(eq(guardians.childId, child.id));
  }

  const guardianRows = await db
    .insert(guardians)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: child.branchId,
      childId: child.id,
      name: input.name,
      relationship: input.relationship,
      phone: input.phone,
      altPhone: nullIfBlank(input.altPhone),
      email: nullIfBlank(input.email),
      nationalId: nullIfBlank(input.nationalId),
      occupation: nullIfBlank(input.occupation),
      address: nullIfBlank(input.address),
      isPrimary: shouldBePrimary,
      notes: nullIfBlank(input.notes),
      createdBy: auth.userId,
    })
    .returning();
  const guardian = guardianRows[0];
  if (!guardian) throw new Error('Could not create guardian');

  await ensurePrimaryGuardian(child.id);

  await addHistory(auth, child, {
    type: 'guardian_added',
    title: 'Guardian added',
    description: `${input.name} (${GUARDIAN_RELATIONSHIP_LABELS[input.relationship]})`,
  });
  await auditChildEvent(auth, 'guardian.created', child, {
    guardianId: guardian.id,
  });

  return buildChildDto(child);
}

export async function updateGuardian(
  auth: AuthContext,
  childId: string,
  guardianId: string,
  input: GuardianUpdateInput,
): Promise<ChildDto> {
  const db = getDb();
  const { child, guardian } = await loadGuardianOr404(auth, childId, guardianId);

  const set: GuardianEditSet = {};
  const changes: ChildHistoryChangeJson[] = [];

  if (input.name !== undefined) set.name = input.name;
  if (input.phone !== undefined) set.phone = input.phone;
  if (input.altPhone !== undefined) set.altPhone = nullIfBlank(input.altPhone);
  if (input.email !== undefined) set.email = nullIfBlank(input.email);
  if (input.nationalId !== undefined) set.nationalId = nullIfBlank(input.nationalId);
  if (input.occupation !== undefined) set.occupation = nullIfBlank(input.occupation);
  if (input.address !== undefined) set.address = nullIfBlank(input.address);
  if (input.notes !== undefined) set.notes = nullIfBlank(input.notes);

  if (input.relationship !== undefined && input.relationship !== guardian.relationship) {
    set.relationship = input.relationship;
    changes.push({
      field: 'relationship',
      label: 'Relationship',
      from: GUARDIAN_RELATIONSHIP_LABELS[guardian.relationship as GuardianRelationship],
      to: GUARDIAN_RELATIONSHIP_LABELS[input.relationship],
    });
  }

  if (input.isPrimary === true) {
    await db
      .update(guardians)
      .set({ isPrimary: false })
      .where(and(eq(guardians.childId, child.id), ne(guardians.id, guardian.id)));
    set.isPrimary = true;
    if (!guardian.isPrimary) {
      changes.push({ field: 'isPrimary', label: 'Primary guardian', from: 'No', to: 'Yes' });
    }
  } else if (input.isPrimary === false && guardian.isPrimary) {
    const alternateRows = await db
      .select()
      .from(guardians)
      .where(and(eq(guardians.childId, child.id), ne(guardians.id, guardian.id)))
      .orderBy(asc(guardians.createdAt))
      .limit(1);
    const alternate = alternateRows[0];
    if (alternate) {
      set.isPrimary = false;
      await db.update(guardians).set({ isPrimary: true }).where(eq(guardians.id, alternate.id));
      changes.push({ field: 'isPrimary', label: 'Primary guardian', from: 'Yes', to: 'No' });
    }
  }

  if (Object.keys(set).length > 0) {
    await db.update(guardians).set(set).where(eq(guardians.id, guardian.id));
    await ensurePrimaryGuardian(child.id);

    await addHistory(auth, child, {
      type: 'guardian_updated',
      title: 'Guardian updated',
      changes,
    });
    await auditChildEvent(auth, 'guardian.updated', child, {
      guardianId: guardian.id,
      fields: Object.keys(set),
    });
  }

  return buildChildDto(child);
}

export async function removeGuardian(
  auth: AuthContext,
  childId: string,
  guardianId: string,
): Promise<ChildDto> {
  const db = getDb();
  const { child, guardian } = await loadGuardianOr404(auth, childId, guardianId);

  const remainingRows = await db
    .select({ total: count() })
    .from(guardians)
    .where(and(eq(guardians.childId, child.id), ne(guardians.id, guardian.id)));
  const remaining = Number(remainingRows[0]?.total ?? 0);
  if (remaining === 0) {
    throw AppError.conflict('A child record must keep at least one guardian');
  }

  await db.delete(guardians).where(eq(guardians.id, guardian.id));
  if (guardian.isPrimary) await ensurePrimaryGuardian(child.id);

  await addHistory(auth, child, {
    type: 'guardian_removed',
    title: 'Guardian removed',
    description: `${guardian.name} (${GUARDIAN_RELATIONSHIP_LABELS[guardian.relationship as GuardianRelationship]})`,
  });
  await auditChildEvent(auth, 'guardian.removed', child, {
    guardianId: guardian.id,
  });

  return buildChildDto(child);
}
