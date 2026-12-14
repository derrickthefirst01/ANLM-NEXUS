import { and, asc, count, desc, eq, gte, inArray, lte, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import {
  ACADEMIC_TERM_LABELS,
  CHILD_SEX_LABELS,
  EVENT_TYPE_LABELS,
  type AcademicTerm,
  type ChildSex,
  type EventType,
  type ReportFormat,
  type ReportPreviewDto,
  type ReportRequest,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb } from '../db/client';
import {
  academicRecords,
  assignments,
  attendance,
  branches,
  children,
  documents,
  events,
  guardians,
  organizations,
  schools,
  sponsorships,
  workers,
  type AcademicRecordRow,
  type ChildRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { isRecordId } from '../utils/ids';
import { renderReport, reportFileName } from '../utils/report-export';
import { recordAudit } from './audit.service';
import { assignedChildIds } from './access.service';
import { findChildOr404 } from './child.service';
import { listMissingAcademicRecords } from './academic.service';
import { childAttendanceSummary } from './attendance.service';

const MAX_ROWS = 5000;

type SchoolRef = { id: string; name: string; code: string };

interface ReportContext {
  auth: AuthContext;
  request: ReportRequest;
  organizationName: string;
}

async function organizationName(auth: AuthContext): Promise<string> {
  const rows = await getDb()
    .select({ name: organizations.name })
    .from(organizations)
    .where(eq(organizations.id, auth.organizationId))
    .limit(1);
  return rows[0]?.name ?? 'Organization';
}

function formatDate(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}

function formatDateTime(value: Date | string): string {
  const date = new Date(value);
  return `${date.toISOString().slice(0, 10)} ${date.toISOString().slice(11, 16)}`;
}

/** Case-insensitive exact match, matching the previous anchored/escaped RegExp filter. */
function equalsIgnoreCase(column: AnyColumn, value: string): SQL {
  return sql`lower(${column}) = lower(${value})`;
}

async function branchLabel(branchId: string | null | undefined): Promise<string | undefined> {
  if (!branchId) return undefined;
  const rows = await getDb()
    .select({ name: branches.name, code: branches.code })
    .from(branches)
    .where(eq(branches.id, branchId))
    .limit(1);
  const branch = rows[0];
  return branch ? `${branch.name} (${branch.code})` : undefined;
}

async function schoolMapFor(childrenRows: Pick<ChildRow, 'schoolId'>[]): Promise<Map<string, SchoolRef>> {
  const ids = [...new Set(childrenRows.map((child) => child.schoolId).filter(Boolean))] as string[];
  if (ids.length === 0) return new Map();
  const rows = await getDb()
    .select({ id: schools.id, name: schools.name, code: schools.code })
    .from(schools)
    .where(inArray(schools.id, ids));
  return new Map(rows.map((school) => [school.id, school]));
}

function basePreview(
  ctx: ReportContext,
  type: ReportRequest['type'],
  title: string,
  options: {
    subtitle?: string;
    branchLabel?: string;
    periodLabel?: string;
  },
): Omit<ReportPreviewDto, 'columns' | 'rows' | 'summary'> {
  return {
    type,
    title,
    subtitle: options.subtitle,
    organizationName: ctx.organizationName,
    branchLabel: options.branchLabel,
    periodLabel: options.periodLabel,
    generatedAt: new Date().toISOString(),
  };
}

async function attendanceEventReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  const db = getDb();
  if (!request.eventId || !isRecordId(request.eventId)) {
    throw AppError.badRequest('Select an event for this report');
  }
  const eventRows = await db
    .select()
    .from(events)
    .where(and(eq(events.id, request.eventId), eq(events.organizationId, auth.organizationId)))
    .limit(1);
  const event = eventRows[0];
  if (!event) throw AppError.notFound('Event not found');
  if (auth.scope === 'branch' && !auth.branchIds.includes(event.branchId)) {
    throw AppError.forbidden('You cannot report on events outside your branches');
  }

  const records = await db
    .select()
    .from(attendance)
    .where(eq(attendance.eventId, event.id))
    .orderBy(asc(attendance.checkInAt));
  const childIds = [...new Set(records.map((record) => record.childId))];
  const childRows = childIds.length
    ? await db.select().from(children).where(inArray(children.id, childIds))
    : [];
  const childMap = new Map(childRows.map((child) => [child.id, child]));

  const rows = records.flatMap((record) => {
    const child = childMap.get(record.childId);
    if (!child) return [];
    return [
      [
        child.officialId,
        `${child.firstName} ${child.lastName}`,
        record.status === 'present' ? 'Present' : 'Absent',
        formatDateTime(record.checkInAt),
        record.method === 'offline_sync' ? 'Offline sync' : record.method === 'manual' ? 'Manual' : 'ID lookup',
        record.recordedByName ?? '',
      ],
    ];
  });
  const present = records.filter((record) => record.status === 'present').length;
  const absent = records.length - present;
  const date = formatDate(event.date);

  return {
    ...basePreview(ctx, 'attendance_event', `Attendance — ${event.title}`, {
      subtitle: `${EVENT_TYPE_LABELS[event.type as EventType]} on ${date}`,
      branchLabel: await branchLabel(event.branchId),
      periodLabel: date,
    }),
    columns: ['Official ID', 'Child name', 'Status', 'Check-in', 'Method', 'Recorded by'],
    rows,
    summary: [
      { label: 'Present', value: String(present) },
      { label: 'Absent', value: String(absent) },
      { label: 'Marked', value: String(records.length) },
      {
        label: 'Attendance rate',
        value: records.length === 0 ? '—' : `${Math.round((present / records.length) * 1000) / 10}%`,
      },
    ],
  };
}

async function attendancePeriodReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  const db = getDb();
  if (!request.from || !request.to) {
    throw AppError.badRequest('Select a start and end date for this report');
  }
  if (request.to < request.from) throw AppError.badRequest('The end date must follow the start date');

  const eventConditions: SQL[] = [
    eq(events.organizationId, auth.organizationId),
    gte(events.date, new Date(`${request.from}T00:00:00.000Z`)),
    lte(events.date, new Date(`${request.to}T23:59:59.999Z`)),
  ];
  if (auth.scope === 'branch') eventConditions.push(inArray(events.branchId, auth.branchIds));
  if (request.eventType) eventConditions.push(eq(events.type, request.eventType));

  const eventsRows = await db
    .select()
    .from(events)
    .where(and(...eventConditions))
    .orderBy(asc(events.date));
  const eventIds = eventsRows.map((event) => event.id);
  const attendanceRows = eventIds.length
    ? await db
        .select({ eventId: attendance.eventId, status: attendance.status })
        .from(attendance)
        .where(inArray(attendance.eventId, eventIds))
    : [];

  const counts = new Map<string, { present: number; absent: number }>();
  for (const record of attendanceRows) {
    const key = record.eventId;
    const row = counts.get(key) ?? { present: 0, absent: 0 };
    if (record.status === 'present') row.present += 1;
    else row.absent += 1;
    counts.set(key, row);
  }

  let present = 0;
  let absent = 0;
  const rows = eventsRows.map((event) => {
    const row = counts.get(event.id) ?? { present: 0, absent: 0 };
    present += row.present;
    absent += row.absent;
    return [
      formatDate(event.date),
      event.title,
      EVENT_TYPE_LABELS[event.type as EventType],
      row.present,
      row.absent,
      row.present + row.absent,
    ];
  });
  const total = present + absent;

  return {
    ...basePreview(ctx, 'attendance_period', 'Attendance summary', {
      subtitle: request.eventType ? `${EVENT_TYPE_LABELS[request.eventType]} events` : 'All events',
      branchLabel: auth.scope === 'branch' ? auth.branchIds.length === 1 ? await branchLabel(auth.branchIds[0]) : 'Assigned branches' : 'All branches',
      periodLabel: `${request.from} to ${request.to}`,
    }),
    columns: ['Date', 'Event', 'Type', 'Present', 'Absent', 'Marked'],
    rows,
    summary: [
      { label: 'Events', value: String(eventsRows.length) },
      { label: 'Present', value: String(present) },
      { label: 'Absent', value: String(absent) },
      { label: 'Attendance rate', value: total === 0 ? '—' : `${Math.round((present / total) * 1000) / 10}%` },
    ],
  };
}

