import { z } from 'zod';

export const REPORT_TYPES = [
  'attendance_event',
  'attendance_period',
  'academic_term',
  'academic_child',
  'children_roster',
  'missing_academics',
  'combined_child',
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  attendance_event: 'Event attendance',
  attendance_period: 'Attendance summary (period)',
  academic_term: 'Academic results (term)',
  academic_child: 'Child academic history',
  children_roster: 'Children roster',
  missing_academics: 'Missing academic records',
  combined_child: 'Combined child report',
};

export const REPORT_FORMATS = ['pdf', 'xlsx', 'csv'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

const optionalDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use the format YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Date is not valid')
  .optional();

export const reportRequestSchema = z.object({
  type: z.enum(REPORT_TYPES, { errorMap: () => ({ message: 'Select a report type' }) }),
  eventId: z.string().trim().max(64).optional(),
  from: optionalDate,
  to: optionalDate,
  eventType: z.enum(['center_day', 'compass', 'other']).optional(),
  schoolId: z.string().trim().max(64).optional(),
  className: z.string().trim().max(40).optional(),
  academicYear: z.string().trim().max(4).optional(),
  term: z.enum(['term1', 'term2', 'term3', 'annual']).optional(),
  childId: z.string().trim().max(64).optional(),
  workerId: z.string().trim().max(64).optional(),
});
export type ReportRequest = z.infer<typeof reportRequestSchema>;

export interface ReportSummaryItem {
  label: string;
  value: string;
}

export type ReportCell = string | number;

export interface ReportPreviewDto {
  type: ReportType;
  title: string;
  subtitle?: string;
  organizationName: string;
  branchLabel?: string;
  periodLabel?: string;
  generatedAt: string;
  columns: string[];
  rows: ReportCell[][];
  summary: ReportSummaryItem[];
}

export const REPORT_SUBMISSION_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'requires_correction',
] as const;
export type ReportSubmissionStatus = (typeof REPORT_SUBMISSION_STATUSES)[number];

export const REPORT_SUBMISSION_STATUS_LABELS: Record<ReportSubmissionStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  approved: 'Approved',
  rejected: 'Rejected',
  requires_correction: 'Requires correction',
};

export const reportSubmitSchema = z.object({
  type: z.enum(REPORT_TYPES, { errorMap: () => ({ message: 'Select a report type' }) }),
  title: z.string().trim().min(2, 'Report title is required').max(160, 'Title is too long'),
  params: reportRequestSchema,
  note: z.string().trim().max(1000).optional(),
  draft: z.boolean().optional(),
});
export type ReportSubmitInput = z.infer<typeof reportSubmitSchema>;

export const REVIEW_ACTIONS = ['start_review', 'approve', 'reject', 'request_correction'] as const;
export type ReviewAction = (typeof REVIEW_ACTIONS)[number];

export const reportReviewSchema = z
  .object({
    action: z.enum(REVIEW_ACTIONS, { errorMap: () => ({ message: 'Select a review action' }) }),
    note: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) =>
      data.action === 'approve' ||
      data.action === 'start_review' ||
      Boolean(data.note && data.note.length >= 3),
    { message: 'Add a short note explaining this decision', path: ['note'] },
  );
export type ReportReviewInput = z.infer<typeof reportReviewSchema>;

export interface ReportHistoryEntryDto {
  status: ReportSubmissionStatus;
  actorName: string;
  at: string;
  note?: string;
}

export interface ReportSubmissionDto {
  id: string;
  type: ReportType;
  title: string;
  status: ReportSubmissionStatus;
  params: ReportRequest;
  branch?: { id: string; name: string; code: string };
  requestedByName?: string;
  submittedAt?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  history: ReportHistoryEntryDto[];
  createdAt: string;
}
