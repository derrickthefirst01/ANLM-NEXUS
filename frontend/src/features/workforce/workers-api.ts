import type {
  RoleDto,
  Paginated,
  UpdateWorkerInput,
  WorkerAccountInput,
  WorkerDto,
  WorkerInput,
  WorkerStatus,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const workersRootKey = ['workers'] as const;

export interface WorkerListParams {
  page: number;
  pageSize: number;
  search?: string;
  branchId?: string;
  status?: WorkerStatus;
}

export function workerListKey(params: WorkerListParams) {
  return ['workers', 'list', params] as const;
}

export function fetchWorkers(params: WorkerListParams): Promise<Paginated<WorkerDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.branchId) search.set('branchId', params.branchId);
  if (params.status) search.set('status', params.status);
  return api.get<Paginated<WorkerDto>>(`/workers?${search.toString()}`);
}

export async function createWorker(input: WorkerInput): Promise<WorkerDto> {
  const result = await api.post<{ worker: WorkerDto }>('/workers', input);
  return result.worker;
}

export async function updateWorker(
  workerId: string,
  input: UpdateWorkerInput,
): Promise<WorkerDto> {
  const result = await api.patch<{ worker: WorkerDto }>(`/workers/${workerId}`, input);
  return result.worker;
}

export async function createWorkerAccount(
  workerId: string,
  input: WorkerAccountInput,
): Promise<WorkerDto> {
  const result = await api.post<{ worker: WorkerDto }>(`/workers/${workerId}/account`, input);
  return result.worker;
}

export async function fetchRoles(): Promise<RoleDto[]> {
  const result = await api.get<{ roles: RoleDto[] }>('/roles');
  return result.roles;
}
