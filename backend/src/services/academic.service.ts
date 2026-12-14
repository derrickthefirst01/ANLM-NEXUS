import { and, asc, count, desc, eq, ilike, inArray, ne } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type AcademicRecordDto,
  type AcademicRecordInput,
  type AcademicRecordUpdateInput,
  type AcademicSubjectInput,
  type AcademicTerm,
  type GradingScaleEntryDto,
  type MissingAcademicRecordDto,
  type Paginated,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import {
  academicRecords,
  children,
  schools,
  systemSettings,
  type AcademicRecordRow,
  type AcademicSubjectJson,
  type ChildRow,
  type SchoolRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { toAcademicRecordDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { recordAudit } from './audit.service';
import { assignedChildIds } from './access.service';
import { findChildOr404 } from './child.service';

export interface ListAcademicsQuery {
  page: number;
  pageSize: number;
  childId?: string;
  schoolId?: string;
  academicYear?: string;
  term?: AcademicTerm;
  className?: string;
}

export interface MissingAcademicsQuery {
  academicYear: string;
  term: AcademicTerm;
  schoolId?: string;
  className?: string;
}

const SETTINGS_KEY = 'academic_settings';

export const DEFAULT_GRADING_SCALE: GradingScaleEntryDto[] = [
  { min: 80, grade: 'A', remark: 'Excellent' },
  { min: 70, grade: 'B', remark: 'Very good' },
  { min: 60, grade: 'C', remark: 'Good' },
  { min: 50, grade: 'D', remark: 'Satisfactory' },
  { min: 40, grade: 'E', remark: 'Needs improvement' },
  { min: 0, grade: 'F', remark: 'Unsatisfactory' },
];

/**
 * The child service resolves the caller's child row (with organization, branch
 * and assignment scoping applied). It is ported to Drizzle alongside this
 * module, so the resolved value is a `children` row.
 */
async function loadChildOr404(auth: AuthContext, childId: string): Promise<ChildRow> {
  return (await findChildOr404(auth, childId)) as unknown as ChildRow;
}

export async function getGradingScale(organizationId: string): Promise<GradingScaleEntryDto[]> {
  const rows = await getDb()
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(
      and(
        eq(systemSettings.organizationId, organizationId),
        eq(systemSettings.key, SETTINGS_KEY),
      ),
    )
    .limit(1);
  const setting = rows[0];
  const scale = (setting?.value as { gradingScale?: unknown } | null | undefined)?.gradingScale;
  if (!Array.isArray(scale) || scale.length === 0) return DEFAULT_GRADING_SCALE;
  const entries = scale.filter(
    (entry): entry is GradingScaleEntryDto =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as GradingScaleEntryDto).min === 'number' &&
      typeof (entry as GradingScaleEntryDto).grade === 'string' &&
      typeof (entry as GradingScaleEntryDto).remark === 'string',
  );
  if (entries.length === 0) return DEFAULT_GRADING_SCALE;
  return [...entries].sort((a, b) => b.min - a.min);
}

export function gradeFor(percent: number, scale: GradingScaleEntryDto[]): GradingScaleEntryDto {
  return (
    scale.find((entry) => percent >= entry.min) ??
    scale[scale.length - 1] ??
    DEFAULT_GRADING_SCALE[DEFAULT_GRADING_SCALE.length - 1]!
  );
}

function computeSubjects(
  subjects: AcademicSubjectInput[],
  scale: GradingScaleEntryDto[],
): { subjects: AcademicSubjectJson[]; average: number; grade: string } {
  const computed = subjects.map((subject) => {
    const percent = Math.round((subject.marks / subject.outOf) * 1000) / 10;
    return {
      name: subject.name.trim(),
      marks: subject.marks,
      outOf: subject.outOf,
      percent,
      grade: gradeFor(percent, scale).grade,
    };
  });
  const average =
    computed.length === 0
      ? 0
      : Math.round(
          (computed.reduce((sum, subject) => sum + subject.percent, 0) / computed.length) * 10,
        ) / 10;
  return { subjects: computed, average, grade: gradeFor(average, scale).grade };
}

async function loadContext(
  records: AcademicRecordRow[],
): Promise<{
  children: Map<string, ChildRow>;
  schools: Map<string, SchoolRow>;
}> {
  const db = getDb();
  const childIds = [...new Set(records.map((record) => record.childId))];
  const schoolIds = [...new Set(records.map((record) => record.schoolId))];
  const [childRows, schoolRows] = await Promise.all([
    db.select().from(children).where(inArray(children.id, childIds)),
    db.select().from(schools).where(inArray(schools.id, schoolIds)),
  ]);
  return {
    children: new Map(childRows.map((child) => [child.id, child])),
    schools: new Map(schoolRows.map((school) => [school.id, school])),
  };
}

function mapRecords(
  records: AcademicRecordRow[],
  childMap: Map<string, ChildRow>,
  schoolMap: Map<string, SchoolRow>,
): AcademicRecordDto[] {
  const items: AcademicRecordDto[] = [];
  for (const record of records) {
    const child = childMap.get(record.childId);
    const school = schoolMap.get(record.schoolId);
    if (!child || !school) continue;
    items.push(toAcademicRecordDto(record, child, school));
  }
  return items;
}

export async function listAcademicRecords(
  auth: AuthContext,
  query: ListAcademicsQuery,
): Promise<Paginated<AcademicRecordDto>> {
  const db = getDb();
  const conditions = [eq(academicRecords.organizationId, auth.organizationId)];

  if (auth.scope === 'branch') {
    conditions.push(inArray(academicRecords.branchId, auth.branchIds));
  }
  if (auth.scope === 'assigned') {
    const ids = await assignedChildIds(auth);
    if (ids) conditions.push(inArray(academicRecords.childId, ids));
  }
  if (query.childId) {
    await loadChildOr404(auth, query.childId);
    conditions.push(eq(academicRecords.childId, query.childId));
  }
  if (query.schoolId) conditions.push(eq(academicRecords.schoolId, query.schoolId));
  if (query.academicYear) conditions.push(eq(academicRecords.academicYear, query.academicYear));
  if (query.term) conditions.push(eq(academicRecords.term, query.term));
  if (query.className) {
    conditions.push(ilike(academicRecords.className, exactPattern(query.className)));
  }

  const where = and(...conditions);

  const [records, totalRows] = await Promise.all([
    db
      .select()
      .from(academicRecords)
      .where(where)
      .orderBy(desc(academicRecords.academicYear), desc(academicRecords.createdAt))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(academicRecords).where(where),
  ]);

  const { children: childMap, schools: schoolMap } = await loadContext(records);
  return buildPaginated(
    mapRecords(records, childMap, schoolMap),
    Number(totalRows[0]?.total ?? 0),
    query.page,
    query.pageSize,
  );
}

/** LIKE pattern matching the value exactly, ignoring case (wildcards escaped). */
function exactPattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export async function listChildAcademicRecords(
  auth: AuthContext,
  childId: string,
): Promise<AcademicRecordDto[]> {
  const db = getDb();
  const child = await loadChildOr404(auth, childId);
  const records = await db
    .select()
    .from(academicRecords)
    .where(
      and(
        eq(academicRecords.organizationId, auth.organizationId),
        eq(academicRecords.childId, child.id),
      ),
    )
    .orderBy(desc(academicRecords.academicYear), desc(academicRecords.createdAt));
  const schoolRows = await db
    .select()
    .from(schools)
    .where(inArray(schools.id, records.map((record) => record.schoolId)));
  const schoolMap = new Map(schoolRows.map((school) => [school.id, school]));
  return mapRecords(records, new Map([[child.id, child]]), schoolMap);
}

async function requireActiveSchool(
  auth: AuthContext,
  schoolId: string,
  child: ChildRow,
): Promise<SchoolRow> {
  if (!isRecordId(schoolId)) throw AppError.badRequest('Select a valid school');
  const rows = await getDb()
    .select()
    .from(schools)
    .where(and(eq(schools.id, schoolId), eq(schools.organizationId, auth.organizationId)))
    .limit(1);
  const school = rows[0];
  if (!school) throw AppError.badRequest('Selected school was not found');
  if (!school.isActive) throw AppError.badRequest('Selected school is inactive');
  if (school.branchId !== child.branchId) {
    throw AppError.badRequest('The school must belong to the child\u2019s branch');
  }
  return school;
}

async function syncChildEnrollment(
  child: ChildRow,
  school: SchoolRow,
  className: string,
  academicYear: string,
): Promise<void> {
  await getDb()
    .update(children)
    .set({ schoolId: school.id, className, academicYear })
    .where(eq(children.id, child.id));
}

export async function createAcademicRecord(
  auth: AuthContext,
  input: AcademicRecordInput,
): Promise<AcademicRecordDto> {
  const db = getDb();
  const child = await loadChildOr404(auth, input.childId);
  if (child.isArchived) throw AppError.badRequest('Archived children cannot receive new academic records');

  const school = await requireActiveSchool(auth, input.schoolId, child);

  const existing = await db
    .select({ id: academicRecords.id })
    .from(academicRecords)
    .where(
      and(
        eq(academicRecords.childId, child.id),
        eq(academicRecords.academicYear, input.academicYear),
        eq(academicRecords.term, input.term),
      ),
    )
    .limit(1);
  if (existing.length > 0) {
    throw AppError.conflict(
      'An academic record already exists for this child, year and term. Edit the existing record instead.',
    );
  }

  const scale = await getGradingScale(auth.organizationId);
  const { subjects, average, grade } = computeSubjects(input.subjects, scale);

  const rows = await db
    .insert(academicRecords)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: child.branchId,
      childId: child.id,
      schoolId: school.id,
      academicYear: input.academicYear,
      term: input.term,
      className: input.className,
      subjects,
      average,
      grade,
      teacherComment: input.teacherComment?.trim() || null,
      recordedBy: auth.userId,
      recordedByName: auth.name,
    })
    .returning();

  const record = rows[0];
  if (!record) throw new Error('Could not create academic record');

  await syncChildEnrollment(child, school, input.className, input.academicYear);

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'academic_record.created',
    entityType: 'academic_record',
    entityId: record.id,
    branchId: child.branchId,
    metadata: {
      childId: child.id,
      academicYear: input.academicYear,
      term: input.term,
      average,
      grade,
    },
  });

  return toAcademicRecordDto(record, child, school);
}

