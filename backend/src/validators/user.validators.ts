import { z } from 'zod';
import { paginationQuerySchema } from '@anlm/shared';

export const listUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  roleKey: z.string().trim().max(64).optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
});

export type ListUsersQueryInput = z.infer<typeof listUsersQuerySchema>;