async function academicTermReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  const db = getDb();
  if (!request.academicYear || !request.term) {
    throw AppError.badRequest('Select the academic year and term');
  }
  const conditions: SQL[] = [
    eq(academicRecords.organizationId, auth.organizationId),
    eq(academicRecords.academicYear, request.academicYear),
    eq(academicRecords.term, request.term),
  ];
  if (auth.scope === 'branch') {
    conditions.push(inArray(academicRecords.branchId, auth.branchIds));
  }
  let noAssignedChildren = false;
  if (auth.scope === 'assigned') {
    const ids = await assignedChildIds(auth);
    if (!ids) throw AppError.forbidden('No worker profile is linked to this account');
    if (ids.length === 0) noAssignedChildren = true;
    else conditions.push(inArray(academicRecords.childId, ids));
  }
  if (request.schoolId) conditions.push(eq(academicRecords.schoolId, request.schoolId));
  if (request.className) {
    conditions.push(equalsIgnoreCase(academicRecords.className, request.className));
  }

  const records: AcademicRecordRow[] = noAssignedChildren
    ? []
    : await db
        .select()
        .from(academicRecords)
        .where(and(...conditions))
        .orderBy(asc(academicRecords.className), asc(academicRecords.createdAt))
        .limit(MAX_ROWS + 1);
  if (records.length > MAX_ROWS) {
    throw AppError.badRequest('This report is too large. Narrow it by school or class.');
  }
  const childIds = [...new Set(records.map((record) => record.childId))];
  const childRows = childIds.length
    ? await db.select().from(children).where(inArray(children.id, childIds))
    : [];
  const childMap = new Map(childRows.map((child) => [child.id, child]));
  const schoolIds = [...new Set(records.map((record) => record.schoolId))];
  const schoolRows = schoolIds.length
    ? await db
        .select({ id: schools.id, name: schools.name, code: schools.code })
        .from(schools)
        .where(inArray(schools.id, schoolIds))
    : [];
  const schoolMap = new Map(schoolRows.map((school) => [school.id, school]));

  const rows = records.flatMap((record) => {
    const child = childMap.get(record.childId);
    if (!child) return [];
    const school = schoolMap.get(record.schoolId);
    return [
      [
        child.officialId,
        `${child.firstName} ${child.lastName}`,
        school?.code ?? '',
        record.className,
        record.subjects.length,
        record.average,
        record.grade,
      ],
    ];
  });
  const overall = records.length
    ? Math.round((records.reduce((sum, record) => sum + record.average, 0) / records.length) * 10) / 10
    : null;

  return {
    ...basePreview(ctx, 'academic_term', 'Academic results', {
      subtitle: request.className ? `Class ${request.className}` : undefined,
      branchLabel: auth.scope === 'branch' ? 'Assigned branches' : 'All branches',
      periodLabel: `${request.academicYear} · ${ACADEMIC_TERM_LABELS[request.term]}`,
    }),
    columns: ['Official ID', 'Child name', 'School', 'Class', 'Subjects', 'Average', 'Grade'],
    rows,
    summary: [
      { label: 'Records', value: String(records.length) },
      { label: 'Overall average', value: overall === null ? '—' : `${overall}%` },
    ],
  };
}

