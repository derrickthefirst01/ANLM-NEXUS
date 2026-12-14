/**
 * Permission catalog. This is the single source of truth for RBAC on both
 * the API and the client. Permissions are additive; data scoping (organization,
 * branch, assigned records) is enforced separately by the API.
 */
export const PERMISSION_GROUPS = {
  dashboard: ['dashboard:read'],
  organization: ['org:read', 'org:manage'],
  branches: ['branches:read', 'branches:manage'],
  users: ['users:read', 'users:manage', 'roles:read', 'roles:manage'],
  children: [
    'children:read',
    'children:write',
    'children:archive',
    'children:delete',
    'children:import',
    'children:export',
  ],
  guardians: ['guardians:read', 'guardians:write'],
  sponsorship: [
    'sponsors:read',
    'sponsors:write',
    'sponsorships:read',
    'sponsorships:write',
  ],
  workers: ['workers:read', 'workers:manage', 'assignments:read', 'assignments:manage'],
  academics: ['academics:read', 'academics:write'],
  events: ['events:read', 'events:manage'],
  attendance: ['attendance:read', 'attendance:record', 'attendance:correct'],
  development: ['development:read', 'development:write'],
  documents: ['documents:read', 'documents:upload', 'documents:delete'],
  notifications: ['notifications:read'],
  reports: ['reports:read', 'reports:export', 'reports:approve'],
  imports: ['imports:manage'],
  dataQuality: ['data-quality:read', 'data-quality:manage'],
  audit: ['audit:read'],
  settings: ['settings:read', 'settings:manage'],
} as const;

type PermissionGroup = (typeof PERMISSION_GROUPS)[keyof typeof PERMISSION_GROUPS];

export type Permission = PermissionGroup[number];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(
  PERMISSION_GROUPS,
).flat() as Permission[];

const PERMISSION_SET = new Set<string>(ALL_PERMISSIONS);

export function isPermission(value: string): value is Permission {
  return PERMISSION_SET.has(value);
}

export const READ_ONLY_PERMISSIONS: readonly Permission[] = ALL_PERMISSIONS.filter((p) =>
  p.endsWith(':read'),
);

/**
 * Administrative capabilities that cannot be delegated to assigned-scope users
 * (mentors). Their data scope is limited to assigned children, so these
 * organization and account-management permissions would be out of scope.
 */
export const ASSIGNED_SCOPE_EXCLUDED_PERMISSIONS: readonly Permission[] = [
  'users:read',
  'users:manage',
  'roles:read',
  'roles:manage',
  'org:manage',
  'branches:manage',
  'settings:read',
  'settings:manage',
  'audit:read',
  'imports:manage',
  'data-quality:manage',
];
