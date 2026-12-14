import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, GraduationCap, Search, UsersRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { fetchSchools } from '@/features/schools/schools-api';
import { formatAge, formatDateOnly } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { childListKey, fetchChildren, type ChildListParams } from './children-api';
import { ChildStatusBadge, relationshipLabel } from './child-ui';

const PAGE_SIZE = 20;

export function MyChildrenPage() {
  const { can, user } = useAuth();
  const canRead = can('children:read');
  const assignedScope = user?.role.scope === 'assigned';

  const [search, setSearch] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [className, setClassName] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const debouncedClass = useDebouncedValue(className.trim(), 300);
  useEffect(() => setPage(1), [debouncedSearch, schoolId, debouncedClass]);

  const schoolsQuery = useQuery({
    queryKey: ['schools', 'directory-options'],
    queryFn: () => fetchSchools({ page: 1, pageSize: 100, status: 'active' }),
    enabled: canRead,
    staleTime: 5 * 60 * 1000,
  });
  const schools = schoolsQuery.data?.items ?? [];

  const params: ChildListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    schoolId: schoolId || undefined,
    className: debouncedClass || undefined,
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
        <PageHeader title="My children" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view child records.
        </Alert>
      </div>
    );
  }

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;
  const hasFilters = Boolean(debouncedSearch || schoolId || debouncedClass);

  const clearFilters = () => {
    setSearch('');
    setSchoolId('');
    setClassName('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={assignedScope ? 'Assigned caseload' : 'Child directory'}
        title="My children"
        description={
          assignedScope
            ? 'Children currently assigned to you. Search by ID or name, filter by school and class, then open the profile for attendance, academics and documents.'
            : 'Children within your branch scope. Search by ID or name and filter by school and class.'
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="my-child-search">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="my-child-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Child ID, name, guardian or phone"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="my-child-school">School</Label>
              <Select
                id="my-child-school"
                value={schoolId}
                onChange={(event) => setSchoolId(event.target.value)}
              >
                <option value="">All schools</option>
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="my-child-class">Class</Label>
              <Input
                id="my-child-class"
                value={className}
                onChange={(event) => setClassName(event.target.value)}
                placeholder="e.g. P4"
              />
            </div>
            <div className="flex items-end">
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X />
                  Clear
                </Button>
              ) : null}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {query.isLoading
              ? 'Loading children…'
              : `${total} child${total === 1 ? '' : 'ren'}${assignedScope ? ' assigned to you' : ' in scope'}`}
          </p>
        </CardContent>
      </Card>

      {query.isError ? (
        <Alert variant="destructive" title="Could not load children">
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
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={assignedScope ? UsersRound : GraduationCap}
                title={hasFilters ? 'No matching children' : assignedScope ? 'No assigned children yet' : 'No children found'}
                description={
                  assignedScope
                    ? 'Children assigned to you by an administrator appear here. Contact your supervisor if an assignment is missing.'
                    : 'Registered children in your branch scope will appear here.'
                }
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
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
                  <TableHead className="hidden sm:table-cell">School</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead className="hidden md:table-cell">Date of birth</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Primary guardian</TableHead>
                  <TableHead className="w-20 text-right">Profile</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((child) => (
                  <TableRow key={child.id}>
                    <TableCell>
                      <Link
                        to={`/children/${child.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {child.firstName} {child.lastName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{child.officialId}</p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {child.school?.name ?? <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {child.className ?? <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {formatDateOnly(child.dateOfBirth)}
                      <span className="ml-1 text-xs text-muted-foreground">
                        ({formatAge(child.dateOfBirth)})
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
                        <Badge variant="warning">Missing</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/children/${child.id}`}>Open</Link>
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
              onClick={() => setPage((current) => current + 1)}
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
