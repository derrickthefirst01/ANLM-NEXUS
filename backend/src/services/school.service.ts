import { and, asc, count, eq, ilike, inArray, ne, or, type SQL } from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type Paginated,
  type SchoolCreateInput,
  type SchoolDto,
  type SchoolType,
  type SchoolUpdateInput,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import { children, schools, type BranchRow, type SchoolRow } from '../db/schema';
import { AppError } from '../utils/app-error';
import { toSchoolDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import { ensureBranchInScope, loadBranchMap, requireBranchAccess } from './access.service';

export interface ListSchoolsQuery {
  page: number;
  pageSize: number;
  search?: string;
  status?: 'active' | 'inactive';
  type?: SchoolType;
  branchId?: string;
}

const nullable = (value: string | undefined): string | null | undefined =>
  value === undefined ? undefined : value.trim() === '' ? null : value.trim();

function baseFilter(auth: AuthContext, branchId?: string): SQL[] {
  const conditions: SQL[] = [eq(schools.organizationId, auth.organizationId)];
  if (auth.scope === 'branch') {
    conditions.push(inArray(schools.branchId, auth.branchIds));
  } else if (branchId) {
    ensureBranchInScope(auth, branchId);
    if (!isRecordId(branchId)) throw AppError.badRequest('Selected branch is invalid');
    conditions.push(eq(schools.branchId, branchId));
  }
  return conditions;
}

async function childrenCounts(schoolIds: string[]): Promise<Map<string, number>> {
  if (schoolIds.length === 0) return new Map();
  const rows = await getDb()
    .select({ schoolId: children.schoolId, total: count() })
    .from(children)
    .where(and(inArray(children.schoolId, schoolIds), eq(children.isArchived, false)))
    .groupBy(children.schoolId);
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.schoolId) counts.set(row.schoolId, Number(row.total));
  }
  return counts;
}

async function loadSchool(auth: AuthContext, schoolId: string): Promise<SchoolRow> {
  if (!isRecordId(schoolId)) throw AppError.notFound('School not found');
  const rows = await getDb()
    .select()
    .from(schools)
    .where(and(eq(schools.id, schoolId), eq(schools.organizationId, auth.organizationId)))
    .limit(1);
  const school = rows[0];
  if (!school) throw AppError.notFound('School not found');
  ensureBranchInScope(auth, school.branchId);
  return school;
}

export async function listSchools(
  auth: AuthContext,
  query: ListSchoolsQuery,
): Promise<Paginated<SchoolDto>> {
  const db = getDb();
  const conditions = baseFilter(auth, query.branchId);

  if (query.status) conditions.push(eq(schools.isActive, query.status === 'active'));
  if (query.type) conditions.push(eq(schools.type, query.type));
  if (query.search) {
    const pattern = containsPattern(query.search);
    conditions.push(
      or(
        ilike(schools.name, pattern),
        ilike(schools.code, pattern),
        ilike(schools.location, pattern),
        ilike(schools.contactPerson, pattern),
      )!,
    );
  }

  const where = and(...conditions);

  const [schoolRows, totalRows] = await Promise.all([
    db
      .select()
      .from(schools)
      .where(where)
      .orderBy(asc(schools.name))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(schools).where(where),
  ]);

  const branchMap = await loadBranchMap(schoolRows.map((school) => school.branchId));
  const counts = await childrenCounts(schoolRows.map((school) => school.id));

  const items: SchoolDto[] = [];
  for (const school of schoolRows) {
    const branch = branchMap.get(school.branchId);
    if (!branch) continue;
    items.push(toSchoolDto(school, branch, counts.get(school.id) ?? 0));
  }

  return buildPaginated(
    items,
    Number(totalRows[0]?.total ?? 0),
    query.page,
    query.pageSize,
  );
}

