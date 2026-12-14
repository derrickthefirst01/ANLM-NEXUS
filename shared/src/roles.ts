import { ALL_PERMISSIONS, type Permission } from './permissions';

export const ROLE_SCOPES = ['organization', 'branch', 'assigned'] as const;
export type RoleScope = (typeof ROLE_SCOPES)[number];

export interface RoleDefinition {
  key: string;
  name: string;
  description: string;
  scope: RoleScope;
  permissions: Permission[];
}

/**
 * System role catalog seeded per organization. Role scope drives data access:
 * - organization: all branches in the organization
 * - branch: only branches assigned to the user
 * - assigned: only children with an active worker assignment for the user
 *
 * A user's effective data scope is the intersection of their role scope and the
 * authorization checks enforced by services; permissions are additive.
 */
export const ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    key: 'super_admin',
    name: 'Super Administrator',
    description: 'Full system access, including roles, settings and audit review.',
    scope: 'organization',
    permissions: [...ALL_PERMISSIONS],
  },
  {
    key: 'director',
    name: 'Organization Director',
    description: 'Organization-wide management across all branches.',
    scope: 'organization',
    permissions: ALL_PERMISSIONS.filter(
      (p) => p !== 'roles:manage' && p !== 'settings:manage',
    ),
  },
  {
    key: 'branch_admin',
    name: 'Branch Administrator',
    description: 'Full operational management within assigned branches.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'org:read',
      'branches:read',
      'users:read',
      'users:manage',
      'roles:read',
      'children:read',
      'children:write',
      'children:archive',
      'children:delete',
      'children:import',
      'children:export',
      'guardians:read',
      'guardians:write',
      'sponsors:read',
      'sponsors:write',
      'sponsorships:read',
      'sponsorships:write',
      'workers:read',
      'workers:manage',
      'assignments:read',
      'assignments:manage',
      'academics:read',
      'academics:write',
      'events:read',
      'events:manage',
      'attendance:read',
      'attendance:record',
      'attendance:correct',
      'development:read',
      'development:write',
      'documents:read',
      'documents:upload',
      'documents:delete',
      'notifications:read',
      'reports:read',
      'reports:export',
      'reports:approve',
      'imports:manage',
      'data-quality:read',
      'data-quality:manage',
      'audit:read',
      'settings:read',
    ],
  },
  {
    key: 'sponsorship_officer',
    name: 'Sponsorship Officer',
    description: 'Manages sponsors, sponsorship relationships and related reports.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'org:read',
      'branches:read',
      'children:read',
      'guardians:read',
      'sponsors:read',
      'sponsors:write',
      'sponsorships:read',
      'sponsorships:write',
      'documents:read',
      'notifications:read',
      'reports:read',
      'reports:export',
      'data-quality:read',
    ],
  },
  {
    key: 'academic_officer',
    name: 'Academic Officer',
    description: 'Manages schools, academic structure, records and academic reports.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'branches:read',
      'children:read',
      'academics:read',
      'academics:write',
      'documents:read',
      'documents:upload',
      'notifications:read',
      'reports:read',
      'reports:export',
      'data-quality:read',
    ],
  },
  {
    key: 'event_coordinator',
    name: 'Event Coordinator',
    description: 'Creates events and oversees attendance for them.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'branches:read',
      'children:read',
      'events:read',
      'events:manage',
      'attendance:read',
      'attendance:record',
      'attendance:correct',
      'documents:read',
      'notifications:read',
      'reports:read',
      'reports:export',
    ],
  },
  {
    key: 'attendance_officer',
    name: 'Attendance Officer',
    description: 'Records event attendance using child ID lookup and check-in.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'branches:read',
      'events:read',
      'attendance:read',
      'attendance:record',
      'notifications:read',
    ],
  },
  {
    key: 'child_development_officer',
    name: 'Child Development Officer',
    description: 'Manages follow-ups, development records and progress observations.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'branches:read',
      'children:read',
      'guardians:read',
      'workers:read',
      'assignments:read',
      'development:read',
      'development:write',
      'documents:read',
      'notifications:read',
      'reports:read',
    ],
  },
  {
    key: 'data_entry_officer',
    name: 'Data Entry Officer',
    description: 'Registers and updates children, guardians and imported records.',
    scope: 'branch',
    permissions: [
      'dashboard:read',
      'branches:read',
      'children:read',
      'children:write',
      'children:import',
      'guardians:read',
      'guardians:write',
      'documents:read',
      'documents:upload',
      'imports:manage',
      'notifications:read',
      'data-quality:read',
    ],
  },
  {
    key: 'mentor',
    name: 'Mentor / Child Worker',
    description: 'Works only with children assigned to them.',
    scope: 'assigned',
    permissions: [
      'dashboard:read',
      'children:read',
      'guardians:read',
      'academics:read',
      'academics:write',
      'attendance:read',
      'attendance:record',
      'development:read',
      'development:write',
      'documents:read',
      'documents:upload',
      'events:read',
      'notifications:read',
      'reports:read',
      'reports:export',
    ],
  },
  {
    key: 'auditor',
    name: 'Auditor (Read-only)',
    description: 'Read-only access to authorized records and audit history.',
    scope: 'organization',
    permissions: [
      'dashboard:read',
      'org:read',
      'branches:read',
      'users:read',
      'roles:read',
      'children:read',
      'guardians:read',
      'sponsors:read',
      'sponsorships:read',
      'workers:read',
      'assignments:read',
      'academics:read',
      'events:read',
      'attendance:read',
      'development:read',
      'documents:read',
      'notifications:read',
      'reports:read',
      'data-quality:read',
      'audit:read',
      'settings:read',
    ],
  },
] as const;

export const SYSTEM_ROLE_KEYS: readonly string[] = ROLE_DEFINITIONS.map((r) => r.key);

export const SUPER_ADMIN_ROLE_KEY = 'super_admin';

export function isRoleScope(value: string): value is RoleScope {
  return (ROLE_SCOPES as readonly string[]).includes(value);
}
