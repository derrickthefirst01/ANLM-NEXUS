import type {
  Paginated,
  SchoolCreateInput,
  SchoolDto,
  SchoolType,
  SchoolUpdateInput,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const schoolsRootKey = ['schools'] as const;

export interface SchoolOption {
  id: string;
  name: string;
  code: string;
  branchId: string;
}

export interface SchoolListParams {
  page: number;
  pageSize: number;
  search?: string;
  branchId?: string;
  status?: 'active' | 'inactive';
  type?: SchoolType;
}

export function schoolListKey(params: SchoolListParams) {
  return ['schools', 'list', params] as const;
}

export function fetchSchools(params: SchoolListParams): Promise<Paginated<SchoolDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.branchId) search.set('branchId', params.branchId);
  if (params.status) search.set('status', params.status);
  if (params.type) search.set('type', params.type);
  return api.get<Paginated<SchoolDto>>(`/schools?${search.toString()}`);
}

export async function fetchSchoolOptions(): Promise<SchoolOption[]> {
  const result = await api.get<{ schools: SchoolOption[] }>('/schools/options');
  return result.schools;
}

export async function createSchool(input: SchoolCreateInput): Promise<SchoolDto> {
  const result = await api.post<{ school: SchoolDto }>('/schools', input);
  return result.school;
}

export async function updateSchool(
  schoolId: string,
  input: SchoolUpdateInput,
): Promise<SchoolDto> {
  const result = await api.patch<{ school: SchoolDto }>(`/schools/${schoolId}`, input);
  return result.school;
}
