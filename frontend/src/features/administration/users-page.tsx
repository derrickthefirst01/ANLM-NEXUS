import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserDto } from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/features/auth/auth-context';
import { useBranches } from '@/features/organization/use-branches';
import { formatDateTime } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import {
  CreateUserDialog,
  DeleteUserDialog,
  EditUserDialog,
  ResetUserPasswordDialog,
} from './user-dialogs';
import {
  ROLES_QUERY_KEY,
  assignableRolesFor,
  fetchRoles,
  fetchUsers,
  userListKey,
  type UserListParams,
} from './users-api';

const PAGE_SIZE = 20;

function branchLabel(user: UserDto, branches: { id: string; name: string }[]): string {
  if (user.branchIds.length === 0) return 'Whole organization';
  const names = user.branchIds
    .map((id) => branches.find((branch) => branch.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  if (names.length > 0) return names.join(', ');
  return `${user.branchIds.length} branch${user.branchIds.length === 1 ? '' : 'es'}`;
}

export function UsersPage() {
  const { can, user } = useAuth();
  const canRead = can('users:read');
  const canManage = can('users:manage');
  const canReadRoles = can('roles:read');
  const branchesQuery = useBranches(can('branches:read'));

  const [search, setSearch] = useState('');
  const [roleKey, setRoleKey] = useState('');
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [debouncedSearch, roleKey, status]);

  const params: UserListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    roleKey: roleKey || undefined,
    isActive: status === '' ? undefined : status === 'active',
  };

  const usersQuery = useQuery({
    queryKey: userListKey(params),
    queryFn: () => fetchUsers(params),
    enabled: canRead,
    placeholderData: keepPreviousData,
  });

  const rolesQuery = useQuery({
    queryKey: ROLES_QUERY_KEY,
    queryFn: fetchRoles,
    enabled: canRead && canReadRoles,
    staleTime: 10 * 60 * 1000,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Users & access" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view user accounts.
        </Alert>
      </div>
    );
  }

  const branches = branchesQuery.data ?? [];
  const allRoles = rolesQuery.data ?? [];
  const assignableRoles = assignableRolesFor(allRoles, user);
  const canCreate = canManage && assignableRoles.length > 0;
  const items = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const totalPages = usersQuery.data?.totalPages ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Users & access"
        description="Super administrators manage the whole system. Branch administrators add and manage users within their branches and choose each mentor's access."
        actions={
          canCreate ? (
            <CreateUserDialog
              roles={assignableRoles}
              branches={branches}
              trigger={
                <Button>
                  <Plus />
                  Add user
                </Button>
              }
            />
          ) : null
        }
      />

      {canManage && rolesQuery.isError ? (
        <Alert variant="destructive" title="Roles could not be loaded">
          Refresh the page before adding or editing users.
        </Alert>
      ) : null}

      {user?.customAccess ? (
        <Alert variant="warning" title="Custom access is enabled on your account">
          Your own permissions differ from your role defaults. Changes are limited to the
          access you hold.
        </Alert>
      ) : null}

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]">
            <div className="space-y-1.5">
              <Label htmlFor="user-search">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="user-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name or email"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-filter-role">Role</Label>
              <Select
                id="user-filter-role"
                value={roleKey}
                onChange={(event) => setRoleKey(event.target.value)}
              >
                <option value="">All visible roles</option>
                {assignableRoles.map((role) => (
                  <option key={role.key} value={role.key}>
                    {role.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-filter-status">Status</Label>
              <Select
                id="user-filter-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as '' | 'active' | 'inactive')
                }
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>

          {usersQuery.isLoading ? (
            <Skeleton className="h-48" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title="No users found"
              description="Add a user account to give a staff member or mentor access."
              action={
                canCreate ? (
                  <CreateUserDialog
                    roles={assignableRoles}
                    branches={branches}
                    trigger={
                      <Button size="sm">
                        <Plus />
                        Add user
                      </Button>
                    }
                  />
                ) : null
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Branches</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last sign-in</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.email}</p>
                    </TableCell>
                    <TableCell>
                      <p>{row.role.name}</p>
                      {row.permissionOverrides != null ? (
                        <Badge variant="gold" className="mt-1">
                          <ShieldCheck className="h-3 w-3" />
                          Custom access
                        </Badge>
                      ) : (
                        <p className="text-xs text-muted-foreground">Role defaults</p>
                      )}
                    </TableCell>
                    <TableCell className="max-w-56">
                      <span className="text-sm">{branchLabel(row, branches)}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.isActive ? 'success' : 'secondary'}>
                        {row.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.lastLoginAt ? formatDateTime(row.lastLoginAt) : 'Never'}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {canManage ? (
                          <EditUserDialog
                            user={row}
                            roles={assignableRoles}
                            branches={branches}
                            trigger={
                              <Button variant="ghost" size="sm">
                                Edit
                              </Button>
                            }
                          />
                        ) : null}
                        {canManage ? (
                          <ResetUserPasswordDialog
                            user={row}
                            trigger={
                              <Button variant="outline" size="sm">
                                <KeyRound />
                                Reset
                              </Button>
                            }
                          />
                        ) : null}
                        {canManage && row.id !== user?.id ? (
                          <DeleteUserDialog
                            user={row}
                            trigger={
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:bg-red-50 hover:text-destructive"
                              >
                                <Trash2 />
                                Delete
                              </Button>
                            }
                          />
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              {total === 0
                ? 'No records'
                : `Page ${usersQuery.data?.page ?? page} of ${Math.max(totalPages, 1)} • ${total} record${total === 1 ? '' : 's'}`}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
              >
                Next
                <ChevronRight />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
