import { z } from 'zod';

export const EVENT_TYPES = ['center_day', 'compass', 'other'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  center_day: 'Center Day',
  compass: 'COMPASS',
  other: 'Other event',
};

export const EVENT_STATUSES = ['scheduled', 'completed', 'cancelled'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ATTENDANCE_STATUSES = ['present', 'absent'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
};

export const ATTENDANCE_METHODS = ['id_lookup', 'manual', 'offline_sync'] as const;
export type AttendanceMethod = (typeof ATTENDANCE_METHODS)[number];

const eventDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Event date must use the format YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Event date is not a valid date')
  .refine((value) => {
    const year = new Date(`${value}T00:00:00Z`).getUTCFullYear();
    return year >= 2000 && year <= 2100;
  }, 'Event date must be between 2000 and 2100');

const timeSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 09:30');

const optionalTime = z.union([z.literal(''), timeSchema]).optional();
const optionalText = (max: number) => z.string().trim().max(max).optional();

export const eventInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Event title is required').max(120, 'Title is too long'),
    type: z.enum(EVENT_TYPES, { errorMap: () => ({ message: 'Select the event type' }) }),
    branchId: z.string().trim().min(1, 'Select a branch').max(64),
    date: eventDateSchema,
    startTime: optionalTime,
    endTime: optionalTime,
    location: optionalText(160),
    notes: optionalText(2000),
    status: z.enum(EVENT_STATUSES).optional(),
  })
  .refine(
    (data) => !data.startTime || !data.endTime || data.endTime > data.startTime,
    { message: 'End time must be after the start time', path: ['endTime'] },
  );
export type EventInput = z.infer<typeof eventInputSchema>;

export const eventUpdateSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  type: z.enum(EVENT_TYPES).optional(),
  date: eventDateSchema.optional(),
  startTime: optionalTime,
  endTime: optionalTime,
  location: optionalText(160),
  notes: optionalText(2000),
  status: z.enum(EVENT_STATUSES).optional(),
});
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;

export const attendanceRecordSchema = z
  .object({
    eventId: z.string().trim().min(1, 'Select an event').max(64),
    childId: z.string().trim().max(64).optional(),
    officialId: z.string().trim().max(30).optional(),
    status: z.enum(ATTENDANCE_STATUSES),
    checkInAt: z
      .string()
      .trim()
      .datetime({ offset: true, message: 'Check-in time is invalid' })
      .optional(),
    clientUuid: z.string().trim().uuid('Sync identifier is invalid').optional(),
    notes: optionalText(500),
  })
  .refine((data) => Boolean(data.childId || data.officialId), {
    message: 'Provide the child ID',
    path: ['officialId'],
  });
export type AttendanceRecordInput = z.infer<typeof attendanceRecordSchema>;

export const attendanceSyncSchema = z.object({
  records: z.array(attendanceRecordSchema).min(1, 'No queued records').max(200, 'Sync at most 200 records at a time'),
});
export type AttendanceSyncInput = z.infer<typeof attendanceSyncSchema>;

export interface EventBranchDto {
  id: string;
  name: string;
  code: string;
}

export interface EventAttendanceCountsDto {
  present: number;
  absent: number;
  marked: number;
}

export interface EventDto {
  id: string;
  title: string;
  type: EventType;
  branch: EventBranchDto;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  notes?: string;
  status: EventStatus;
  attendance: EventAttendanceCountsDto;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChildLookupDto {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
  otherNames?: string;
  status: string;
  isArchived: boolean;
  branch: EventBranchDto;
  school?: { id: string; name: string };
  className?: string;
}

export interface AttendanceRecordDto {
  id: string;
  event: { id: string; title: string; type: EventType; date: string };
  child: {
    id: string;
    officialId: string;
    firstName: string;
    lastName: string;
  };
  status: AttendanceStatus;
  checkInAt: string;
  recordedByName?: string;
  method: AttendanceMethod;
  notes?: string;
  createdAt: string;
}

export interface EventAttendanceDto {
  event: EventDto;
  counts: EventAttendanceCountsDto;
  records: AttendanceRecordDto[];
}

export interface ChildAttendanceDto {
  id: string;
  event: { id: string; title: string; type: EventType; date: string };
  status: AttendanceStatus;
  checkInAt: string;
  recordedByName?: string;
}

export interface AttendanceSummaryDto {
  present: number;
  absent: number;
  total: number;
  percent: number | null;
}

export interface AttendanceSyncFailureDto {
  clientUuid: string;
  message: string;
}

export interface AttendanceSyncResultDto {
  saved: number;
  duplicates: number;
  failed: AttendanceSyncFailureDto[];
}
