import { z } from 'zod';
import { emailSchema } from './auth';

export const SCHOOL_TYPES = ['public', 'private', 'faith_based', 'community', 'other'] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];

export const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  public: 'Public',
  private: 'Private',
  faith_based: 'Faith-based',
  community: 'Community',
  other: 'Other',
};

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalPhone = z
  .union([
    z.literal(''),
    z
      .string()
      .trim()
      .min(7, 'Enter a valid phone number')
      .max(30, 'Phone number is too long')
      .regex(/^\+?[0-9][0-9\s()-]{5,28}$/, 'Enter a valid phone number'),
  ])
  .optional();
const optionalEmail = z.union([z.literal(''), emailSchema]).optional();

export const schoolCreateSchema = z.object({
  name: z.string().trim().min(2, 'School name is required').max(120, 'School name is too long'),
  code: z
    .string()
    .trim()
    .min(2, 'School code is required')
    .max(20, 'School code is too long')
    .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/, 'Use letters, numbers or hyphens')
    .transform((value) => value.toUpperCase()),
  type: z.enum(SCHOOL_TYPES, { errorMap: () => ({ message: 'Select the school type' }) }),
  branchId: z.string().trim().min(1, 'Select a branch').max(64),
  location: optionalText(160),
  sector: optionalText(80),
  phone: optionalPhone,
  email: optionalEmail,
  contactPerson: optionalText(120),
  notes: optionalText(1000),
  isActive: z.boolean().optional(),
});
export type SchoolCreateInput = z.infer<typeof schoolCreateSchema>;

export const schoolUpdateSchema = schoolCreateSchema.partial();
export type SchoolUpdateInput = z.infer<typeof schoolUpdateSchema>;

export interface SchoolBranchDto {
  id: string;
  name: string;
  code: string;
}

export interface SchoolDto {
  id: string;
  name: string;
  code: string;
  type: SchoolType;
  branch: SchoolBranchDto;
  location?: string;
  sector?: string;
  phone?: string;
  email?: string;
  contactPerson?: string;
  notes?: string;
  isActive: boolean;
  childrenCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolSummaryDto {
  id: string;
  name: string;
  code: string;
}
