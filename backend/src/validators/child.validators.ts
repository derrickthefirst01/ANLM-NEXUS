import { z } from 'zod';
import { CHILD_STATUSES, paginationQuerySchema } from '@anlm/shared';

export const listChildrenQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  branchId: z.string().trim().max(64).optional(),
  status: z.enum(CHILD_STATUSES).optional(),
  schoolId: z.string().trim().max(64).optional(),
  className: z.string().trim().max(40).optional(),
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export type ListChildrenQuery = z.infer<typeof listChildrenQuerySchema>;
