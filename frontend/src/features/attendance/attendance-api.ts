import type {
  AttendanceRecordDto,
  AttendanceRecordInput,
  AttendanceStatus,
  AttendanceSummaryDto,
  AttendanceSyncResultDto,
  ChildAttendanceDto,
  ChildLookupDto,
  EventAttendanceDto,
} from '@anlm/shared';
import { api } from '@/lib/api';

export function eventAttendanceKey(eventId: string) {
  return ['attendance', 'event', eventId] as const;
}

export function childAttendanceKey(childId: string) {
  return ['attendance', 'child', childId] as const;
}

export async function fetchEventAttendance(eventId: string): Promise<EventAttendanceDto> {
  return api.get<EventAttendanceDto>(`/events/${eventId}/attendance`);
}

export async function lookupChild(officialId: string): Promise<ChildLookupDto> {
  const result = await api.get<{ child: ChildLookupDto }>(
    `/children/lookup?officialId=${encodeURIComponent(officialId)}`,
  );
  return result.child;
}

export async function recordAttendance(
  input: AttendanceRecordInput,
): Promise<AttendanceRecordDto> {
  const result = await api.post<{ record: AttendanceRecordDto }>('/attendance', input);
  return result.record;
}

export function syncAttendance(records: AttendanceRecordInput[]): Promise<AttendanceSyncResultDto> {
  return api.post<AttendanceSyncResultDto>('/attendance/sync', { records });
}

export async function fetchChildAttendance(
  childId: string,
): Promise<{ records: ChildAttendanceDto[]; summary: AttendanceSummaryDto }> {
  return api.get<{ records: ChildAttendanceDto[]; summary: AttendanceSummaryDto }>(
    `/attendance/child/${childId}`,
  );
}

export async function correctAttendance(
  recordId: string,
  input: { status?: AttendanceStatus; notes?: string },
): Promise<AttendanceRecordDto> {
  const result = await api.patch<{ record: AttendanceRecordDto }>(
    `/attendance/${recordId}`,
    input,
  );
  return result.record;
}
