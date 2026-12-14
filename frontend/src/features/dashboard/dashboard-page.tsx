import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  CalendarDays,
  KeyRound,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BranchDto, OrganizationDto } from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { WorkerDashboard } from './worker-dashboard';

const scopeDescriptions = {
  organization: 'Organization-wide access across all branches',
  branch: 'Access limited to your assigned branches',
  assigned: 'Access limited to children assigned to you',
} as const;

export function DashboardPage() {
  const { user, can } = useAuth();

  const orgQuery = useQuery({
    queryKey: ['organization'],
    queryFn: async () => {
      const result = await api.get<{ organization: OrganizationDto }>('/organization');
      return result.organization;
    },
    enabled: can('org:read'),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const result = await api.get<{ branches: BranchDto[] }>('/branches');
      return result.branches;
    },
    enabled: can('branches:read'),
  });

  if (!user) return null;

  const firstName = user.name.split(' ')[0] ?? user.name;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${firstName}`}
        description="Your workspace summary. Module cards appear as each phase of the system is delivered."
        actions={
          <Badge variant="outline" className="gap-1.5 px-3 py-1.5 text-xs">
            <CalendarDays className="h-3.5 w-3.5 text-maroon" aria-hidden="true" />
            {formatDate(new Date(), {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Badge>
        }
      />

      {user.role.scope === 'assigned' && can('dashboard:read') ? <WorkerDashboard /> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle>Your access</CardTitle>
              <ShieldCheck className="h-4 w-4 text-maroon" aria-hidden="true" />
            </div>
            <CardDescription>{user.role.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="maroon">{user.role.permissions.length} permissions</Badge>
              <Badge variant="secondary">{user.branchIds.length} branches</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{scopeDescriptions[user.role.scope]}</p>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/profile">
                <UserRound />
                View profile
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle>Organization</CardTitle>
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <CardDescription>{user.organization.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {orgQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ) : orgQuery.isError ? (
              <Alert variant="destructive">Could not load organization details.</Alert>
            ) : orgQuery.data ? (
              <dl className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Short name</dt>
                  <dd className="font-medium">{orgQuery.data.shortName}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Country</dt>
                  <dd className="font-medium">{orgQuery.data.country}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Time zone</dt>
                  <dd className="font-medium">{orgQuery.data.timezone}</dd>
                </div>
              </dl>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle>Branches</CardTitle>
              <KeyRound className="h-4 w-4 text-gold" aria-hidden="true" />
            </div>
            <CardDescription>
              {user.role.scope === 'branch'
                ? 'Only branches you are assigned to are listed'
                : 'Active operational locations'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {branchesQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : branchesQuery.isError ? (
              <Alert variant="destructive">Could not load branches.</Alert>
            ) : branchesQuery.data && branchesQuery.data.length > 0 ? (
              <ul className="divide-y divide-border">
                {branchesQuery.data.slice(0, 4).map((branch) => (
                  <li key={branch.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{branch.name}</p>
                      <p className="text-xs text-muted-foreground">{branch.code} · {branch.timezone}</p>
                    </div>
                    <Badge variant={branch.isActive ? 'success' : 'secondary'}>
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Building2}
                title="No branches available"
                description="No branches are visible for your account."
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Alert variant="info" title="Bugesera pilot — development build">
        This workspace is a proposed management system for Africa New Life Ministries. All sample
        records are fictional, and modules are delivered in phases. Only completed modules appear
        in the navigation.
      </Alert>
    </div>
  );
}
