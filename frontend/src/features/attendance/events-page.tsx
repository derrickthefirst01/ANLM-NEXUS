import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  type EventStatus,
  type EventType,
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
import { EventDialog } from './event-dialog';
import { eventListKey, fetchEvents, type EventListParams } from './events-api';

const PAGE_SIZE = 20;

function statusVariant(status: EventStatus) {
  if (status === 'completed') return 'success' as const;
  if (status === 'cancelled') return 'destructive' as const;
  return 'maroon' as const;
}

export function EventsPage() {
  const { can } = useAuth();
  const canRead = can('events:read');
  const canManage = can('events:manage');
  const canRecord = can('attendance:read');
  const branchesQuery = useBranches(can('branches:read'));

  const [search, setSearch] = useState('');
  const [type, setType] = useState<EventType | ''>('');
  const [status, setStatus] = useState<EventStatus | ''>('');
  const [branchId, setBranchId] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [debouncedSearch, type, status, branchId]);

  const params: EventListParams = {
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    type: type || undefined,
    status: status || undefined,
    branchId: branchId || undefined,
  };

  const query = useQuery({
    queryKey: eventListKey(params),
    queryFn: () => fetchEvents(params),
    enabled: canRead,
    placeholderData: keepPreviousData,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Events" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view events.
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
        eyebrow="Attendance"
        title="Events"
        description="Center Days, COMPASS sessions and other attendance events."
        actions={
          canManage ? (
            <EventDialog
              trigger={
                <Button>
                  <Plus />
                  New event
                </Button>
              }
            />
          ) : null
        }
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="event-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="event-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Title or location"
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="event-filter-type">Type</Label>
            <Select
              id="event-filter-type"
              value={type}
              onChange={(event) => setType(event.target.value as EventType | '')}
            >
              <option value="">All types</option>
              {EVENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {EVENT_TYPE_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="event-filter-status">Status</Label>
            <Select
              id="event-filter-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as EventStatus | '')}
            >
              <option value="">All statuses</option>
              {EVENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {EVENT_STATUS_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="event-filter-branch">Branch</Label>
            <Select
              id="event-filter-branch"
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
        </CardContent>
      </Card>

      {query.isError ? (
        <Alert variant="destructive" title="Could not load events">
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
                icon={CalendarDays}
                title="No events found"
                description="Create a Center Day, COMPASS session or other event to start recording attendance."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead className="hidden sm:table-cell">Branch</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="hidden md:table-cell">Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Attendance</TableHead>
                  <TableHead className="w-32 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      <p className="font-medium">{event.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {EVENT_TYPE_LABELS[event.type]}
                        {event.location ? ` · ${event.location}` : ''}
                      </p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{event.branch.name}</TableCell>
                    <TableCell>{formatDateOnly(event.date)}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {event.startTime ?? '—'}
                      {event.endTime ? `–${event.endTime}` : ''}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(event.status)}>
                        {EVENT_STATUS_LABELS[event.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      <span className="font-medium">{event.attendance.present}</span> present
                      {event.attendance.absent > 0 ? (
                        <span className="text-muted-foreground"> · {event.attendance.absent} absent</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canRecord ? (
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              to={`/attendance?eventId=${event.id}`}
                              aria-label={`Take attendance for ${event.title}`}
                            >
                              <ClipboardCheck />
                              Attendance
                            </Link>
                          </Button>
                        ) : null}
                        {canManage ? (
                          <EventDialog
                            event={event}
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${event.title}`}
                              >
                                <Pencil className="h-4 w-4" />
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
        </CardContent>
      </Card>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {total} event{total === 1 ? '' : 's'} · page {page} of {totalPages}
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
