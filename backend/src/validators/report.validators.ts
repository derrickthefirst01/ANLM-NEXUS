import { z } from 'zod';
import {
  REPORT_FORMATS,
  REPORT_SUBMISSION_STATUSES,
  paginationQuerySchema,
  reportRequestSchema,
} from '@anlm/shared';

export const reportExportSchema = reportRequestSchema.extend({
  format: z.enum(REPORT_FORMATS, { errorMap: () => ({ message: 'Select an export format' }) }),
});

export const listSubmissionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(REPORT_SUBMISSION_STATUSES).optional(),
});
