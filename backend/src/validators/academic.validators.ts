import { z } from 'zod';
import {
  ACADEMIC_TERMS,
  SCHOOL_TYPES,
  academicYearSchema,
  paginationQuerySchema,
} from '@anlm/shared';

const optionalId = (max = 64) => z.string().trim().max(max).optional();

export const listSchoolsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  branchId: optionalId(),
  status: z.enum(['active', 'inactive']).optional(),
  type: z.enum(SCHOOL_TYPES).optional(),
});

export const listAcademicsQuerySchema = paginationQuerySchema.extend({
  childId: optionalId(),
  schoolId: optionalId(),
  academicYear: academicYearSchema.optional(),
  term: z.enum(ACADEMIC_TERMS).optional(),
  className: z.string().trim().max(40).optional(),
});

export const missingAcademicsQuerySchema = z.object({
  academicYear: academicYearSchema,
  term: z.enum(ACADEMIC_TERMS),
  schoolId: optionalId(),
  className: z.string().trim().max(40).optional(),
});
