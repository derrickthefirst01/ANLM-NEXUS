import type {
  Paginated,
  ReportFormat,
  ReportPreviewDto,
  ReportRequest,
  ReportReviewInput,
  ReportSubmissionDto,
  ReportSubmissionStatus,
  ReportSubmitInput,
} from '@anlm/shared';
import { api, type FileResponse } from '@/lib/api';

export const reportsRootKey = ['reports'] as const;

export function fetchReportPreview(request: ReportRequest): Promise<ReportPreviewDto> {
  return api.post<{ report: ReportPreviewDto }>('/reports/preview', request).then((result) => result.report);
}

export function exportReport(request: ReportRequest, format: ReportFormat): Promise<FileResponse> {
  return api.postFile('/reports/export', { ...request, format });
}

export interface SubmissionListParams {
  page: number;
  pageSize: number;
  status?: ReportSubmissionStatus;
}

export function submissionListKey(params: SubmissionListParams) {
  return ['reports', 'submissions', params] as const;
}

export function fetchSubmissions(
  params: SubmissionListParams,
): Promise<Paginated<ReportSubmissionDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.status) search.set('status', params.status);
  return api.get<Paginated<ReportSubmissionDto>>(`/reports/submissions?${search.toString()}`);
}

export async function createSubmission(input: ReportSubmitInput): Promise<ReportSubmissionDto> {
  const result = await api.post<{ submission: ReportSubmissionDto }>('/reports/submissions', input);
  return result.submission;
}

export async function submitDraft(submissionId: string): Promise<ReportSubmissionDto> {
  const result = await api.patch<{ submission: ReportSubmissionDto }>(
    `/reports/submissions/${submissionId}/submit`,
  );
  return result.submission;
}

export async function reviewSubmission(
  submissionId: string,
  input: ReportReviewInput,
): Promise<ReportSubmissionDto> {
  const result = await api.post<{ submission: ReportSubmissionDto }>(
    `/reports/submissions/${submissionId}/review`,
    input,
  );
  return result.submission;
}