async function loadRecord(auth: AuthContext, recordId: string): Promise<AcademicRecordRow> {
  if (!isRecordId(recordId)) throw AppError.notFound('Academic record not found');
  const rows = await getDb()
    .select()
    .from(academicRecords)
    .where(
      and(
        eq(academicRecords.id, recordId),
        eq(academicRecords.organizationId, auth.organizationId),
      ),
    )
    .limit(1);
  const record = rows[0];
  if (!record) throw AppError.notFound('Academic record not found');
  if (auth.scope === 'branch' && !auth.branchIds.includes(record.branchId)) {
    throw AppError.notFound('Academic record not found');
  }
  if (auth.scope === 'assigned') {
    const child = await loadChildOr404(auth, record.childId).catch(() => null);
    if (!child) throw AppError.notFound('Academic record not found');
  }
  return record;
}

export async function updateAcademicRecord(
  auth: AuthContext,
  recordId: string,
  input: AcademicRecordUpdateInput,
): Promise<AcademicRecordDto> {
  const db = getDb();
  const record = await loadRecord(auth, recordId);
  const child = await loadChildOr404(auth, record.childId);

  let school: SchoolRow | undefined;
  if (input.schoolId) {
    school = await requireActiveSchool(auth, input.schoolId, child);
  } else {
    const schoolRows = await db
      .select()
      .from(schools)
      .where(
        and(eq(schools.id, record.schoolId), eq(schools.organizationId, auth.organizationId)),
      )
      .limit(1);
    school = schoolRows[0];
  }
  if (!school) throw AppError.badRequest('Selected school was not found');

  const academicYear = input.academicYear ?? record.academicYear;
  const term = input.term ?? record.term;
  const duplicate = await db
    .select({ id: academicRecords.id })
    .from(academicRecords)
    .where(
      and(
        ne(academicRecords.id, record.id),
        eq(academicRecords.childId, record.childId),
        eq(academicRecords.academicYear, academicYear),
        eq(academicRecords.term, term),
      ),
    )
    .limit(1);
  if (duplicate.length > 0) {
    throw AppError.conflict('Another record already exists for this child, year and term');
  }

  const scale = await getGradingScale(auth.organizationId);
  const computed = input.subjects
    ? computeSubjects(input.subjects, scale)
    : {
        subjects: record.subjects,
        average: record.average,
        grade: record.grade,
      };

  const rows = await db
    .update(academicRecords)
    .set({
      schoolId: school.id,
      academicYear,
      term,
      className: input.className ?? record.className,
      subjects: computed.subjects,
      average: computed.average,
      grade: computed.grade,
      ...(input.teacherComment !== undefined
        ? { teacherComment: input.teacherComment.trim() || null }
        : {}),
      recordedBy: auth.userId,
      recordedByName: auth.name,
    })
    .where(eq(academicRecords.id, record.id))
    .returning();

  const updated = rows[0];
  if (!updated) throw AppError.notFound('Academic record not found');

  await syncChildEnrollment(
    child,
    school,
    updated.className,
    updated.academicYear,
  );

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'academic_record.updated',
    entityType: 'academic_record',
    entityId: record.id,
    branchId: record.branchId,
    metadata: {
      childId: record.childId,
      academicYear: updated.academicYear,
      term: updated.term,
      fields: Object.keys(input),
    },
  });

  return toAcademicRecordDto(updated, child, school);
}

