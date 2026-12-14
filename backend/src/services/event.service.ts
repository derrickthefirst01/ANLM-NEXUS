import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  type SQL,
} from 'drizzle-orm';
import {
  buildPaginated,
  paginationSkip,
  type ChildLookupDto,
  type EventDto,
  type EventInput,
  type EventStatus,
  type EventType,
  type EventUpdateInput,
  type Paginated,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import {
  attendance,
  branches,
  children,
  events,
  schools,
  type AttendanceRow,
  type BranchRow,
  type EventRow,
  type SchoolRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { isRecordId } from '../utils/ids';
import { containsPattern } from '../utils/search';
import { recordAudit } from './audit.service';
import {
  assignedChildIds,
  ensureBranchInScope,
  loadBranchMap,
  requireBranchAccess,
} from './access.service';

export interface ListEventsQuery {
  page: number;
  pageSize: number;
  search?: string;
  type?: EventType;
  status?: EventStatus;
  branchId?: string;
  from?: string;
  to?: string;
}

const nullable = (value: string | undefined): string | null | undefined =>
  value === undefined ? undefined : value.trim() === '' ? null : value.trim();

function baseFilter(auth: AuthContext, branchId?: string): SQL[] {
  const conditions: SQL[] = [eq(events.organizationId, auth.organizationId)];
  if (auth.scope === 'branch') {
    conditions.push(inArray(events.branchId, auth.branchIds));
  } else if (branchId) {
    ensureBranchInScope(auth, branchId);
    if (!isRecordId(branchId)) throw AppError.badRequest('Selected branch is invalid');
    conditions.push(eq(events.branchId, branchId));
  }
  return conditions;
}

export async function attendanceCounts(
  eventIds: string[],
): Promise<Map<string, { present: number; absent: number }>> {
  if (eventIds.length === 0) return new Map();
  const rows = await getDb()
    .select({
      eventId: attendance.eventId,
      status: attendance.status,
      total: count(),
    })
    .from(attendance)
    .where(inArray(attendance.eventId, eventIds))
    .groupBy(attendance.eventId, attendance.status);
  const map = new Map<string, { present: number; absent: number }>();
  for (const row of rows) {
    const counts = map.get(row.eventId) ?? { present: 0, absent: 0 };
    const value = Number(row.total);
    if (row.status === 'present') counts.present += value;
    else counts.absent += value;
    map.set(row.eventId, counts);
  }
  return map;
}

export function toEventDto(
  event: EventRow,
  branch: Pick<BranchRow, 'id' | 'name' | 'code'>,
  counts: { present: number; absent: number } = { present: 0, absent: 0 },
): EventDto {
  return {
    id: event.id,
    title: event.title,
    type: event.type as EventType,
    branch: { id: branch.id, name: branch.name, code: branch.code },
    date: new Date(event.date).toISOString().slice(0, 10),
    startTime: event.startTime ?? undefined,
    endTime: event.endTime ?? undefined,
    location: event.location ?? undefined,
    notes: event.notes ?? undefined,
    status: event.status as EventStatus,
    attendance: {
      present: counts.present,
      absent: counts.absent,
      marked: counts.present + counts.absent,
    },
    createdByName: event.createdByName ?? undefined,
    createdAt: event.createdAt
      ? new Date(event.createdAt).toISOString()
      : new Date(0).toISOString(),
    updatedAt: event.updatedAt
      ? new Date(event.updatedAt).toISOString()
      : new Date(0).toISOString(),
  };
}

async function buildEventDto(event: EventRow): Promise<EventDto> {
  const db = getDb();
  const [branchRows, counts] = await Promise.all([
    db.select().from(branches).where(eq(branches.id, event.branchId)).limit(1),
    attendanceCounts([event.id]),
  ]);
  const branch = branchRows[0];
  if (!branch) throw AppError.notFound('Event not found');
  return toEventDto(event, branch, counts.get(event.id));
}

export async function listEvents(
  auth: AuthContext,
  query: ListEventsQuery,
): Promise<Paginated<EventDto>> {
  const conditions = baseFilter(auth, query.branchId);

  if (query.type) conditions.push(eq(events.type, query.type));
  if (query.status) conditions.push(eq(events.status, query.status));
  if (query.search) {
    const pattern = containsPattern(query.search);
    conditions.push(or(ilike(events.title, pattern), ilike(events.location, pattern))!);
  }
  if (query.from) conditions.push(gte(events.date, new Date(`${query.from}T00:00:00.000Z`)));
  if (query.to) conditions.push(lte(events.date, new Date(`${query.to}T23:59:59.999Z`)));

  const where = and(...conditions);
  const db = getDb();
  const [eventRows, totalRows] = await Promise.all([
    db
      .select()
      .from(events)
      .where(where)
      .orderBy(desc(events.date), desc(events.createdAt))
      .offset(paginationSkip(query.page, query.pageSize))
      .limit(query.pageSize),
    db.select({ total: count() }).from(events).where(where),
  ]);

  const branchMap = await loadBranchMap(eventRows.map((event) => event.branchId));
  const counts = await attendanceCounts(eventRows.map((event) => event.id));

  const items: EventDto[] = [];
  for (const event of eventRows) {
    const branch = branchMap.get(event.branchId);
    if (!branch) continue;
    items.push(toEventDto(event, branch, counts.get(event.id)));
  }
  return buildPaginated(items, Number(totalRows[0]?.total ?? 0), query.page, query.pageSize);
}

export async function loadEvent(auth: AuthContext, eventId: string): Promise<EventRow> {
  if (!isRecordId(eventId)) throw AppError.notFound('Event not found');
  const rows = await getDb()
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organizationId, auth.organizationId)))
    .limit(1);
  const event = rows[0];
  if (!event) throw AppError.notFound('Event not found');
  ensureBranchInScope(auth, event.branchId);
  return event;
}

