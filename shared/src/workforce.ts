import { z } from 'zod';
import { emailSchema, passwordSchema } from './auth';

export const SPONSOR_TYPES = ['individual', 'organization', 'church', 'corporate', 'other'] as const;
export type SponsorType = (typeof SPONSOR_TYPES)[number];

export const SPONSOR_STATUSES = ['active', 'inactive'] as const;
export type SponsorStatus = (typeof SPONSOR_STATUSES)[number];

export const SPONSORSHIP_STATUSES = ['active', 'ended'] as const;
export type SponsorshipStatus = (typeof SPONSORSHIP_STATUSES)[number];

export const WORKER_STATUSES = ['active', 'inactive'] as const;
export type WorkerStatus = (typeof WORKER_STATUSES)[number];

export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'volunteer', 'contract'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const ASSIGNMENT_STATUSES = ['active', 'ended'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const SPONSOR_TYPE_LABELS: Record<SponsorType, string> = {
  individual: 'Individual',
  organization: 'Organization',
  church: 'Church',
  corporate: 'Corporate',
  other: 'Other',
};

export const SPONSOR_STATUS_LABELS: Record<SponsorStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
};

export const SPONSORSHIP_STATUS_LABELS: Record<SponsorshipStatus, string> = {
  active: 'Active',
  ended: 'Ended',
};

export const WORKER_STATUS_LABELS: Record<WorkerStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full time',
  part_time: 'Part time',
  volunteer: 'Volunteer',
  contract: 'Contract',
};

export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  active: 'Active',
  ended: 'Ended',
};

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalEmail = z.union([z.literal(''), emailSchema]).optional();
const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Enter a valid phone number')
  .max(30, 'Phone number is too long')
  .regex(/^\+?[0-9][0-9\s()-]{5,28}$/, 'Enter a valid phone number');
const optionalPhone = z.union([z.literal(''), phoneSchema]).optional();
const namePattern = /^[\p{L}][\p{L}\p{M}' .-]*$/u;

function personName(label: string, max = 80) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max)
    .regex(namePattern, `${label} contains unsupported characters`);
}

