import { z } from 'zod';
import { EVENT_STATUSES, EVENT_TYPES, paginationQuerySchema } from '@anlm/shared';

const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .optional();

export const listEventsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  type: z.enum(EVENT_TYPES).optional(),
  status: z.enum(EVENT_STATUSES).optional(),
  branchId: z.string().trim().max(64).optional(),
  from: dateOnly,
  to: dateOnly,
});

export const childLookupQuerySchema = z.object({
  officialId: z.string().trim().min(1, 'Enter a child ID').max(30),
});

export const correctAttendanceSchema = z.object({
  status: z.enum(['present', 'absent']).optional(),
  notes: z.string().trim().max(500).optional(),
});
