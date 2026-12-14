import { useQuery } from '@tanstack/react-query';
import { CalendarCheck2, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AttendanceStatus } from '@anlm/shared';
import { ATTENDANCE_STATUS_LABELS, EVENT_TYPE_LABELS } from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateOnly, formatDateTime } from '@/lib/format';
import { childAttendanceKey, fetchChildAttendance } from './attendance-api';

function statusVariant(status: AttendanceStatus) {
  return status === 'present' ? ('success' as const) : ('warning' as const);
}

export function ChildAttendancePanel({ childId }: { childId: string }) {
  const query = useQuery({
    queryKey: childAttendanceKey(childId),
    queryFn: () => fetchChildAttendance(childId),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert variant="destructive" title="Could not load attendance history">
        <Button
          variant="link"
          className="h-auto p-0 text-red-900 underline"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </Alert>
    );
  }

  const data = query.data;
  if (!data) return null;
  const { summary, records } = data;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Attendance rate
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {summary.percent === null ? '—' : `${summary.percent}%`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Present
            </p>
            <p className="mt-1 text-2xl font-semibold text-emerald-700">{summary.present}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Absent
            </p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">{summary.absent}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Events marked
            </p>
            <p className="mt-1 text-2xl font-semibold">{summary.total}</p>
          </CardContent>
        </Card>
      </div>

      {records.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title="No attendance recorded"
          description="Marks captured by attendance officers at events will appear here."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead className="hidden sm:table-cell">Recorded by</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell>
                      <p className="font-medium">{record.event.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {EVENT_TYPE_LABELS[record.event.type]}
                      </p>
                    </TableCell>
                    <TableCell>{formatDateOnly(record.event.date)}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(record.status)}>
                        {ATTENDANCE_STATUS_LABELS[record.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(record.checkInAt)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                      {record.recordedByName ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
        Event records are also available in the{' '}
        <Link to={`/reports?type=attendance_period`} className="underline">
          Report Center
        </Link>
        .
      </p>
    </div>
  );
}
