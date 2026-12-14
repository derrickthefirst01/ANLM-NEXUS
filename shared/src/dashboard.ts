import type { AcademicTerm } from './academics';
import type { AttendanceSummaryDto } from './events';

export interface DashboardChildDto {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
  status: string;
  isArchived: boolean;
  school?: { id: string; name: string; code: string };
  className?: string;
  attendance: AttendanceSummaryDto;
  latestAcademic?: {
    academicYear: string;
    term: AcademicTerm;
    className: string;
    average: number;
    grade: string;
  };
}

export interface DashboardGroupDto {
  key: string;
  label: string;
  count: number;
}

export interface DashboardActivityDto {
  id: string;
  type: string;
  title: string;
  description?: string;
  actorName?: string;
  occurredAt: string;
}

export interface WorkerDashboardDto {
  worker: {
    id: string;
    employeeCode: string;
    fullName: string;
    jobTitle: string;
    branch: { id: string; name: string; code: string };
  } | null;
  assignedChildren: number;
  groups: {
    bySchool: DashboardGroupDto[];
    byClass: DashboardGroupDto[];
  };
  attendance: AttendanceSummaryDto;
  academics: {
    records: number;
    missingCurrentTerm: number;
    average: number | null;
    period: { academicYear: string; term: AcademicTerm };
  };
  missingAcademics: { childId: string; officialId: string; name: string }[];
  recentActivities: DashboardActivityDto[];
  children: DashboardChildDto[];
}