async function academicChildReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  const db = getDb();
  if (!request.childId) throw AppError.badRequest('Select a child for this report');
  const child = await findChildOr404(auth, request.childId);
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
  const schoolIds = [...new Set(records.map((record) => record.schoolId))];
  const schoolRows = schoolIds.length
    ? await db
        .select({ id: schools.id, name: schools.name, code: schools.code })
        .from(schools)
        .where(inArray(schools.id, schoolIds))
    : [];
  const schoolMap = new Map(schoolRows.map((school) => [school.id, school]));

  const rows = records.map((record) => [
    record.academicYear,
    ACADEMIC_TERM_LABELS[record.term as AcademicTerm],
    schoolMap.get(record.schoolId)?.name ?? '',
    record.className,
    record.subjects.length,
    record.average,
    record.grade,
  ]);
  const latest = records[0];
  const oldest = records[records.length - 1];

  return {
    ...basePreview(ctx, 'academic_child', `Academic history — ${child.firstName} ${child.lastName}`, {
      subtitle: child.officialId,
      branchLabel: await branchLabel(child.branchId),
      periodLabel:
        latest && oldest ? `${oldest.academicYear} to ${latest.academicYear}` : undefined,
    }),
    columns: ['Year', 'Term', 'School', 'Class', 'Subjects', 'Average', 'Grade'],
    rows,
    summary: [
      { label: 'Terms recorded', value: String(records.length) },
      { label: 'Latest average', value: latest ? `${latest.average}%` : '—' },
      { label: 'Latest grade', value: latest?.grade ?? '—' },
    ],
  };
}

