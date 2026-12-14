import type {
  AcademicRecordDto,
  AcademicRecordInput,
  AcademicRecordUpdateInput,
  AcademicTerm,
  GradingScaleEntryDto,
  MissingAcademicRecordDto,
  Paginated,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const academicsRootKey = ['academics'] as const;

export interface AcademicListParams {
  page: number;
  pageSize: number;
  childId?: string;
  schoolId?: string;
  academicYear?: string;
  term?: AcademicTerm;
  className?: string;
}

export interface MissingAcademicParams {
  academicYear: string;
  term: AcademicTerm;
  schoolId?: string;
  className?: string;
}

export function academicListKey(params: AcademicListParams) {
  return ['academics', 'list', params] as const;
}

export function fetchAcademics(params: AcademicListParams): Promise<Paginated<AcademicRecordDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.childId) search.set('childId', params.childId);
  if (params.schoolId) search.set('schoolId', params.schoolId);
  if (params.academicYear) search.set('academicYear', params.academicYear);
  if (params.term) search.set('term', params.term);
  if (params.className) search.set('className', params.className);
  return api.get<Paginated<AcademicRecordDto>>(`/academics?${search.toString()}`);
}

export async function fetchChildAcademics(childId: string): Promise<AcademicRecordDto[]> {
  const result = await api.get<{ records: AcademicRecordDto[] }>(`/academics/child/${childId}`);
  return result.records;
}

export async function fetchMissingAcademics(
  params: MissingAcademicParams,
): Promise<MissingAcademicRecordDto[]> {
  const search = new URLSearchParams();
  search.set('academicYear', params.academicYear);
  search.set('term', params.term);
  if (params.schoolId) search.set('schoolId', params.schoolId);
  if (params.className) search.set('className', params.className);
  const result = await api.get<{ items: MissingAcademicRecordDto[] }>(
    `/academics/missing?${search.toString()}`,
  );
  return result.items;
}

export async function fetchGradingScale(): Promise<GradingScaleEntryDto[]> {
  const result = await api.get<{ scale: GradingScaleEntryDto[] }>('/academics/grading-scale');
  return result.scale;
}

export async function createAcademicRecord(
  input: AcademicRecordInput,
): Promise<AcademicRecordDto> {
  const result = await api.post<{ record: AcademicRecordDto }>('/academics', input);
  return result.record;
}

export async function updateAcademicRecord(
  recordId: string,
  input: AcademicRecordUpdateInput,
): Promise<AcademicRecordDto> {
  const result = await api.patch<{ record: AcademicRecordDto }>(`/academics/${recordId}`, input);
  return result.record;
}
