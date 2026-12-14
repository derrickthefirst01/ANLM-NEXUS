import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Link2, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ASSIGNMENT_STATUSES,
  ASSIGNMENT_STATUS_LABELS,
  type AssignmentStatus,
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
import { formatDate } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { BulkAssignDialog, EndAssignmentDialog } from './assignment-dialogs';
import {
  RangeAssignDialog,
  TransferAssignmentDialog,
} from './assignment-range-dialogs';
import {
  assignmentListKey,
  fetchAssignments,
  type AssignmentListParams,
} from './assignments-api';

const PAGE_SIZE = 20;

export function AssignmentsPage() {
  const { can } = useAuth();
  const canRead = can('assignments:read');
  const canManage = can('assignments:manage');
  const canReadChildren = can('children:read');
  const branchesQuery = useBranches(can('branches:read'));

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState<AssignmentStatus | ''>('active');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [debouncedSearch, branchId, status]);

  const params: AssignmentListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    branchId: branchId || undefined,
    status: status || undefined,
  };

  const query = useQuery({
    queryKey: assignmentListKey(params),
    queryFn: () => fetchAssignments(params),
    enabled: canRead,
    placeholderData: keepPreviousData,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Assignments" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view assignments.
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
        title="Child assignments"
        description="Track which workers are responsible for each child. Ending an assignment removes the worker’s access."
        actions={
          canManage ? (
            <>
              <RangeAssignDialog
                trigger={
                  <Button variant="outline">
                    <Link2 />
                    Assign by ID range
                  </Button>
                }
              />
              <BulkAssignDialog
                trigger={
                  <Button>
                    <Plus />
                    Bulk assign
                  </Button>
                }
              />
            </>
          ) : null
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]">
            <div className="space-y-1.5">
              <Label htmlFor="assignment-search">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="assignment-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Worker or child name, employee code, official ID"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assignment-filter-branch">Branch</Label>
              <Select
                id="assignment-filter-branch"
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
              <Label htmlFor="assignment-filter-status">Status</Label>
              <Select
                id="assignment-filter-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as AssignmentStatus | '')}
              >
                <option value="">All statuses</option>
                {ASSIGNMENT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {ASSIGNMENT_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {query.isLoading ? (
            <Skeleton className="h-48" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Link2}
              title="No assignments found"
              description="Assign active children to a worker to grant record-level access and track caseloads."
              action={
                canManage ? (
                  <BulkAssignDialog
                    trigger={
                      <Button size="sm">
                        <Plus />
                        Bulk assign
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
                  <TableHead>Child</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>History</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell>
                      <p className="font-medium">{assignment.worker.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {assignment.worker.employeeCode}
                      </p>
                    </TableCell>
                    <TableCell>
                      {canReadChildren ? (
                        <Link
                          to={`/children/${assignment.child.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {assignment.child.officialId}
                        </Link>
                      ) : (
                        <span className="font-medium">{assignment.child.officialId}</span>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {assignment.child.firstName} {assignment.child.lastName}
                        {assignment.child.isArchived ? ' • Archived' : ''}
                      </p>
                    </TableCell>
                    <TableCell>{assignment.branch.code}</TableCell>
                    <TableCell>
                      {formatDate(assignment.assignedAt)}
                      {assignment.assignedByName ? (
                        <p className="text-xs text-muted-foreground">
                          by {assignment.assignedByName}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={assignment.status === 'active' ? 'success' : 'secondary'}
                      >
                        {ASSIGNMENT_STATUS_LABELS[assignment.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {assignment.status === 'ended' && assignment.endedAt ? (
                        <div className="text-xs text-muted-foreground">
                          <p>Ended {formatDate(assignment.endedAt)}</p>
                          {assignment.endedReason ? <p>{assignment.endedReason}</p> : null}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {assignment.status === 'active' && canManage ? (
                        <div className="flex items-center justify-end gap-1">
                          <TransferAssignmentDialog
                            assignment={assignment}
                            trigger={
                              <Button variant="ghost" size="sm">
                                Transfer
                              </Button>
                            }
                          />
                          <EndAssignmentDialog
                            assignment={assignment}
                            trigger={
                              <Button variant="ghost" size="sm">
                                End
                              </Button>
                            }
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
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
