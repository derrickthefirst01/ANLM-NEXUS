import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pencil, Plus, School, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SCHOOL_TYPES,
  SCHOOL_TYPE_LABELS,
  type SchoolType,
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
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { SchoolDialog } from './school-dialog';
import { fetchSchools, schoolListKey, type SchoolListParams } from './schools-api';

const PAGE_SIZE = 20;

export function SchoolsPage() {
  const { can } = useAuth();
  const canRead = can('academics:read');
  const canWrite = can('academics:write');
  const branchesQuery = useBranches(can('branches:read'));

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [type, setType] = useState<SchoolType | ''>('');
  const [status, setStatus] = useState<'active' | 'inactive' | ''>('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [debouncedSearch, branchId, type, status]);

  const params: SchoolListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    branchId: branchId || undefined,
    type: type || undefined,
    status: status || undefined,
  };

  const query = useQuery({
    queryKey: schoolListKey(params),
    queryFn: () => fetchSchools(params),
    enabled: canRead,
    placeholderData: keepPreviousData,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Schools" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view the schools directory.
        </Alert>
      </div>
    );
  }

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;
  const branches = branchesQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academics"
        title="Schools directory"
        description="School records used by enrollment, academic results and reports."
        actions={
          canWrite ? (
            <SchoolDialog
              trigger={
                <Button>
                  <Plus />
                  New school
                </Button>
              }
            />
          ) : null
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="school-search">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="school-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, code, sector or contact"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-filter-branch">Branch</Label>
              <Select
                id="school-filter-branch"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
              >
                <option value="">All visible branches</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-filter-type">Type</Label>
              <Select
                id="school-filter-type"
                value={type}
                onChange={(event) => setType(event.target.value as SchoolType | '')}
              >
                <option value="">All types</option>
                {SCHOOL_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {SCHOOL_TYPE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-filter-status">Status</Label>
              <Select
                id="school-filter-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as 'active' | 'inactive' | '')
                }
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {query.isLoading
              ? 'Loading schools…'
              : `${total} school${total === 1 ? '' : 's'} visible to your account`}
          </p>
        </CardContent>
      </Card>

      {query.isError ? (
        <Alert variant="destructive" title="Could not load schools">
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
                icon={School}
                title="No schools found"
                description="Register schools to connect children, academic results and reports."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead className="hidden sm:table-cell">Branch</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead className="text-right">Children</TableHead>
                  <TableHead>Status</TableHead>
                  {canWrite ? <TableHead className="w-16 text-right">Edit</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((school) => (
                  <TableRow key={school.id}>
                    <TableCell>
                      <p className="font-medium">{school.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {school.code}
                        {school.location ? ` · ${school.location}` : ''}
                      </p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{school.branch.name}</TableCell>
                    <TableCell>{SCHOOL_TYPE_LABELS[school.type]}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {school.contactPerson ?? '—'}
                      {school.phone ? (
                        <p className="text-xs text-muted-foreground">{school.phone}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">{school.childrenCount}</TableCell>
                    <TableCell>
                      <Badge variant={school.isActive ? 'success' : 'secondary'}>
                        {school.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    {canWrite ? (
                      <TableCell className="text-right">
                        <SchoolDialog
                          school={school}
                          trigger={
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${school.name}`}
                            >
                              <Pencil />
                            </Button>
                          }
                        />
                      </TableCell>
                    ) : null}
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