async function childrenRosterReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  const db = getDb();
  const conditions: SQL[] = [
    eq(children.organizationId, auth.organizationId),
    eq(children.isArchived, false),
  ];
  if (auth.scope === 'branch') {
    conditions.push(inArray(children.branchId, auth.branchIds));
  }
  let restrictedChildIds: string[] | null = null;
  if (auth.scope === 'assigned') {
    const ids = await assignedChildIds(auth);
    if (!ids) throw AppError.forbidden('No worker profile is linked to this account');
    restrictedChildIds = ids;
  }
  if (request.schoolId) conditions.push(eq(children.schoolId, request.schoolId));
  if (request.className) {
    conditions.push(equalsIgnoreCase(children.className, request.className));
  }
  if (request.workerId) {
    const assignmentRows = await db
      .select({ childId: assignments.childId })
      .from(assignments)
      .where(
        and(
          eq(assignments.organizationId, auth.organizationId),
          eq(assignments.workerId, request.workerId),
          eq(assignments.status, 'active'),
        ),
      );
    restrictedChildIds = assignmentRows.map((row) => row.childId);
  }
  // An empty restriction means nothing is in scope; the queries are skipped and
  // the report is produced from empty rows (same output as a filter matching nothing).
  let childrenRows: ChildRow[] = [];
  if (restrictedChildIds === null || restrictedChildIds.length > 0) {
    if (restrictedChildIds !== null) conditions.push(inArray(children.id, restrictedChildIds));

    const countRows = await db
      .select({ total: count() })
      .from(children)
      .where(and(...conditions));
    const total = Number(countRows[0]?.total ?? 0);
    if (total > MAX_ROWS) {
      throw AppError.badRequest('This report is too large. Narrow it by school, class or worker.');
    }
    childrenRows = await db
      .select()
      .from(children)
      .where(and(...conditions))
      .orderBy(asc(children.lastName), asc(children.firstName));
  }
  const childIds = childrenRows.map((child) => child.id);
  const branchIds = [...new Set(childrenRows.map((child) => child.branchId))];
  const [branchRows, schoolMap, guardianRows] = await Promise.all([
    branchIds.length
      ? db
          .select({ id: branches.id, name: branches.name, code: branches.code })
          .from(branches)
          .where(inArray(branches.id, branchIds))
      : Promise.resolve([]),
    schoolMapFor(childrenRows),
    childIds.length
      ? db
          .select()
          .from(guardians)
          .where(inArray(guardians.childId, childIds))
          .orderBy(desc(guardians.isPrimary), asc(guardians.createdAt))
      : Promise.resolve([]),
  ]);
  const branchMap = new Map(branchRows.map((branch) => [branch.id, branch]));
  const guardianMap = new Map<string, (typeof guardianRows)[number]>();
  for (const guardian of guardianRows) {
    if (!guardianMap.has(guardian.childId)) guardianMap.set(guardian.childId, guardian);
  }

  const rows = childrenRows.map((child) => {
    const branch = branchMap.get(child.branchId);
    const school = child.schoolId ? schoolMap.get(child.schoolId) : undefined;
    const guardian = guardianMap.get(child.id);
    return [
      child.officialId,
      `${child.firstName} ${child.lastName}`,
      CHILD_SEX_LABELS[child.sex as ChildSex],
      formatDate(child.dateOfBirth),
      child.status,
      branch?.code ?? '',
      school?.name ?? '',
      child.className ?? '',
      guardian?.name ?? '',
      guardian?.phone ?? '',
    ];
  });
  const males = childrenRows.filter((child) => child.sex === 'male').length;

  return {
    ...basePreview(ctx, 'children_roster', 'Children roster', {
      subtitle: [request.className ? `Class ${request.className}` : '', request.schoolId ? 'School filter applied' : '']
        .filter(Boolean)
        .join(' · ') || undefined,
      branchLabel: auth.scope === 'branch' ? 'Assigned branches' : 'All branches',
    }),
    columns: ['Official ID', 'Child name', 'Sex', 'Date of birth', 'Status', 'Branch', 'School', 'Class', 'Guardian', 'Phone'],
    rows,
    summary: [
      { label: 'Children', value: String(childrenRows.length) },
      { label: 'Male', value: String(males) },
      { label: 'Female', value: String(childrenRows.length - males) },
    ],
  };
}