export async function listSchoolOptions(
  auth: AuthContext,
): Promise<{ id: string; name: string; code: string; branchId: string }[]> {
  const conditions = baseFilter(auth);
  conditions.push(eq(schools.isActive, true));
  const schoolRows = await getDb()
    .select()
    .from(schools)
    .where(and(...conditions))
    .orderBy(asc(schools.name));
  return schoolRows.map((school) => ({
    id: school.id,
    name: school.name,
    code: school.code,
    branchId: school.branchId,
  }));
}

export async function getSchool(auth: AuthContext, schoolId: string): Promise<SchoolDto> {
  const school = await loadSchool(auth, schoolId);
  const branch = await loadBranchMap([school.branchId]).then((map) =>
    map.get(school.branchId),
  );
  if (!branch) throw AppError.notFound('School not found');
  const counts = await childrenCounts([school.id]);
  return toSchoolDto(school, branch, counts.get(school.id) ?? 0);
}

export async function createSchool(
  auth: AuthContext,
  input: SchoolCreateInput,
): Promise<SchoolDto> {
  const db = getDb();
  const branch = await requireBranchAccess(auth, input.branchId);

  const existing = await db
    .select({ id: schools.id })
    .from(schools)
    .where(
      and(eq(schools.organizationId, auth.organizationId), eq(schools.code, input.code)),
    )
    .limit(1);
  if (existing.length > 0) throw AppError.conflict('A school with this code already exists');

  const rows = await db
    .insert(schools)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: branch.id,
      name: input.name,
      code: input.code,
      type: input.type,
      location: nullable(input.location) ?? null,
      sector: nullable(input.sector) ?? null,
      phone: nullable(input.phone) ?? null,
      email: nullable(input.email) ?? null,
      contactPerson: nullable(input.contactPerson) ?? null,
      notes: nullable(input.notes) ?? null,
      isActive: input.isActive ?? true,
      createdBy: auth.userId,
    })
    .returning();

  const school = rows[0];
  if (!school) throw new Error('Could not create school');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'school.created',
    entityType: 'school',
    entityId: school.id,
    branchId: branch.id,
    metadata: { code: school.code, type: school.type },
  });

  return toSchoolDto(school, branch, 0);
}

export async function updateSchool(
  auth: AuthContext,
  schoolId: string,
  input: SchoolUpdateInput,
): Promise<SchoolDto> {
  const db = getDb();
  const school = await loadSchool(auth, schoolId);

  let branch: BranchRow | undefined;
  if (input.branchId && input.branchId !== school.branchId) {
    branch = await requireBranchAccess(auth, input.branchId);
    const childRows = await db
      .select({ total: count() })
      .from(children)
      .where(and(eq(children.schoolId, school.id), eq(children.isArchived, false)));
    if (Number(childRows[0]?.total ?? 0) > 0) {
      throw AppError.conflict('Move enrolled children before moving this school to another branch');
    }
  }

  if (input.code && input.code !== school.code) {
    const existing = await db
      .select({ id: schools.id })
      .from(schools)
      .where(
        and(
          eq(schools.organizationId, auth.organizationId),
          eq(schools.code, input.code),
          ne(schools.id, school.id),
        ),
      )
      .limit(1);
    if (existing.length > 0) throw AppError.conflict('A school with this code already exists');
  }

  await db
    .update(schools)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.branchId !== undefined && branch ? { branchId: branch.id } : {}),
      ...(input.location !== undefined ? { location: nullable(input.location) } : {}),
      ...(input.sector !== undefined ? { sector: nullable(input.sector) } : {}),
      ...(input.phone !== undefined ? { phone: nullable(input.phone) } : {}),
      ...(input.email !== undefined ? { email: nullable(input.email) } : {}),
      ...(input.contactPerson !== undefined
        ? { contactPerson: nullable(input.contactPerson) }
        : {}),
      ...(input.notes !== undefined ? { notes: nullable(input.notes) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    })
    .where(eq(schools.id, school.id));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'school.updated',
    entityType: 'school',
    entityId: school.id,
    branchId: branch?.id ?? school.branchId,
    metadata: { fields: Object.keys(input) },
  });

  return getSchool(auth, schoolId);
}

export { loadSchool };