export async function getEvent(auth: AuthContext, eventId: string): Promise<EventDto> {
  return buildEventDto(await loadEvent(auth, eventId));
}

export async function createEvent(auth: AuthContext, input: EventInput): Promise<EventDto> {
  const branch = await requireBranchAccess(auth, input.branchId);

  const rows = await getDb()
    .insert(events)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: branch.id,
      title: input.title,
      type: input.type,
      date: new Date(`${input.date}T00:00:00.000Z`),
      startTime: nullable(input.startTime) ?? null,
      endTime: nullable(input.endTime) ?? null,
      location: nullable(input.location) ?? null,
      notes: nullable(input.notes) ?? null,
      status: input.status ?? 'scheduled',
      createdBy: auth.userId,
      createdByName: auth.name,
    })
    .returning();

  const event = rows[0];
  if (!event) throw new Error('Could not create event');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'event.created',
    entityType: 'event',
    entityId: event.id,
    branchId: branch.id,
    metadata: { type: event.type, date: input.date },
  });

  return toEventDto(event, branch);
}

export async function updateEvent(
  auth: AuthContext,
  eventId: string,
  input: EventUpdateInput,
): Promise<EventDto> {
  const event = await loadEvent(auth, eventId);

  const changes = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.type !== undefined ? { type: input.type } : {}),
    ...(input.date !== undefined ? { date: new Date(`${input.date}T00:00:00.000Z`) } : {}),
    ...(input.startTime !== undefined ? { startTime: nullable(input.startTime) } : {}),
    ...(input.endTime !== undefined ? { endTime: nullable(input.endTime) } : {}),
    ...(input.location !== undefined ? { location: nullable(input.location) } : {}),
    ...(input.notes !== undefined ? { notes: nullable(input.notes) } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
  };
  if (Object.keys(changes).length > 0) {
    await getDb().update(events).set(changes).where(eq(events.id, event.id));
  }

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'event.updated',
    entityType: 'event',
    entityId: event.id,
    branchId: event.branchId,
    metadata: { fields: Object.keys(input) },
  });

  return getEvent(auth, eventId);
}

export async function lookupChild(auth: AuthContext, rawOfficialId: string): Promise<ChildLookupDto> {
  const officialId = rawOfficialId.trim().toUpperCase();
  if (!officialId) throw AppError.badRequest('Enter a child ID');

  const conditions: SQL[] = [
    eq(children.organizationId, auth.organizationId),
    eq(children.officialId, officialId),
  ];
  if (auth.scope === 'branch') {
    conditions.push(inArray(children.branchId, auth.branchIds));
  }
  if (auth.scope === 'assigned') {
    conditions.push(inArray(children.id, (await assignedChildIds(auth)) ?? []));
  }

  const childRows = await getDb()
    .select()
    .from(children)
    .where(and(...conditions))
    .limit(1);
  const child = childRows[0];
  if (!child) throw AppError.notFound('No child matches this official ID');

  const [branchRows, schoolRows] = await Promise.all([
    getDb().select().from(branches).where(eq(branches.id, child.branchId)).limit(1),
    child.schoolId
      ? getDb().select().from(schools).where(eq(schools.id, child.schoolId)).limit(1)
      : Promise.resolve<SchoolRow[]>([]),
  ]);
  const branch = branchRows[0];
  const school = schoolRows[0];
  if (!branch) throw AppError.notFound('No child matches this official ID');

  return {
    id: child.id,
    officialId: child.officialId,
    firstName: child.firstName,
    lastName: child.lastName,
    otherNames: child.otherNames ?? undefined,
    status: child.status,
    isArchived: child.isArchived,
    branch: { id: branch.id, name: branch.name, code: branch.code },
    school: school ? { id: school.id, name: school.name } : undefined,
    className: child.className ?? undefined,
  };
}

export async function attendanceRecordsForEvent(eventId: string): Promise<AttendanceRow[]> {
  return getDb()
    .select()
    .from(attendance)
    .where(eq(attendance.eventId, eventId))
    .orderBy(asc(attendance.checkInAt));
}