async function missingAcademicsReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  if (!request.academicYear || !request.term) {
    throw AppError.badRequest('Select the academic year and term');
  }
  const missing = await listMissingAcademicRecords(auth, {
    academicYear: request.academicYear,
    term: request.term,
    schoolId: request.schoolId,
    className: request.className,
  });
  const rows = missing.map((item) => [
    item.child.officialId,
    `${item.child.firstName} ${item.child.lastName}`,
    item.school?.name ?? '',
    item.className ?? '',
  ]);

  return {
    ...basePreview(ctx, 'missing_academics', 'Missing academic records', {
      branchLabel: auth.scope === 'branch' ? 'Assigned branches' : 'All branches',
      periodLabel: `${request.academicYear} · ${ACADEMIC_TERM_LABELS[request.term]}`,
    }),
    columns: ['Official ID', 'Child name', 'School', 'Class'],
    rows,
    summary: [{ label: 'Children missing a record', value: String(missing.length) }],
  };
}

async function combinedChildReport(ctx: ReportContext): Promise<ReportPreviewDto> {
  const { auth, request } = ctx;
  const db = getDb();
  if (!request.childId) throw AppError.badRequest('Select a child for this report');
  const child = await findChildOr404(auth, request.childId);

  const [
    branchRows,
    schoolRows,
    guardianRows,
    attendanceSummary,
    latestRecordRows,
    assignmentRows,
    sponsorshipCountRows,
    documentCountRows,
  ] = await Promise.all([
    db
      .select()
      .from(branches)
      .where(eq(branches.id, child.branchId))
      .limit(1),
    child.schoolId
      ? db
          .select()
          .from(schools)
          .where(eq(schools.id, child.schoolId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(guardians)
      .where(eq(guardians.childId, child.id))
      .orderBy(desc(guardians.isPrimary), asc(guardians.createdAt)),
    childAttendanceSummary(child.id),
    db
      .select()
      .from(academicRecords)
      .where(
        and(
          eq(academicRecords.organizationId, auth.organizationId),
          eq(academicRecords.childId, child.id),
        ),
      )
      .orderBy(desc(academicRecords.academicYear), desc(academicRecords.createdAt))
      .limit(1),
    db
      .select()
      .from(assignments)
      .where(
        and(
          eq(assignments.organizationId, auth.organizationId),
          eq(assignments.childId, child.id),
          eq(assignments.status, 'active'),
        ),
      )
      .limit(1),
    db
      .select({ total: count() })
      .from(sponsorships)
      .where(
        and(
          eq(sponsorships.organizationId, auth.organizationId),
          eq(sponsorships.childId, child.id),
          eq(sponsorships.status, 'active'),
        ),
      ),
    db
      .select({ total: count() })
      .from(documents)
      .where(
        and(
          eq(documents.organizationId, auth.organizationId),
          eq(documents.childId, child.id),
        ),
      ),
  ]);

  const branch = branchRows[0] ?? null;
  const school = schoolRows[0] ?? null;
  const latestRecord = latestRecordRows[0] ?? null;
  const assignment = assignmentRows[0] ?? null;
  const activeSponsorships = Number(sponsorshipCountRows[0]?.total ?? 0);
  const documentCount = Number(documentCountRows[0]?.total ?? 0);

  let workerName = '';
  if (assignment) {
    const workerRows = await db
      .select()
      .from(workers)
      .where(eq(workers.id, assignment.workerId))
      .limit(1);
    const worker = workerRows[0];
    if (worker) workerName = `${worker.firstName} ${worker.lastName} (${worker.employeeCode})`;
  }

  const guardianLines = guardianRows
    .map(
      (guardian) =>
        `${guardian.name} — ${guardian.relationship}, ${guardian.phone}${guardian.isPrimary ? ' (primary)' : ''}`,
    )
    .join('; ');
  const rows: (string | number)[][] = [
    ['Official ID', child.officialId],
    ['Full name', `${child.firstName} ${child.lastName}`],
    ['Sex', CHILD_SEX_LABELS[child.sex as ChildSex]],
    ['Date of birth', `${formatDate(child.dateOfBirth)}${child.estimatedBirthDate ? ' (estimated)' : ''}`],
    ['Status', child.status],
    ['Branch', branch ? `${branch.name} (${branch.code})` : ''],
    ['School', school ? `${school.name} (${school.code})` : 'Not recorded'],
    ['Class', child.className ?? 'Not recorded'],
    ['Guardians', guardianLines || 'Not recorded'],
    [
      'Attendance',
      attendanceSummary.total === 0
        ? 'No attendance recorded'
        : `${attendanceSummary.present} of ${attendanceSummary.total} events (${attendanceSummary.percent}%)`,
    ],
    [
      'Latest academic result',
      latestRecord
        ? `${latestRecord.academicYear} ${ACADEMIC_TERM_LABELS[latestRecord.term as AcademicTerm]} — average ${latestRecord.average}% (${latestRecord.grade})`
        : 'No academic record',
    ],
    ['Assigned worker', workerName || 'No active assignment'],
    ['Active sponsorships', activeSponsorships],
    ['Documents on file', documentCount],
  ];

  return {
    ...basePreview(ctx, 'combined_child', `Child report — ${child.firstName} ${child.lastName}`, {
      subtitle: child.officialId,
      branchLabel: branch ? `${branch.name} (${branch.code})` : undefined,
    }),
    columns: ['Field', 'Detail'],
    rows,
    summary: [
      {
        label: 'Attendance rate',
        value: attendanceSummary.percent === null ? '—' : `${attendanceSummary.percent}%`,
      },
      {
        label: 'Latest average',
        value: latestRecord ? `${latestRecord.average}%` : '—',
      },
      { label: 'Active sponsorships', value: String(activeSponsorships) },
    ],
  };
}

export async function buildReport(
  auth: AuthContext,
  request: ReportRequest,
): Promise<ReportPreviewDto> {
  const ctx: ReportContext = {
    auth,
    request,
    organizationName: await organizationName(auth),
  };
  switch (request.type) {
    case 'attendance_event':
      return attendanceEventReport(ctx);
    case 'attendance_period':
      return attendancePeriodReport(ctx);
    case 'academic_term':
      return academicTermReport(ctx);
    case 'academic_child':
      return academicChildReport(ctx);
    case 'children_roster':
      return childrenRosterReport(ctx);
    case 'missing_academics':
      return missingAcademicsReport(ctx);
    case 'combined_child':
      return combinedChildReport(ctx);
    default:
      throw AppError.badRequest(`Unsupported report type: ${String(request.type)}`);
  }
}

export async function exportReport(
  auth: AuthContext,
  request: ReportRequest,
  format: ReportFormat,
): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
  const report = await buildReport(auth, request);
  const { buffer, contentType } = await renderReport(report, format);
  const fileName = reportFileName(report, format);

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'report.exported',
    entityType: 'report',
    entityId: request.type,
    metadata: {
      type: request.type,
      format,
      rows: report.rows.length,
      filters: {
        eventId: request.eventId ?? null,
        from: request.from ?? null,
        to: request.to ?? null,
        schoolId: request.schoolId ?? null,
        className: request.className ?? null,
        academicYear: request.academicYear ?? null,
        term: request.term ?? null,
        childId: request.childId ?? null,
      },
    },
  });

  return { buffer, contentType, fileName };
}
