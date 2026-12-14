import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Search, UsersRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CHILD_STATUSES,
  CHILD_STATUS_LABELS,
  type ChildStatus,
} from '@anlm/shared';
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
import { formatAge, formatDateOnly } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { childListKey, fetchChildren, type ChildListParams } from './children-api';
import { ChildStatusBadge, relationshipLabel } from './child-ui';

const PAGE_SIZE = 20;

export function ChildrenPage() {
  const { can } = useAuth();
  const canRead = can('children:read');
  const canWrite = can('children:write');
  const branchesQuery = useBranches(can('branches:read'));

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState<ChildStatus | ''>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, branchId, status, includeArchived]);

  const params: ChildListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    branchId: branchId || undefined,
    status: status || undefined,
    includeArchived,
  };

  const query = useQuery({
    queryKey: childListKey(params),
    queryFn: () => fetchChildren(params),
    enabled: canRead,
    placeholderData: keepPreviousData,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Children" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view child records.
        </Alert>
      </div>
    );
  }

  const hasFilters = Boolean(debouncedSearch || branchId || status || includeArchived);
  const clearFilters = () => {
    setSearch('');
    setBranchId('');
    setStatus('');
    setIncludeArchived(false);
  };

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Children"
        description="Search, review and manage child records within your authorized branches."
        actions={
          canWrite ? (
            <Button asChild>
              <Link to="/children/new">
                <Plus />
                Register child
              </Link>
            </Button>
          ) : null
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="child-search">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="child-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, official ID, guardian name or phone"
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="child-branch">Branch</Label>
              <Select
                id="child-branch"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
              >
                <option value="">All visible branches</option>
                {(branchesQuery.data ?? []).map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="child-status">Status</Label>
              <Select
                id="child-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as ChildStatus | '')}
              >
                <option value="">All statuses</option>
                {CHILD_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {CHILD_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={includeArchived}
                  onChange={(event) => setIncludeArchived(event.target.checked)}
                />
                Include archived
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {query.isLoading
                ? 'Loading child records…'
                : `${total} record${total === 1 ? '' : 's'}${hasFilters ? ' matching filters' : ''}`}
            </span>
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X />
                Clear filters
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {query.isError ? (
        <Alert variant="destructive" title="Could not load child records">
          <Button
            variant="link"
            className="h-auto p-0 text-red-900 underline"
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={UsersRound}
                title={hasFilters ? 'No matching children' : 'No child records yet'}
                description={
                  hasFilters
                    ? 'No child records match the current search and filters.'
                    : 'Registered children will appear here. Register the first child to begin.'
                }
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : canWrite ? (
                    <Button asChild size="sm">
                      <Link to="/children/new">
                        <Plus />
                        Register child
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Child</TableHead>
                  <TableHead className="hidden sm:table-cell">Branch</TableHead>
                  <TableHead className="hidden md:table-cell">Date of birth</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Primary guardian</TableHead>
                  <TableHead className="w-20 text-right">View</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((child) => (
                  <TableRow key={child.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/children/${child.id}`}
                          className="font-medium text-brand hover:underline"
                        >
                          {child.firstName} {child.lastName}
                        </Link>
                        {child.isArchived ? <Badge variant="secondary">Archived</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{child.officialId}</p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{child.branch.name}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span>{formatDateOnly(child.dateOfBirth)}</span>
                      <span className="ml-1 text-xs text-muted-foreground">
                        ({formatAge(child.dateOfBirth)})
                        {child.estimatedBirthDate ? ' est.' : ''}
                      </span>
                    </TableCell>
                    <TableCell>
                      <ChildStatusBadge status={child.status} />
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {child.primaryGuardian ? (
                        <span>
                          {child.primaryGuardian.name}
                          <span className="block text-xs text-muted-foreground">
                            {relationshipLabel(child.primaryGuardian.relationship)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs text-amber-700">No guardian recorded</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`/children/${child.id}`} aria-label={`Open ${child.firstName}`}>
                          Open
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || query.isFetching}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || query.isFetching}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              Next
              <ChevronRight />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