function dateOnly(label: string) {
  return z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must use the format YYYY-MM-DD`)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }, `${label} is not a valid date`)
    .refine((value) => value >= '1900-01-01' && value <= '2100-12-31', `${label} is out of range`);
}

export const sponsorInputSchema = z.object({
  name: z.string().trim().min(2, 'Sponsor name is required').max(150),
  type: z.enum(SPONSOR_TYPES, { errorMap: () => ({ message: 'Select a sponsor type' }) }),
  branchId: z.string().trim().min(1, 'Select a branch').max(64),
  contactPerson: optionalText(120),
  email: optionalEmail,
  phone: optionalPhone,
  country: z.string().trim().min(2, 'Country is required').max(80),
  city: optionalText(80),
  address: optionalText(250),
  status: z.enum(SPONSOR_STATUSES).optional(),
  notes: optionalText(2000),
});
export type SponsorInput = z.infer<typeof sponsorInputSchema>;

export const updateSponsorSchema = sponsorInputSchema.partial();
export type UpdateSponsorInput = z.infer<typeof updateSponsorSchema>;

export const sponsorshipInputSchema = z.object({
  sponsorId: z.string().trim().min(1, 'Select a sponsor').max(64),
  childId: z.string().trim().min(1, 'Select a child').max(64),
  startDate: dateOnly('Start date').optional(),
  reference: optionalText(100),
  notes: optionalText(2000),
});
export type SponsorshipInput = z.infer<typeof sponsorshipInputSchema>;

export const endSponsorshipSchema = z.object({
  endDate: dateOnly('End date').optional(),
  reason: z.string().trim().max(500).optional(),
});
export type EndSponsorshipInput = z.infer<typeof endSponsorshipSchema>;

export const workerInputSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2, 'Employee code is required')
    .max(30, 'Employee code is too long')
    .regex(/^[A-Za-z0-9-]+$/, 'Use letters, numbers or hyphens')
    .transform((value) => value.toUpperCase()),
  firstName: personName('First name'),
  lastName: personName('Last name'),
  branchId: z.string().trim().min(1, 'Select a branch').max(64),
  phone: optionalPhone,
  email: optionalEmail,
  jobTitle: z.string().trim().min(2, 'Job title is required').max(120),
  employmentType: z.enum(EMPLOYMENT_TYPES, {
    errorMap: () => ({ message: 'Select an employment type' }),
  }),
  startDate: dateOnly('Start date').optional(),
  status: z.enum(WORKER_STATUSES).optional(),
  notes: optionalText(2000),
});
export type WorkerInput = z.infer<typeof workerInputSchema>;

export const updateWorkerSchema = workerInputSchema.partial();
export type UpdateWorkerInput = z.infer<typeof updateWorkerSchema>;

export const workerAccountSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  roleKey: z.string().trim().min(1, 'Select a role').max(64),
  permissions: z.array(z.string().trim().min(1).max(64)).max(100).optional(),
});
export type WorkerAccountInput = z.infer<typeof workerAccountSchema>;

export const assignmentInputSchema = z.object({
  workerId: z.string().trim().min(1, 'Select a worker').max(64),
  childId: z.string().trim().min(1, 'Select a child').max(64),
  notes: optionalText(1000),
});
export type AssignmentInput = z.infer<typeof assignmentInputSchema>;

export const bulkAssignmentSchema = z.object({
  workerId: z.string().trim().min(1, 'Select a worker').max(64),
  childIds: z
    .array(z.string().trim().min(1).max(64))
    .min(1, 'Select at least one child')
    .max(100, 'Assign at most 100 children at a time')
    .transform((ids) => [...new Set(ids)]),
  notes: optionalText(1000),
});
export type BulkAssignmentInput = z.infer<typeof bulkAssignmentSchema>;

export const endAssignmentSchema = z.object({
  endDate: dateOnly('End date').optional(),
  reason: z.string().trim().max(500).optional(),
});
export type EndAssignmentInput = z.infer<typeof endAssignmentSchema>;

export const bulkRangeAssignmentSchema = z
  .object({
    workerId: z.string().trim().min(1, 'Select a worker').max(64),
    fromOfficialId: z.string().trim().min(2, 'Enter the first child ID').max(30),
    toOfficialId: z.string().trim().min(2, 'Enter the last child ID').max(30),
    notes: optionalText(1000),
  })
  .transform((data) => ({
    ...data,
    fromOfficialId: data.fromOfficialId.toUpperCase(),
    toOfficialId: data.toOfficialId.toUpperCase(),
  }))
  .refine((data) => data.fromOfficialId <= data.toOfficialId, {
    message: 'The first child ID must come before the last child ID',
    path: ['toOfficialId'],
  });
export type BulkRangeAssignmentInput = z.infer<typeof bulkRangeAssignmentSchema>;

export const transferAssignmentSchema = z.object({
  childId: z.string().trim().min(1, 'Select a child').max(64),
  toWorkerId: z.string().trim().min(1, 'Select the receiving worker').max(64),
  reason: z.string().trim().max(500).optional(),
});
export type TransferAssignmentInput = z.infer<typeof transferAssignmentSchema>;

export interface SponsorDto {
  id: string;
  name: string;
  type: SponsorType;
  status: SponsorStatus;
  branch: { id: string; name: string; code: string };
  contactPerson?: string;
  email?: string;
  phone?: string;
  country: string;
  city?: string;
  address?: string;
  notes?: string;
  activeSponsorships: number;
  createdAt: string;
  updatedAt: string;
}

export interface SponsorshipDto {
  id: string;
  sponsor: { id: string; name: string; status: SponsorStatus };
  child: {
    id: string;
    officialId: string;
    firstName: string;
    lastName: string;
    status: string;
    isArchived: boolean;
  };
  branch: { id: string; name: string; code: string };
  status: SponsorshipStatus;
  startDate: string;
  endDate?: string;
  reference?: string;
  notes?: string;
  endedReason?: string;
  createdAt: string;
}

export interface WorkerAccountDto {
  userId: string;
  name: string;
  email: string;
  isActive: boolean;
  mustChangePassword: boolean;
  roleKey?: string;
  roleName?: string;
  customAccess: boolean;
}

export interface WorkerDto {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  branch: { id: string; name: string; code: string };
  phone?: string;
  email?: string;
  jobTitle: string;
  employmentType: EmploymentType;
  status: WorkerStatus;
  startDate?: string;
  notes?: string;
  account?: WorkerAccountDto;
  activeAssignments: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentWorkerSummary {
  id: string;
  employeeCode: string;
  fullName: string;
  status: WorkerStatus;
}

export interface AssignmentChildSummary {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
  status: string;
  isArchived: boolean;
}

export interface AssignmentDto {
  id: string;
  worker: AssignmentWorkerSummary;
  child: AssignmentChildSummary;
  branch: { id: string; name: string; code: string };
  status: AssignmentStatus;
  assignedAt: string;
  endedAt?: string;
  notes?: string;
  assignedByName?: string;
  endedByName?: string;
  endedReason?: string;
}

export interface BulkAssignmentResult {
  assigned: number;
  skipped: number;
  results: AssignmentDto[];
}
