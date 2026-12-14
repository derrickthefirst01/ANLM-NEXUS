import { z } from 'zod';
import { emailSchema } from './auth';

const optionalEmail = z.union([z.literal(''), emailSchema]).optional();

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const timezoneSchema = z
  .string()
  .trim()
  .min(1, 'A time zone is required')
  .max(60)
  .refine(isValidTimeZone, 'Enter a valid IANA time zone, for example Africa/Kigali');

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name is required').max(200),
  shortName: z.string().trim().min(2, 'Short name is required').max(60),
  email: optionalEmail,
  phone: optionalText(30),
  website: z.union([z.literal(''), z.string().trim().url('Enter a valid website URL').max(300)]).optional(),
  address: optionalText(300),
  country: z.string().trim().min(2, 'Country is required').max(80),
  timezone: timezoneSchema,
});
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;

export const createBranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name is required').max(150),
  code: z
    .string()
    .trim()
    .min(2, 'Branch code must be at least 2 characters')
    .max(20, 'Branch code must be at most 20 characters')
    .regex(/^[A-Za-z0-9-]+$/, 'Use letters, numbers and hyphens only')
    .transform((value) => value.toUpperCase()),
  address: optionalText(300),
  phone: optionalText(30),
  email: optionalEmail,
  timezone: timezoneSchema.optional(),
  isActive: z.boolean().optional(),
});
export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export const updateBranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name is required').max(150).optional(),
  address: optionalText(300),
  phone: optionalText(30),
  email: optionalEmail,
  timezone: timezoneSchema.optional(),
  isActive: z.boolean().optional(),
});
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
