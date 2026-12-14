import { z } from 'zod';
import {
  ASSIGNMENT_STATUSES,
  SPONSORSHIP_STATUSES,
  SPONSOR_STATUSES,
  WORKER_STATUSES,
  paginationQuerySchema,
} from '@anlm/shared';

export const listSponsorsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  branchId: z.string().trim().max(64).optional(),
  status: z.enum(SPONSOR_STATUSES).optional(),
});

export const listSponsorshipsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  branchId: z.string().trim().max(64).optional(),
  status: z.enum(SPONSORSHIP_STATUSES).optional(),
  sponsorId: z.string().trim().max(64).optional(),
  childId: z.string().trim().max(64).optional(),
});

export const listWorkersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  branchId: z.string().trim().max(64).optional(),
  status: z.enum(WORKER_STATUSES).optional(),
});

export const listAssignmentsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  branchId: z.string().trim().max(64).optional(),
  status: z.enum(ASSIGNMENT_STATUSES).optional(),
  workerId: z.string().trim().max(64).optional(),
  childId: z.string().trim().max(64).optional(),
});
