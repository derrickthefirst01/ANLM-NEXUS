import { and, count, desc, eq, inArray } from 'drizzle-orm';
import {
  type AttendanceMethod,
  type AttendanceRecordDto,
  type AttendanceRecordInput,
  type AttendanceStatus,
  type AttendanceSummaryDto,
  type AttendanceSyncInput,
  type AttendanceSyncResultDto,
  type ChildAttendanceDto,
  type EventAttendanceDto,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import {
  attendance,
  branches,
  children,
  events,
  type AttendanceRow,
  type ChildRow,
  type EventRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { isRecordId } from '../utils/ids';
import { assignedChildIds } from './access.service';
import { recordAudit } from './audit.service';
import { findChildOr404 } from './child.service';
import { attendanceRecordsForEvent, loadEvent, toEventDto } from './event.service';

export interface CorrectAttendanceInput {
  status?: AttendanceStatus;
  notes?: string;
}

function eventSummary(event: EventRow): AttendanceRecordDto['event'] {
  return {
    id: event.id,
    title: event.title,
    type: event.type as AttendanceRecordDto['event']['type'],
    date: new Date(event.date).toISOString().slice(0, 10),
  };
}

function toAttendanceRecordDto(
  record: AttendanceRow,
  event: EventRow,
  child: Pick<ChildRow, 'id' | 'officialId' | 'firstName' | 'lastName'>,
): AttendanceRecordDto {
  return {
    id: record.id,
    event: eventSummary(event),
    child: {
      id: child.id,
      officialId: child.officialId,
      firstName: child.firstName,
      lastName: child.lastName,
    },
    status: record.status as AttendanceStatus,
    checkInAt: new Date(record.checkInAt).toISOString(),
    recordedByName: record.recordedByName ?? undefined,
    method: record.method as AttendanceMethod,
    notes: record.notes ?? undefined,
    createdAt: record.createdAt
      ? new Date(record.createdAt).toISOString()
      : new Date(record.checkInAt).toISOString(),
  };
}

async function resolveChild(
  auth: AuthContext,
  event: EventRow,
  input: AttendanceRecordInput,
): Promise<ChildRow> {
  let child: ChildRow | null = null;
  if (input.childId) {
    child = await findChildOr404(auth, input.childId);
  } else if (input.officialId) {
    const conditions = [
      eq(children.organizationId, auth.organizationId),
      eq(children.officialId, input.officialId.trim().toUpperCase()),
    ];
    if (auth.scope === 'assigned') {
      conditions.push(inArray(children.id, (await assignedChildIds(auth)) ?? []));
    }
    const rows = await getDb()
      .select()
      .from(children)
      .where(and(...conditions))
      .limit(1);
    child = rows[0] ?? null;
  }
  if (!child) throw AppError.notFound('Child not found');
  if (child.isArchived) throw AppError.badRequest('Archived children cannot be marked for attendance');
  if (child.branchId !== event.branchId) {
    throw AppError.badRequest('This child belongs to a different branch than the event');
  }
  return child;
}

function isDuplicateKey(error: unknown): error is { code: string | number } {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return code === '23505' || code === 23505;
}

interface RecordOutcome {
  record: AttendanceRow;
  duplicate: boolean;
}

async function recordOne(
  auth: AuthContext,
  event: EventRow,
  input: AttendanceRecordInput,
  method: AttendanceMethod,
): Promise<RecordOutcome> {
  if (event.status === 'cancelled') {
    throw AppError.badRequest('Attendance cannot be recorded for a cancelled event');
  }

  const child = await resolveChild(auth, event, input);

  if (input.clientUuid) {
    const existingUuidRows = await getDb()
      .select()
      .from(attendance)
      .where(
        and(
          eq(attendance.organizationId, auth.organizationId),
          eq(attendance.clientUuid, input.clientUuid),
        ),
      )
      .limit(1);
    const existingUuid = existingUuidRows[0];
    if (existingUuid) return { record: existingUuid, duplicate: true };
  }

  const checkInAt = input.checkInAt ? new Date(input.checkInAt) : new Date();

  try {
    const inserted = await getDb()
      .insert(attendance)
      .values({
        id: newId(),
        organizationId: auth.organizationId,
        branchId: event.branchId,
        eventId: event.id,
        childId: child.id,
        status: input.status,
        checkInAt,
        recordedBy: auth.userId,
        recordedByName: auth.name,
        method,
        clientUuid: input.clientUuid ?? null,
        notes: input.notes?.trim() || null,
      })
      .returning();
    const created = inserted[0];
    if (!created) throw new Error('Could not record attendance');
    return { record: created, duplicate: false };
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const existingRows = await getDb()
      .select()
      .from(attendance)
      .where(and(eq(attendance.eventId, event.id), eq(attendance.childId, child.id)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw error;
    return { record: existing, duplicate: true };
  }
}

export async function recordAttendance(
  auth: AuthContext,
  input: AttendanceRecordInput,
): Promise<AttendanceRecordDto> {
  const event = await loadEvent(auth, input.eventId);
  const method: AttendanceMethod = input.officialId && !input.childId ? 'id_lookup' : 'manual';
  const { record, duplicate } = await recordOne(auth, event, input, method);

  if (duplicate && !input.clientUuid) {
    throw AppError.conflict(
      'Attendance is already marked for this child at this event. Use a correction to change it.',
    );
  }

  if (!duplicate) {
    await recordAudit({
      organizationId: auth.organizationId,
      actor: { id: auth.userId, name: auth.name, email: auth.email },
      action: 'attendance.recorded',
      entityType: 'attendance',
      entityId: record.id,
      branchId: event.branchId,
      metadata: { eventId: event.id, status: record.status, method },
    });
  }

  const childRows = await getDb()
    .select()
    .from(children)
    .where(eq(children.id, record.childId))
    .limit(1);
  const child = childRows[0];
  if (!child) throw AppError.notFound('Child not found');
  return toAttendanceRecordDto(record, event, child);
}

export async function syncAttendance(
  auth: AuthContext,
  input: AttendanceSyncInput,
): Promise<AttendanceSyncResultDto> {
  const result: AttendanceSyncResultDto = { saved: 0, duplicates: 0, failed: [] };
  const eventCache = new Map<string, EventRow>();

  for (const item of input.records) {
    try {
      let event = eventCache.get(item.eventId);
      if (!event) {
        event = await loadEvent(auth, item.eventId);
        eventCache.set(item.eventId, event);
      }
      const { duplicate } = await recordOne(auth, event, item, 'offline_sync');
      if (duplicate) result.duplicates += 1;
      else result.saved += 1;
    } catch (error) {
      result.failed.push({
        clientUuid: item.clientUuid ?? `${item.eventId}:${item.officialId ?? item.childId ?? '?'}`,
        message: error instanceof Error ? error.message : 'Could not save this record',
      });
    }
  }

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'attendance.synced',
    entityType: 'attendance',
    entityId: 'offline-sync',
    metadata: {
      saved: result.saved,
      duplicates: result.duplicates,
      failed: result.failed.length,
    },
  });

  return result;
}

export async function getEventAttendance(
  auth: AuthContext,
  eventId: string,
): Promise<EventAttendanceDto> {
  const event = await loadEvent(auth, eventId);
  const records = await attendanceRecordsForEvent(event.id);
  const childIds = [...new Set(records.map((record) => record.childId))];
  const db = getDb();
  const childRows = await db.select().from(children).where(inArray(children.id, childIds));
  const childMap = new Map(childRows.map((child) => [child.id, child]));
  const branchRows = await db
    .select()
    .from(branches)
    .where(eq(branches.id, event.branchId))
    .limit(1);
  const branch = branchRows[0];
  if (!branch) throw AppError.notFound('Event not found');

  const items: AttendanceRecordDto[] = [];
  for (const record of records) {
    const child = childMap.get(record.childId);
    if (!child) continue;
    items.push(toAttendanceRecordDto(record, event, child));
  }
  const present = items.filter((item) => item.status === 'present').length;
  const absent = items.length - present;

  return {
    event: toEventDto(event, branch, { present, absent }),
    counts: { present, absent, marked: items.length },
    records: items,
  };
}

export async function childAttendanceSummary(childId: string): Promise<AttendanceSummaryDto> {
  const rows = await getDb()
    .select({ status: attendance.status, total: count() })
    .from(attendance)
    .where(eq(attendance.childId, childId))
    .groupBy(attendance.status);
  const present = Number(rows.find((row) => row.status === 'present')?.total ?? 0);
  const absent = Number(rows.find((row) => row.status === 'absent')?.total ?? 0);
  const total = present + absent;
  return {
    present,
    absent,
    total,
    percent: total === 0 ? null : Math.round((present / total) * 1000) / 10,
  };
}

export async function getChildAttendance(
  auth: AuthContext,
  childId: string,
): Promise<{ records: ChildAttendanceDto[]; summary: AttendanceSummaryDto }> {
  const child = await findChildOr404(auth, childId);
  const db = getDb();
  const records = await db
    .select()
    .from(attendance)
    .where(
      and(
        eq(attendance.organizationId, auth.organizationId),
        eq(attendance.childId, child.id),
      ),
    )
    .orderBy(desc(attendance.checkInAt))
    .limit(200);

  const eventIds = [...new Set(records.map((record) => record.eventId))];
  const eventRows = await db.select().from(events).where(inArray(events.id, eventIds));
  const eventMap = new Map(eventRows.map((event) => [event.id, event]));

  const items: ChildAttendanceDto[] = [];
  for (const record of records) {
    const event = eventMap.get(record.eventId);
    if (!event) continue;
    items.push({
      id: record.id,
      event: eventSummary(event),
      status: record.status as AttendanceStatus,
      checkInAt: new Date(record.checkInAt).toISOString(),
      recordedByName: record.recordedByName ?? undefined,
    });
  }
  return { records: items, summary: await childAttendanceSummary(child.id) };
}

export async function correctAttendance(
  auth: AuthContext,
  attendanceId: string,
  input: CorrectAttendanceInput,
): Promise<AttendanceRecordDto> {
  if (!isRecordId(attendanceId)) throw AppError.notFound('Attendance record not found');
  const db = getDb();
  const rows = await db
    .select()
    .from(attendance)
    .where(
      and(eq(attendance.id, attendanceId), eq(attendance.organizationId, auth.organizationId)),
    )
    .limit(1);
  const record = rows[0];
  if (!record) throw AppError.notFound('Attendance record not found');
  if (auth.scope === 'branch' && !auth.branchIds.includes(record.branchId)) {
    throw AppError.notFound('Attendance record not found');
  }

  const eventRows = await db
    .select()
    .from(events)
    .where(eq(events.id, record.eventId))
    .limit(1);
  const event = eventRows[0];
  if (!event) throw AppError.notFound('Attendance record not found');

  await db
    .update(attendance)
    .set({
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes.trim() || null } : {}),
    })
    .where(eq(attendance.id, record.id));

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'attendance.corrected',
    entityType: 'attendance',
    entityId: record.id,
    branchId: record.branchId,
    metadata: {
      eventId: record.eventId,
      from: record.status,
      to: input.status ?? record.status,
    },
  });

  const updatedRows = await db
    .select()
    .from(attendance)
    .where(eq(attendance.id, record.id))
    .limit(1);
  const updated = updatedRows[0];
  const childRows = await db
    .select()
    .from(children)
    .where(eq(children.id, record.childId))
    .limit(1);
  const child = childRows[0];
  if (!updated || !child) throw AppError.notFound('Attendance record not found');
  return toAttendanceRecordDto(updated, event, child);
}
