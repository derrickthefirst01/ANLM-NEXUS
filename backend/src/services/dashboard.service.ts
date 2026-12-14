import { and, asc, desc, eq, inArray, count } from 'drizzle-orm';
import {
  ACADEMIC_TERM_LABELS,
  type AcademicTerm,
  type AttendanceSummaryDto,
  type DashboardActivityDto,
  type DashboardChildDto,
  type DashboardGroupDto,
  type WorkerDashboardDto,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb } from '../db/client';
import {
  academicRecords,
  attendance,
  branches,
  childHistory,
  children,
  schools,
  workers,
  type AcademicRecordRow,
  type ChildRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { assignedChildIds } from './access.service';

const TERM_WEIGHT: Record<AcademicTerm, number> = {
  term1: 1,
  term2: 2,
  term3: 3,
  annual: 4,
};

function summarise(present: number, absent: number): AttendanceSummaryDto {
  const total = present + absent;
  return {
    present,
    absent,
    total,
    percent: total === 0 ? null : Math.round((present / total) * 1000) / 10,
  };
}

function groupBy(
  children: ChildRow[],
  keyFn: (child: ChildRow) => { key: string; label: string },
): DashboardGroupDto[] {
  const map = new Map<string, DashboardGroupDto>();
  for (const child of children) {
    const { key, label } = keyFn(child);
    const group = map.get(key) ?? { key, label, count: 0 };
    group.count += 1;
    map.set(key, group);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export async function getWorkerDashboard(auth: AuthContext): Promise<WorkerDashboardDto> {
  const childIds = await assignedChildIds(auth);
  if (childIds === null) {
    throw AppError.forbidden('The worker dashboard is only available to worker accounts');
  }

  const db = getDb();
  const workerRows = await db
    .select()
    .from(workers)
    .where(and(eq(workers.organizationId, auth.organizationId), eq(workers.userId, auth.userId)))
    .limit(1);
  const worker = workerRows[0];
  const branchRows = worker
    ? await db.select().from(branches).where(eq(branches.id, worker.branchId)).limit(1)
    : [];
  const branch = branchRows[0] ?? null;

  const childrenRows: ChildRow[] = childIds.length
    ? await db
        .select()
        .from(children)
        .where(and(inArray(children.id, childIds), eq(children.organizationId, auth.organizationId)))
        .orderBy(asc(children.lastName), asc(children.firstName))
    : [];

  const schoolIds = [
    ...new Set(childrenRows.map((child) => child.schoolId).filter(Boolean)),
  ] as string[];

  const [schoolRows, attendanceRows, records, history] = await Promise.all([
    schoolIds.length
      ? db
          .select({ id: schools.id, name: schools.name, code: schools.code })
          .from(schools)
          .where(inArray(schools.id, schoolIds))
      : Promise.resolve([]),
    childIds.length
      ? db
          .select({
            childId: attendance.childId,
            status: attendance.status,
            total: count(),
          })
          .from(attendance)
          .where(inArray(attendance.childId, childIds))
          .groupBy(attendance.childId, attendance.status)
      : Promise.resolve([]),
    childIds.length
      ? db
          .select()
          .from(academicRecords)
          .where(inArray(academicRecords.childId, childIds))
          .orderBy(desc(academicRecords.academicYear), desc(academicRecords.createdAt))
      : Promise.resolve([]),
    childIds.length
      ? db
          .select()
          .from(childHistory)
          .where(inArray(childHistory.childId, childIds))
          .orderBy(desc(childHistory.occurredAt))
          .limit(8)
      : Promise.resolve([]),
  ]);

  const schoolMap = new Map(schoolRows.map((school) => [school.id, school]));

  const attendanceMap = new Map<string, { present: number; absent: number }>();
  let totalPresent = 0;
  let totalAbsent = 0;
  for (const row of attendanceRows) {
    const key = row.childId;
    const counts = attendanceMap.get(key) ?? { present: 0, absent: 0 };
    if (row.status === 'present') {
      counts.present += Number(row.total);
      totalPresent += Number(row.total);
    } else {
      counts.absent += Number(row.total);
      totalAbsent += Number(row.total);
    }
    attendanceMap.set(key, counts);
  }

  const latestByChild = new Map<string, AcademicRecordRow>();
  const recordCountByChild = new Map<string, number>();
  for (const record of records) {
    const key = record.childId;
    recordCountByChild.set(key, (recordCountByChild.get(key) ?? 0) + 1);
    const current = latestByChild.get(key);
    if (
      !current ||
      record.academicYear > current.academicYear ||
      (record.academicYear === current.academicYear &&
        TERM_WEIGHT[record.term as AcademicTerm] > TERM_WEIGHT[current.term as AcademicTerm])
    ) {
      latestByChild.set(key, record);
    }
  }

  let period: { academicYear: string; term: AcademicTerm } = {
    academicYear: String(new Date().getUTCFullYear()),
    term: 'term1',
  };
  for (const record of latestByChild.values()) {
    if (
      record.academicYear > period.academicYear ||
      (record.academicYear === period.academicYear &&
        TERM_WEIGHT[record.term as AcademicTerm] > TERM_WEIGHT[period.term])
    ) {
      period = { academicYear: record.academicYear, term: record.term as AcademicTerm };
    }
  }

  const periodRecords = new Set(
    records
      .filter(
        (record) =>
          record.academicYear === period.academicYear && record.term === period.term,
      )
      .map((record) => record.childId),
  );

  const missingAcademics = childrenRows
    .filter((child) => !periodRecords.has(child.id))
    .map((child) => ({
      childId: child.id,
      officialId: child.officialId,
      name: `${child.firstName} ${child.lastName}`,
    }));

  const childItems: DashboardChildDto[] = childrenRows.map((child) => {
    const counts = attendanceMap.get(child.id) ?? { present: 0, absent: 0 };
    const school = child.schoolId ? schoolMap.get(child.schoolId) : undefined;
    const latest = latestByChild.get(child.id);
    return {
      id: child.id,
      officialId: child.officialId,
      firstName: child.firstName,
      lastName: child.lastName,
      status: child.status,
      isArchived: child.isArchived,
      school: school ? { id: school.id, name: school.name, code: school.code } : undefined,
      className: child.className ?? undefined,
      attendance: summarise(counts.present, counts.absent),
      latestAcademic: latest
        ? {
            academicYear: latest.academicYear,
            term: latest.term as AcademicTerm,
            className: latest.className,
            average: latest.average,
            grade: latest.grade,
          }
        : undefined,
    };
  });

  const latestAverages = [...latestByChild.values()].map((record) => record.average);
  const average =
    latestAverages.length === 0
      ? null
      : Math.round(
          (latestAverages.reduce((sum, value) => sum + value, 0) / latestAverages.length) * 10,
        ) / 10;

  const activities: DashboardActivityDto[] = history.map((entry) => ({
    id: entry.id,
    type: entry.type,
    title: entry.title,
    description: entry.description ?? undefined,
    actorName: entry.actorName ?? undefined,
    occurredAt: new Date(entry.occurredAt).toISOString(),
  }));

  return {
    worker: worker
      ? {
          id: worker.id,
          employeeCode: worker.employeeCode,
          fullName: `${worker.firstName} ${worker.lastName}`,
          jobTitle: worker.jobTitle,
          branch: branch
            ? { id: branch.id, name: branch.name, code: branch.code }
            : { id: worker.branchId, name: 'Unknown branch', code: '—' },
        }
      : null,
    assignedChildren: childrenRows.length,
    groups: {
      bySchool: groupBy(childrenRows, (child) => {
        const school = child.schoolId ? schoolMap.get(child.schoolId) : undefined;
        return school
          ? { key: school.id, label: school.name }
          : { key: 'none', label: 'No school recorded' };
      }),
      byClass: groupBy(childrenRows, (child) => {
        const className = child.className?.trim();
        return className
          ? { key: className.toLowerCase(), label: className }
          : { key: 'none', label: 'No class recorded' };
      }),
    },
    attendance: summarise(totalPresent, totalAbsent),
    academics: {
      records: records.length,
      missingCurrentTerm: missingAcademics.length,
      average,
      period,
    },
    missingAcademics,
    recentActivities: activities,
    children: childItems,
  };
}

export function academicPeriodLabel(period: { academicYear: string; term: AcademicTerm }): string {
  return `${period.academicYear} · ${ACADEMIC_TERM_LABELS[period.term]}`;
}
