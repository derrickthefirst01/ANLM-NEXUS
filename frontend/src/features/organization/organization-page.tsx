import { useQuery } from '@tanstack/react-query';
import { Building2, Globe2, Mail, MapPin, Pencil, Phone, Plus } from 'lucide-react';
import type { OrganizationDto } from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/lib/api';
import { BranchDialog, EditOrganizationDialog } from './organization-dialogs';
import { useBranches } from './use-branches';

export function OrganizationPage() {
  const { can } = useAuth();

  const orgQuery = useQuery({
    queryKey: ['organization'],
    queryFn: async () => {
      const result = await api.get<{ organization: OrganizationDto }>('/organization');
      return result.organization;
    },
    enabled: can('org:read'),
  });

  const branchesQuery = useBranches(can('branches:read'));

  if (!can('org:read')) {
    return (
      <div className="space-y-6">
        <PageHeader title="Organization & branches" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view organization records.
        </Alert>
      </div>
    );
  }

  const canManageOrg = can('org:manage');
  const canManageBranches = can('branches:manage');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization & branches"
        description="Organization profile, operational branches and their contact details."
        actions={
          canManageOrg && orgQuery.data ? (
            <EditOrganizationDialog
              organization={orgQuery.data}
              trigger={
                <Button variant="outline">
                  <Pencil />
                  Edit organization
                </Button>
              }
            />
          ) : null
        }
      />

      {orgQuery.isError ? (
        <Alert variant="destructive" title="Could not load organization">
          <Button
            variant="link"
            className="h-auto p-0 text-red-900 underline"
            onClick={() => void orgQuery.refetch()}
          >
            Try again
          </Button>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Organization profile</CardTitle>
                <CardDescription>Registered details for this workspace</CardDescription>
              </div>
              <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            {orgQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : orgQuery.data ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Name
                  </p>
                  <p className="mt-1 text-sm font-medium">{orgQuery.data.name}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Short name
                  </p>
                  <Badge variant="secondary" className="mt-1">
                    {orgQuery.data.shortName}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Country
                  </p>
                  <p className="mt-1 text-sm">{orgQuery.data.country}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Time zone
                  </p>
                  <p className="mt-1 text-sm">{orgQuery.data.timezone}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Address
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    {orgQuery.data.address ?? 'Not recorded'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Phone
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    {orgQuery.data.phone ?? 'Not recorded'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Email
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    {orgQuery.data.email ?? 'Not recorded'}
                  </p>
                </div>
                {orgQuery.data.website ? (
                  <div className="sm:col-span-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Website
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-sm">
                      <Globe2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      {orgQuery.data.website}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Branches</CardTitle>
                <CardDescription>
                  {branchesQuery.data
                    ? `${branchesQuery.data.length} visible branch(es)`
                    : 'Operational locations'}
                </CardDescription>
              </div>
              {canManageBranches ? (
                <BranchDialog
                  trigger={
                    <Button size="sm" variant="outline" aria-label="Add branch">
                      <Plus />
                      Add
                    </Button>
                  }
                />
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {branchesQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : branchesQuery.isError ? (
              <Alert variant="destructive">Could not load branches.</Alert>
            ) : branchesQuery.data && branchesQuery.data.length > 0 ? (
              <ul className="space-y-2">
                {branchesQuery.data.map((branch) => (
                  <li
                    key={branch.id}
                    className="rounded-lg border border-border bg-canvas/60 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{branch.name}</p>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={branch.isActive ? 'success' : 'secondary'}>
                          {branch.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        {canManageBranches ? (
                          <BranchDialog
                            branch={branch}
                            trigger={
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                aria-label={`Edit ${branch.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            }
                          />
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {branch.code} · {branch.timezone}
                    </p>
                    {branch.address || branch.phone ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[branch.address, branch.phone].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Building2}
                title="No branches"
                description="No branches are visible for your account."
                action={
                  canManageBranches ? (
                    <BranchDialog
                      trigger={
                        <Button size="sm" variant="outline">
                          <Plus />
                          Add branch
                        </Button>
                      }
                    />
                  ) : undefined
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Alert variant="warning" title="Development data">
        This pilot workspace uses fictional sample records during development. Do not enter real
        child information without formal authorization.
      </Alert>
    </div>
  );
}
