import type {
  ArchiveChildInput,
  ChildDto,
  ChildHistoryDto,
  ChildListItemDto,
  ChildStatus,
  ChildStatusChangeInput,
  CreateChildInput,
  DeleteChildInput,
  GuardianInput,
  GuardianUpdateInput,
  Paginated,
  RestoreChildInput,
  TransferChildInput,
  UpdateChildInput,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const childrenRootKey = ['children'] as const;
export function childKey(childId: string) {
  return ['children', 'detail', childId] as const;
}
export function childHistoryKey(childId: string) {
  return ['children', 'history', childId] as const;
}

export interface ChildListParams {
  page: number;
  pageSize: number;
  search?: string;
  branchId?: string;
  status?: ChildStatus;
  includeArchived?: boolean;
  schoolId?: string;
  className?: string;
}

export function childListKey(params: ChildListParams) {
  return ['children', 'list', params] as const;
}

function queryString(params: ChildListParams): string {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.branchId) search.set('branchId', params.branchId);
  if (params.status) search.set('status', params.status);
  if (params.includeArchived) search.set('includeArchived', 'true');
  if (params.schoolId) search.set('schoolId', params.schoolId);
  if (params.className) search.set('className', params.className);
  return search.toString();
}

export function fetchChildren(params: ChildListParams): Promise<Paginated<ChildListItemDto>> {
  return api.get<Paginated<ChildListItemDto>>(`/children?${queryString(params)}`);
}

export async function fetchChild(childId: string): Promise<ChildDto> {
  const result = await api.get<{ child: ChildDto }>(`/children/${childId}`);
  return result.child;
}

export async function fetchChildHistory(
  childId: string,
  page: number,
  pageSize = 25,
): Promise<Paginated<ChildHistoryDto>> {
  return api.get<Paginated<ChildHistoryDto>>(
    `/children/${childId}/history?page=${page}&pageSize=${pageSize}`,
  );
}

export async function createChild(input: CreateChildInput): Promise<ChildDto> {
  const result = await api.post<{ child: ChildDto }>('/children', input);
  return result.child;
}

export async function updateChild(
  childId: string,
  input: UpdateChildInput,
): Promise<ChildDto> {
  const result = await api.patch<{ child: ChildDto }>(`/children/${childId}`, input);
  return result.child;
}

export async function changeChildStatus(
  childId: string,
  input: ChildStatusChangeInput,
): Promise<ChildDto> {
  const result = await api.patch<{ child: ChildDto }>(`/children/${childId}/status`, input);
  return result.child;
}

export async function transferChild(
  childId: string,
  input: TransferChildInput,
): Promise<ChildDto> {
  const result = await api.post<{ child: ChildDto }>(`/children/${childId}/transfer`, input);
  return result.child;
}

export async function archiveChild(
  childId: string,
  input: ArchiveChildInput,
): Promise<ChildDto> {
  const result = await api.post<{ child: ChildDto }>(`/children/${childId}/archive`, input);
  return result.child;
}

export async function restoreChild(
  childId: string,
  input: RestoreChildInput,
): Promise<ChildDto> {
  const result = await api.post<{ child: ChildDto }>(`/children/${childId}/restore`, input);
  return result.child;
}

export async function deleteChild(
  childId: string,
  input: DeleteChildInput,
): Promise<void> {
  await api.delete(`/children/${childId}`, input);
}

export async function addGuardian(
  childId: string,
  input: GuardianInput,
): Promise<ChildDto> {
  const result = await api.post<{ child: ChildDto }>(`/children/${childId}/guardians`, input);
  return result.child;
}

export async function updateGuardian(
  childId: string,
  guardianId: string,
  input: GuardianUpdateInput,
): Promise<ChildDto> {
  const result = await api.patch<{ child: ChildDto }>(
    `/children/${childId}/guardians/${guardianId}`,
    input,
  );
  return result.child;
}

export async function removeGuardian(
  childId: string,
  guardianId: string,
): Promise<ChildDto> {
  const result = await api.delete<{ child: ChildDto }>(
    `/children/${childId}/guardians/${guardianId}`,
  );
  return result.child;
}