export async function listMissingAcademicRecords(
  auth: AuthContext,
  query: MissingAcademicsQuery,
): Promise<MissingAcademicRecordDto[]> {
  const db = getDb();
  const childConditions = [
    eq(children.organizationId, auth.organizationId),
    eq(children.isArchived, false),
    eq(children.status, 'active'),
  ];
  if (auth.scope === 'branch') {
    childConditions.push(inArray(children.branchId, auth.branchIds));
  }
  if (auth.scope === 'assigned') {
    const ids = await assignedChildIds(auth);
    if (ids) childConditions.push(inArray(children.id, ids));
  }
  if (query.schoolId) childConditions.push(eq(children.schoolId, query.schoolId));
  if (query.className) {
    childConditions.push(ilike(children.className, exactPattern(query.className)));
  }

  const childRows = await db
    .select()
    .from(children)
    .where(and(...childConditions))
    .orderBy(asc(children.officialId))
    .limit(1000);
  if (childRows.length === 0) return [];

  const existing = await db
    .select({ childId: academicRecords.childId })
    .from(academicRecords)
    .where(
      and(
        eq(academicRecords.organizationId, auth.organizationId),
        eq(academicRecords.academicYear, query.academicYear),
        eq(academicRecords.term, query.term),
        inArray(academicRecords.childId, childRows.map((child) => child.id)),
      ),
    );
  const recorded = new Set(existing.map((row) => row.childId));

  const missing = childRows.filter((child) => !recorded.has(child.id));
  if (missing.length === 0) return [];

  const schoolRows = await db
    .select()
    .from(schools)
    .where(
      inArray(
        schools.id,
        missing.map((child) => child.schoolId).filter((id): id is string => Boolean(id)),
      ),
    );
  const schoolMap = new Map(schoolRows.map((school) => [school.id, school]));

  return missing.map((child) => {
    const school = child.schoolId ? schoolMap.get(child.schoolId) : undefined;
    return {
      child: {
        id: child.id,
        officialId: child.officialId,
        firstName: child.firstName,
        lastName: child.lastName,
        status: child.status,
        isArchived: child.isArchived,
      },
      school: school ? { id: school.id, name: school.name } : undefined,
      className: child.className ?? undefined,
      academicYear: query.academicYear,
      term: query.term,
    };
  });
}
