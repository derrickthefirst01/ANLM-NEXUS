import { z } from 'zod';
import { emailSchema } from './auth';

export const CHILD_STATUSES = ['active', 'inactive', 'transferred', 'graduated'] as const;
export type ChildStatus = (typeof CHILD_STATUSES)[number];

export const CHILD_SEXES = ['female', 'male'] as const;
export type ChildSex = (typeof CHILD_SEXES)[number];

export const GUARDIAN_RELATIONSHIPS = [
  'mother',
  'father',
  'grandparent',
  'aunt_uncle',
  'sibling',
  'other_relative',
  'legal_guardian',
  'other',
] as const;
export type GuardianRelationship = (typeof GUARDIAN_RELATIONSHIPS)[number];

export const GUARDIAN_RELATIONSHIP_LABELS: Record<GuardianRelationship, string> = {
  mother: 'Mother',
  father: 'Father',
  grandparent: 'Grandparent',
  aunt_uncle: 'Aunt / uncle',
  sibling: 'Sibling',
  other_relative: 'Other relative',
  legal_guardian: 'Legal guardian',
  other: 'Other',
};

export const CHILD_STATUS_LABELS: Record<ChildStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
  transferred: 'Transferred',
  graduated: 'Graduated',
};

export const CHILD_SEX_LABELS: Record<ChildSex, string> = {
  female: 'Female',
  male: 'Male',
};

export const CHILD_HISTORY_TYPES = [
  'created',
  'updated',
  'status_changed',
  'branch_transferred',
  'guardian_added',
  'guardian_updated',
  'guardian_removed',
  'archived',
  'restored',
] as const;
export type ChildHistoryType = (typeof CHILD_HISTORY_TYPES)[number];

const namePattern = /^[\p{L}][\p{L}\p{M}' .-]*$/u;

function personName(label: string, max = 80) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`)
    .regex(namePattern, `${label} contains unsupported characters`);
}

const optionalText = (max: number) => z.string().trim().max(max).optional();

function dateOnly({
  label,
  minYear,
  notFuture = true,
}: {
  label: string;
  minYear?: number;
  notFuture?: boolean;
}) {
  return z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must use the format YYYY-MM-DD`)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }, `${label} is not a valid date`)
    .refine(
      (value) => !minYear || new Date(`${value}T00:00:00Z`).getUTCFullYear() >= minYear,
      `${label} cannot be before ${minYear ?? 1900}`,
    )
    .refine(
      (value) => !notFuture || new Date(`${value}T00:00:00Z`) <= new Date(),
      `${label} cannot be in the future`,
    );
}

export const officialIdSchema = z
  .string()
  .trim()
  .min(2, 'Official child ID is required')
  .max(30, 'Official child ID is too long')
  .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, 'Use letters, numbers, dots, slashes or hyphens')
  .transform((value) => value.toUpperCase());

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Enter a valid phone number')
  .max(30, 'Phone number is too long')
  .regex(/^\+?[0-9][0-9\s()-]{5,28}$/, 'Enter a valid phone number');

const optionalPhone = z.union([z.literal(''), phoneSchema]).optional();
const optionalEmail = z.union([z.literal(''), emailSchema]).optional();

export const guardianInputSchema = z.object({
  name: personName("Guardian's name", 120),
  relationship: z.enum(GUARDIAN_RELATIONSHIPS, {
    errorMap: () => ({ message: 'Select the guardian relationship' }),
  }),
  phone: phoneSchema,
  altPhone: optionalPhone,
  email: optionalEmail,
  nationalId: z
    .union([z.literal(''), z.string().trim().regex(/^\d{6,20}$/, 'National ID must contain 6 to 20 digits')])
    .optional(),
  occupation: optionalText(120),
  address: optionalText(200),
  isPrimary: z.boolean().optional(),
  notes: optionalText(1000),
});
export type GuardianInput = z.infer<typeof guardianInputSchema>;

export const guardianUpdateSchema = guardianInputSchema.partial();
export type GuardianUpdateInput = z.infer<typeof guardianUpdateSchema>;

