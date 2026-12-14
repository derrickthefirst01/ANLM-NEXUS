import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  DeveloperPortfolioItem,
  DeveloperServiceGroup,
  DeveloperTeamMember,
} from '@anlm/shared';

const createdAt = () =>
  timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export interface AcademicSubjectJson {
  name: string;
  marks: number;
  outOf: number;
  percent: number;
  grade: string;
}

export interface ChildHistoryChangeJson {
  field: string;
  label: string;
  from?: string | null;
  to?: string | null;
}

export interface ReportHistoryJson {
  status: string;
  actorName: string;
  at: Date;
  note?: string | null;
}

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  logoUrl: text('logo_url'),
  email: text('email'),
  phone: text('phone'),
  website: text('website'),
  address: text('address'),
  country: text('country').notNull().default('Rwanda'),
  timezone: text('timezone').notNull().default('Africa/Kigali'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const branches = pgTable('branches', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  address: text('address'),
  phone: text('phone'),
  email: text('email'),
  isActive: boolean('is_active').notNull().default(true),
  timezone: text('timezone').notNull().default('Africa/Kigali'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const roles = pgTable('roles', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  key: text('key').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  scope: text('scope').notNull(),
  permissions: text('permissions').array().notNull().default([]),
  isSystem: boolean('is_system').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  roleId: text('role_id').notNull(),
  branchIds: text('branch_ids').array().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  permissionOverrides: text('permission_overrides').array(),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true, mode: 'date' }),
  passwordChangedAt: timestamp('password_changed_at', { withTimezone: true, mode: 'date' }),
  avatarFileName: text('avatar_file_name'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
  replacedBy: text('replaced_by'),
  ip: text('ip'),
  userAgent: text('user_agent'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id'),
  actorId: text('actor_id'),
  actorName: text('actor_name'),
  actorEmail: text('actor_email'),
  action: text('action').notNull(),
  entityType: text('entity_type'),
  entityId: text('entity_id'),
  branchId: text('branch_id'),
  ip: text('ip'),
  userAgent: text('user_agent'),
  reason: text('reason'),
  metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
  createdAt: createdAt(),
});

export const systemSettings = pgTable('system_settings', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  key: text('key').notNull(),
  value: jsonb('value').$type<unknown>(),
  updatedBy: text('updated_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const developerProfiles = pgTable('developer_profiles', {
  id: text('id').primaryKey(),
  key: text('key').notNull().default('primary'),
  name: text('name').notNull(),
  role: text('role').notNull(),
  company: text('company').notNull(),
  tagline: text('tagline').notNull().default(''),
  bio: text('bio').notNull().default(''),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp').notNull(),
  location: text('location'),
  website: text('website'),
  team: jsonb('team').$type<DeveloperTeamMember[]>().notNull().default([]),
  portfolio: jsonb('portfolio').$type<DeveloperPortfolioItem[]>().notNull().default([]),
  serviceGroups: jsonb('service_groups').$type<DeveloperServiceGroup[]>().notNull().default([]),
  process: text('process').array().notNull().default([]),
  whyUs: text('why_us').array().notNull().default([]),
  whatsappNumbers: text('whatsapp_numbers').array().notNull().default([]),
  additionalPhones: text('additional_phones').array().notNull().default([]),
  additionalEmails: text('additional_emails').array().notNull().default([]),
  avatarFileName: text('avatar_file_name'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const children = pgTable('children', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  schoolId: text('school_id'),
  className: text('class_name'),
  academicYear: text('academic_year'),
  officialId: text('official_id').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  otherNames: text('other_names'),
  sex: text('sex').notNull(),
  dateOfBirth: timestamp('date_of_birth', { withTimezone: true, mode: 'date' }).notNull(),
  estimatedBirthDate: boolean('estimated_birth_date').notNull().default(false),
  status: text('status').notNull().default('active'),
  registrationDate: timestamp('registration_date', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  district: text('district'),
  sector: text('sector'),
  cell: text('cell'),
  village: text('village'),
  address: text('address'),
  healthNotes: text('health_notes'),
  notes: text('notes'),
  isArchived: boolean('is_archived').notNull().default(false),
  archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
  archivedBy: text('archived_by'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const guardians = pgTable('guardians', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  childId: text('child_id').notNull(),
  name: text('name').notNull(),
  relationship: text('relationship').notNull(),
  phone: text('phone').notNull(),
  altPhone: text('alt_phone'),
  email: text('email'),
  nationalId: text('national_id'),
  occupation: text('occupation'),
  address: text('address'),
  isPrimary: boolean('is_primary').notNull().default(false),
  notes: text('notes'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const childHistory = pgTable('child_history', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  childId: text('child_id').notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  reason: text('reason'),
  changes: jsonb('changes').$type<ChildHistoryChangeJson[]>().notNull().default([]),
  actorId: text('actor_id'),
  actorName: text('actor_name'),
  occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  createdAt: createdAt(),
});

export const sponsors = pgTable('sponsors', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull().default('individual'),
  status: text('status').notNull().default('active'),
  contactPerson: text('contact_person'),
  email: text('email'),
  phone: text('phone'),
  country: text('country').notNull().default('Rwanda'),
  city: text('city'),
  address: text('address'),
  notes: text('notes'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sponsorships = pgTable('sponsorships', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  sponsorId: text('sponsor_id').notNull(),
  childId: text('child_id').notNull(),
  status: text('status').notNull().default('active'),
  startDate: timestamp('start_date', { withTimezone: true, mode: 'date' }).notNull(),
  endDate: timestamp('end_date', { withTimezone: true, mode: 'date' }),
  reference: text('reference'),
  notes: text('notes'),
  endedReason: text('ended_reason'),
  endedBy: text('ended_by'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const workers = pgTable('workers', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  employeeCode: text('employee_code').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  phone: text('phone'),
  email: text('email'),
  jobTitle: text('job_title').notNull(),
  employmentType: text('employment_type').notNull().default('full_time'),
  status: text('status').notNull().default('active'),
  startDate: timestamp('start_date', { withTimezone: true, mode: 'date' }),
  notes: text('notes'),
  userId: text('user_id'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const assignments = pgTable('assignments', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  workerId: text('worker_id').notNull(),
  childId: text('child_id').notNull(),
  status: text('status').notNull().default('active'),
  assignedAt: timestamp('assigned_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  assignedBy: text('assigned_by'),
  assignedByName: text('assigned_by_name'),
  endedAt: timestamp('ended_at', { withTimezone: true, mode: 'date' }),
  endedBy: text('ended_by'),
  endedByName: text('ended_by_name'),
  endedReason: text('ended_reason'),
  notes: text('notes'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const schools = pgTable('schools', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  type: text('type').notNull(),
  location: text('location'),
  sector: text('sector'),
  phone: text('phone'),
  email: text('email'),
  contactPerson: text('contact_person'),
  notes: text('notes'),
  isActive: boolean('is_active').notNull().default(true),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const academicRecords = pgTable('academic_records', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  childId: text('child_id').notNull(),
  schoolId: text('school_id').notNull(),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  className: text('class_name').notNull(),
  subjects: jsonb('subjects').$type<AcademicSubjectJson[]>().notNull().default([]),
  average: doublePrecision('average').notNull(),
  grade: text('grade').notNull(),
  teacherComment: text('teacher_comment'),
  recordedBy: text('recorded_by'),
  recordedByName: text('recorded_by_name'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const events = pgTable('events', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  title: text('title').notNull(),
  type: text('type').notNull(),
  date: timestamp('date', { withTimezone: true, mode: 'date' }).notNull(),
  startTime: text('start_time'),
  endTime: text('end_time'),
  location: text('location'),
  notes: text('notes'),
  status: text('status').notNull().default('scheduled'),
  createdBy: text('created_by'),
  createdByName: text('created_by_name'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const attendance = pgTable('attendance', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  eventId: text('event_id').notNull(),
  childId: text('child_id').notNull(),
  status: text('status').notNull(),
  checkInAt: timestamp('check_in_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  recordedBy: text('recorded_by'),
  recordedByName: text('recorded_by_name'),
  method: text('method').notNull().default('id_lookup'),
  clientUuid: text('client_uuid'),
  notes: text('notes'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id').notNull(),
  childId: text('child_id').notNull(),
  academicRecordId: text('academic_record_id'),
  category: text('category').notNull(),
  title: text('title').notNull(),
  originalName: text('original_name').notNull(),
  storedName: text('stored_name').notNull(),
  mimeType: text('mime_type').notNull(),
  size: integer('size').notNull().default(0),
  storage: text('storage').notNull().default('local'),
  uploadedBy: text('uploaded_by'),
  uploadedByName: text('uploaded_by_name'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const reportSubmissions = pgTable('report_submissions', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  branchId: text('branch_id'),
  type: text('type').notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('submitted'),
  params: jsonb('params').$type<Record<string, unknown>>().notNull().default({}),
  requestedBy: text('requested_by').notNull(),
  requestedByName: text('requested_by_name'),
  submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'date' }),
  reviewedBy: text('reviewed_by'),
  reviewedByName: text('reviewed_by_name'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true, mode: 'date' }),
  reviewNote: text('review_note'),
  history: jsonb('history').$type<ReportHistoryJson[]>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type OrganizationRow = typeof organizations.$inferSelect;
export type BranchRow = typeof branches.$inferSelect;
export type RoleRow = typeof roles.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;
export type SystemSettingRow = typeof systemSettings.$inferSelect;
export type DeveloperProfileRow = typeof developerProfiles.$inferSelect;
export type ChildRow = typeof children.$inferSelect;
export type GuardianRow = typeof guardians.$inferSelect;
export type ChildHistoryRow = typeof childHistory.$inferSelect;
export type SponsorRow = typeof sponsors.$inferSelect;
export type SponsorshipRow = typeof sponsorships.$inferSelect;
export type WorkerRow = typeof workers.$inferSelect;
export type AssignmentRow = typeof assignments.$inferSelect;
export type SchoolRow = typeof schools.$inferSelect;
export type AcademicRecordRow = typeof academicRecords.$inferSelect;
export type EventRow = typeof events.$inferSelect;
export type AttendanceRow = typeof attendance.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type ReportSubmissionRow = typeof reportSubmissions.$inferSelect;
