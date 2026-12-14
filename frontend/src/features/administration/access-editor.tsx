import {
  ASSIGNED_SCOPE_EXCLUDED_PERMISSIONS,
  PERMISSION_GROUPS,
  type Permission,
  type RoleScope,
} from '@anlm/shared';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { cn } from '@/lib/utils';

const GROUP_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  organization: 'Organization',
  branches: 'Branches',
  users: 'Users & roles',
  children: 'Children',
  guardians: 'Guardians',
  sponsorship: 'Sponsorship',
  workers: 'Workforce',
  academics: 'Academics',
  events: 'Events',
  attendance: 'Attendance',
  development: 'Development',
  documents: 'Documents',
  notifications: 'Notifications',
  reports: 'Reports & exports',
  imports: 'Imports',
  dataQuality: 'Data quality',
  audit: 'Audit',
  settings: 'Settings',
};

const MODULE_LABELS: Record<string, string> = {
  dashboard: 'dashboard',
  org: 'organization',
  branches: 'branches',
  users: 'users',
  roles: 'roles',
  children: 'children',
  guardians: 'guardians',
  sponsors: 'sponsors',
  sponsorships: 'sponsorships',
  workers: 'workers',
  assignments: 'assignments',
  academics: 'academic records',
  events: 'events',
  attendance: 'attendance',
  development: 'development records',
  documents: 'documents',
  notifications: 'notifications',
  reports: 'reports',
  imports: 'imports',
  'data-quality': 'data quality',
  audit: 'audit log',
  settings: 'settings',
};

const ACTION_LABELS: Record<string, string> = {
  read: 'View',
  write: 'Create & edit',
  manage: 'Manage',
  archive: 'Archive',
  import: 'Import',
  export: 'Export',
  upload: 'Upload',
  delete: 'Delete',
  record: 'Record',
  correct: 'Correct',
  approve: 'Approve',
};

function permissionLabel(permission: Permission): string {
  const [moduleKey, action] = permission.split(':');
  const module = MODULE_LABELS[moduleKey ?? ''] ?? moduleKey ?? permission;
  const verb = ACTION_LABELS[action ?? ''] ?? action ?? 'Access';
  return `${verb} ${module}`;
}

export function AccessEditor({
  value,
  onChange,
  rolePermissions,
  scope,
  disabled = false,
}: {
  value: Permission[];
  onChange: (permissions: Permission[]) => void;
  rolePermissions: Permission[];
  scope: RoleScope;
  disabled?: boolean;
}) {
  const { can } = useAuth();

  const toggle = (permission: Permission) => {
    if (value.includes(permission)) {
      onChange(value.filter((item) => item !== permission));
    } else {
      onChange([...value, permission]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm">
          <span className="font-medium">Custom access</span>{' '}
          <span className="text-muted-foreground">
            ({value.length} permission{value.length === 1 ? '' : 's'} selected)
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => onChange([...rolePermissions])}
        >
          Use role defaults
        </Button>
      </div>

      <div className="grid max-h-80 gap-4 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-2">
        {Object.entries(PERMISSION_GROUPS).map(([groupKey, permissions]) => {
          const visible = permissions.filter(
            (permission) =>
              scope !== 'assigned' ||
              !ASSIGNED_SCOPE_EXCLUDED_PERMISSIONS.includes(permission),
          );
          if (visible.length === 0) return null;

          return (
            <fieldset key={groupKey} className="space-y-1.5">
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {GROUP_LABELS[groupKey] ?? groupKey}
              </legend>
              {visible.map((permission) => {
                const allowedByActor = can(permission);
                const checked = value.includes(permission);
                return (
                  <label
                    key={permission}
                    className={cn(
                      'flex items-start gap-2 text-sm',
                      !allowedByActor && 'opacity-50',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                      checked={checked}
                      disabled={disabled || !allowedByActor}
                      onChange={() => toggle(permission)}
                    />
                    <span>
                      {permissionLabel(permission)}
                      {!allowedByActor ? (
                        <span className="block text-xs text-muted-foreground">
                          Outside your own access
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        {scope === 'assigned'
          ? 'Mentors only see children assigned to them; only access relevant to their caseload is listed.'
          : 'You can grant only permissions that you hold yourself.'}
      </p>
    </div>
  );
}