export const createChildSchema = z
  .object({
    officialId: officialIdSchema,
    firstName: personName('First name'),
    lastName: personName('Last name'),
    otherNames: optionalText(120),
    sex: z.enum(CHILD_SEXES, { errorMap: () => ({ message: 'Select the child’s sex' }) }),
    dateOfBirth: dateOnly({ label: 'Date of birth', minYear: 1900 }),
    estimatedBirthDate: z.boolean().optional(),
    branchId: z.string().trim().min(1, 'Select a branch').max(64),
    registrationDate: dateOnly({ label: 'Registration date', minYear: 1900 }).optional(),
    district: optionalText(80),
    sector: optionalText(80),
    cell: optionalText(80),
    village: optionalText(80),
    address: optionalText(200),
    healthNotes: optionalText(2000),
    notes: optionalText(2000),
    guardians: z.array(guardianInputSchema).max(6, 'Record at most 6 guardians').optional(),
  })
  .refine(
    (data) => (data.guardians ?? []).filter((guardian) => guardian.isPrimary).length <= 1,
    { message: 'Only one guardian can be marked as primary', path: ['guardians'] },
  );
export type CreateChildInput = z.infer<typeof createChildSchema>;

export const updateChildSchema = z.object({
  officialId: officialIdSchema.optional(),
  firstName: personName('First name').optional(),
  lastName: personName('Last name').optional(),
  otherNames: optionalText(120),
  sex: z.enum(CHILD_SEXES).optional(),
  dateOfBirth: dateOnly({ label: 'Date of birth', minYear: 1900 }).optional(),
  estimatedBirthDate: z.boolean().optional(),
  registrationDate: dateOnly({ label: 'Registration date', minYear: 1900 }).optional(),
  district: optionalText(80),
  sector: optionalText(80),
  cell: optionalText(80),
  village: optionalText(80),
  address: optionalText(200),
  healthNotes: optionalText(2000),
  notes: optionalText(2000),
});
export type UpdateChildInput = z.infer<typeof updateChildSchema>;

export const childStatusChangeSchema = z.object({
  status: z.enum(CHILD_STATUSES),
  reason: z.string().trim().min(3, 'Provide a reason for the status change').max(500),
});
export type ChildStatusChangeInput = z.infer<typeof childStatusChangeSchema>;

export const transferChildSchema = z.object({
  branchId: z.string().trim().min(1, 'Select the destination branch').max(64),
  reason: z.string().trim().max(500).optional(),
});
export type TransferChildInput = z.infer<typeof transferChildSchema>;

export const archiveChildSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a reason for archiving this record').max(500),
});
export type ArchiveChildInput = z.infer<typeof archiveChildSchema>;

export const restoreChildSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
export type RestoreChildInput = z.infer<typeof restoreChildSchema>;

export const deleteChildSchema = z.object({
  confirmOfficialId: z
    .string()
    .trim()
    .min(1, 'Type the official ID to confirm deletion')
    .max(30),
  reason: z.string().trim().min(3, 'Provide a reason for deleting this record').max(500),
});
export type DeleteChildInput = z.infer<typeof deleteChildSchema>;

export interface ChildBranchDto {
  id: string;
  name: string;
  code: string;
}

export interface ChildGuardianDto {
  id: string;
  name: string;
  relationship: GuardianRelationship;
  phone: string;
  altPhone?: string;
  email?: string;
  nationalId?: string;
  occupation?: string;
  address?: string;
  isPrimary: boolean;
  notes?: string;
  createdAt: string;
}

export interface PrimaryGuardianSummary {
  id: string;
  name: string;
  relationship: GuardianRelationship;
  phone: string;
}

export interface ChildListItemDto {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
  otherNames?: string;
  sex: ChildSex;
  dateOfBirth: string;
  estimatedBirthDate: boolean;
  status: ChildStatus;
  isArchived: boolean;
  branch: ChildBranchDto;
  registrationDate: string;
  school?: { id: string; name: string; code: string };
  className?: string;
  academicYear?: string;
  primaryGuardian?: PrimaryGuardianSummary;
  guardianCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChildDto extends Omit<ChildListItemDto, 'primaryGuardian' | 'guardianCount'> {
  district?: string;
  sector?: string;
  cell?: string;
  village?: string;
  address?: string;
  healthNotes?: string;
  notes?: string;
  archivedAt?: string;
  guardians: ChildGuardianDto[];
}

export interface ChildHistoryChangeDto {
  field: string;
  label: string;
  from?: string;
  to?: string;
}

export interface ChildHistoryDto {
  id: string;
  type: ChildHistoryType;
  title: string;
  description?: string;
  reason?: string;
  changes: ChildHistoryChangeDto[];
  actorName?: string;
  occurredAt: string;
  createdAt: string;
}
