import type {
  AssignmentDto,
  AssignmentStatus,
  BulkAssignmentInput,
  BulkAssignmentResult,
  BulkRangeAssignmentInput,
  EndAssignmentInput,
  Paginated,
  TransferAssignmentInput,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const assignmentsRootKey = ['assignments'] as const;

export interface AssignmentListParams {
  page: number;
  pageSize: number;
  search?: string;
  branchId?: string;
  status?: AssignmentStatus;
  workerId?: string;
  childId?: string;
}

export function assignmentListKey(params: AssignmentListParams) {
  return ['assignments', 'list', params] as const;
}

export function fetchAssignments(
  params: AssignmentListParams,
): Promise<Paginated<AssignmentDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.branchId) search.set('branchId', params.branchId);
  if (params.status) search.set('status', params.status);
  if (params.workerId) search.set('workerId', params.workerId);
  if (params.childId) search.set('childId', params.childId);
  return api.get<Paginated<AssignmentDto>>(`/assignments?${search.toString()}`);
}

export function bulkAssign(input: BulkAssignmentInput): Promise<BulkAssignmentResult> {
  return api.post<BulkAssignmentResult>('/assignments/bulk', input);
}

export function bulkAssignByRange(
  input: BulkRangeAssignmentInput,
): Promise<BulkAssignmentResult> {
  return api.post<BulkAssignmentResult>('/assignments/bulk-range', input);
}

export function transferAssignment(
  input: TransferAssignmentInput,
): Promise<{ previous: AssignmentDto; assignment: AssignmentDto }> {
  return api.post<{ previous: AssignmentDto; assignment: AssignmentDto }>(
    '/assignments/transfer',
    input,
  );
}

export async function endAssignment(
  assignmentId: string,
  input: EndAssignmentInput,
): Promise<AssignmentDto> {
  const result = await api.post<{ assignment: AssignmentDto }>(
    `/assignments/${assignmentId}/end`,
    input,
  );
  return result.assignment;
}
