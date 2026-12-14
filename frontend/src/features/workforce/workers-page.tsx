import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, KeyRound, Plus, Search, UserRoundCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  EMPLOYMENT_TYPE_LABELS,
  WORKER_STATUSES,
  WORKER_STATUS_LABELS,
  type WorkerStatus,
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
import { formatDateOnly } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { WorkerAccountDialog, WorkerDialog } from './worker-dialogs';
import { fetchWorkers, workerListKey, type WorkerListParams } from './workers-api';

const PAGE_SIZE = 20;

export function WorkersPage() {
  const { can } = useAuth();
  const canRead = can('workers:read');
  const canManage = can('workers:manage');
  const canManageAccounts = can('users:manage');
  const branchesQuery = useBranches(can('branches:read'));

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState<WorkerStatus | ''>('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [debouncedSearch, branchId, status]);

  const params: WorkerListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    branchId: branchId || undefined,
    status: status || undefined,
  };

  const query = useQuery({
    queryKey: workerListKey(params),
    queryFn: () => fetchWorkers(params),
    enabled: canRead,
    placeholderData: keepPreviousData,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Workers" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view worker records.
        </Alert>
      </div>
    );
  }

  const branches = branchesQuery.data ?? [];
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workforce"
        title="Workers"
        description="Register staff and volunteers, then link login accounts and child assignments."
        actions={
          canManage ? (
            <WorkerDialog
              trigger={
                <Button>
                  <Plus />
                  Register worker
                </Button>
              }
            />
          ) : null
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]">
            <div className="space-y-1.5">
              <Label htmlFor="worker-search">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="worker-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, employee code, email or job title"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-filter-branch">Branch</Label>
              <Select
                id="worker-filter-branch"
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
              <Label htmlFor="worker-filter-status">Status</Label>
              <Select
                id="worker-filter-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as WorkerStatus | '')}
              >
                <option value="">All statuses</option>
                {WORKER_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {WORKER_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {query.isLoading ? (
            <Skeleton className="h-48" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={UserRoundCog}
              title="No workers found"
              description="Register a worker to assign children and create a staff login."
              action={
                canManage ? (
                  <WorkerDialog
                    trigger={
                      <Button size="sm">
                        <Plus />
                        Register worker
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
                  <TableHead>Worker</TableHead>
                  <TableHead>Job title</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Assignments</TableHead>
                  <TableHead>Login</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((worker) => (
                  <TableRow key={worker.id}>
                    <TableCell>
                      <p className="font-medium">{worker.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {worker.employeeCode}
                        {worker.startDate ? ` • since ${formatDateOnly(worker.startDate)}` : ''}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p>{worker.jobTitle}</p>
                      <p className="text-xs text-muted-foreground">
                        {EMPLOYMENT_TYPE_LABELS[worker.employmentType]}
                      </p>
                    </TableCell>
                    <TableCell>{worker.branch.code}</TableCell>
                    <TableCell>
                      <p>{worker.phone ?? '—'}</p>
                      <p className="text-xs text-muted-foreground">{worker.email ?? ''}</p>
                    </TableCell>
                    <TableCell>{worker.activeAssignments}</TableCell>
                    <TableCell>
                      {worker.account ? (
                        <div className="space-y-1">
                          <p className="text-xs">{worker.account.email}</p>
                          <Badge variant={worker.account.isActive ? 'success' : 'secondary'}>
                            {worker.account.isActive ? 'Login active' : 'Login disabled'}
                          </Badge>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">No account</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={worker.status === 'active' ? 'success' : 'secondary'}>
                        {WORKER_STATUS_LABELS[worker.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {canManage ? (
                          <WorkerDialog
                            worker={worker}
                            trigger={
                              <Button variant="ghost" size="sm">
                                Edit
                              </Button>
                            }
                          />
                        ) : null}
                        {canManage && canManageAccounts && !worker.account && worker.status === 'active' ? (
                          <WorkerAccountDialog
                            worker={worker}
                            trigger={
                              <Button variant="outline" size="sm">
                                <KeyRound />
                                Login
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
                : `Page ${query.data?.page ?? page} of ${Math.max(totalPages, 1)} • ${total} record${total === 1 ? '' : 's'}`}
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
