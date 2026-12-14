import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  FileBarChart,
  Pencil,
  RefreshCw,
  Search,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ATTENDANCE_STATUS_LABELS,
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  type AttendanceRecordDto,
  type AttendanceStatus,
  type ChildLookupDto,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/features/auth/auth-context';
import { ApiError, errorMessage } from '@/lib/api';
import { formatDateOnly, formatDateTime } from '@/lib/format';
import {
  childAttendanceKey,
  correctAttendance,
  eventAttendanceKey,
  fetchEventAttendance,
  lookupChild,
  recordAttendance,
  syncAttendance,
} from './attendance-api';
import { eventListKey, fetchEvents } from './events-api';
import {
  enqueueAttendance,
  hasQueuedEntry,
  listQueuedAttendance,
  removeQueuedAttendance,
  type QueuedAttendanceRecord,
} from './offline-queue';

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  return online;
}

function nowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function recordInput(
  record: QueuedAttendanceRecord,
): {
  eventId: string;
  childId?: string;
  officialId?: string;
  status: AttendanceStatus;
  checkInAt: string;
  clientUuid: string;
  notes?: string;
} {
  return {
    eventId: record.eventId,
    childId: record.childId,
    officialId: record.officialId,
    status: record.status,
    checkInAt: record.checkInAt,
    clientUuid: record.clientUuid,
    notes: record.notes,
  };
}

function CorrectionDialog({
  record,
  trigger,
}: {
  record: AttendanceRecordDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AttendanceStatus>(record.status);
  const [notes, setNotes] = useState(record.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(record.status);
    setNotes(record.notes ?? '');
    setError(null);
  }, [open, record]);

  const mutation = useMutation({
    mutationFn: () =>
      correctAttendance(record.id, { status, notes: notes.trim() || undefined }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: eventAttendanceKey(record.event.id),
      });
      void queryClient.invalidateQueries({
        queryKey: childAttendanceKey(record.child.id),
      });
      toast.success('Attendance corrected.');
      setOpen(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Correct attendance</DialogTitle>
          <DialogDescription>
            {record.child.firstName} {record.child.lastName} · {record.event.title}. Corrections
            are audited.
          </DialogDescription>
        </DialogHeader>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="correction-status">Status</Label>
            <Select
              id="correction-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as AttendanceStatus)}
            >
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="correction-notes">Reason / notes</Label>
            <Textarea
              id="correction-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending || status === record.status}
            onClick={() => {
              setError(null);
              mutation.mutate(undefined, {
                onError: (err) => setError(errorMessage(err)),
              });
            }}
          >
            {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
            Save correction
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AttendancePage() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const [searchParams, setSearchParams] = useSearchParams();
  const canRead = can('attendance:read');
  const canRecord = can('attendance:record');
  const canCorrect = can('attendance:correct');
  const canReadEvents = can('events:read');
  const canManageEvents = can('events:manage');
  const canReadReports = can('reports:read');

  const eventId = searchParams.get('eventId') ?? '';
  const [officialId, setOfficialId] = useState('');
  const [lookup, setLookup] = useState<ChildLookupDto | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [status, setStatus] = useState<AttendanceStatus>('present');
  const [checkInTime, setCheckInTime] = useState(nowTime);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: eventListKey({ page: 1, pageSize: 100 }),
    queryFn: () => fetchEvents({ page: 1, pageSize: 100 }),
    enabled: canRead && canReadEvents,
  });
  const events = eventsQuery.data?.items ?? [];
  const selectedEvent = events.find((event) => event.id === eventId);

  const attendanceQuery = useQuery({
    queryKey: eventAttendanceKey(eventId),
    queryFn: () => fetchEventAttendance(eventId),
    enabled: canRead && Boolean(eventId),
  });

  const queueQuery = useQuery({
    queryKey: ['attendance', 'queue'],
    queryFn: listQueuedAttendance,
    refetchInterval: 15000,
  });
  const queued = queueQuery.data ?? [];

  const changeEvent = (value: string) => {
    setSearchParams(value ? { eventId: value } : {});
    setLookup(null);
    setOfficialId('');
    setLookupError(null);
    setError(null);
  };

  const runLookup = async () => {
    const term = officialId.trim().toUpperCase();
    setLookupError(null);
    setError(null);
    if (!term) {
      setLookupError('Enter the child’s official ID.');
      return;
    }
    if (!online) {
      setLookupError('You are offline. Marks saved now will be verified when you sync.');
      return;
    }
    try {
      const child = await lookupChild(term);
      setLookup(child);
      setOfficialId(child.officialId);
    } catch (err) {
      setLookup(null);
      setLookupError(
        err instanceof ApiError && err.status === 404
          ? 'No child with that official ID is registered in your branch scope.'
          : errorMessage(err),
      );
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedEvent) throw new Error('Select an event first.');
      const date = selectedEvent.date.slice(0, 10);
      const checkInAt = new Date(`${date}T${checkInTime || nowTime()}:00`).toISOString();
      const cid = lookup?.id;

      if (!online) {
        const duplicate = await hasQueuedEntry(selectedEvent.id, officialId, cid);
        if (duplicate) {
          throw new Error('This child is already queued for this event. Sync before adding again.');
        }
        await enqueueAttendance({
          clientUuid: crypto.randomUUID(),
          eventId: selectedEvent.id,
          eventTitle: selectedEvent.title,
          officialId: lookup?.officialId ?? officialId.trim().toUpperCase(),
          childId: cid,
          status,
          checkInAt,
          notes: notes.trim() || undefined,
          queuedAt: new Date().toISOString(),
        });
        return { offline: true as const };
      }

      if (!lookup) throw new Error('Look up and verify the child before saving.');

      try {
        const record = await recordAttendance({
          eventId: selectedEvent.id,
          childId: lookup.id,
          officialId: lookup.officialId,
          status,
          checkInAt,
          clientUuid: crypto.randomUUID(),
          notes: notes.trim() || undefined,
        });
        return { offline: false as const, record };
      } catch (err) {
        if (err instanceof ApiError) throw err;
        const duplicate = await hasQueuedEntry(selectedEvent.id, officialId, cid);
        if (duplicate) {
          throw new Error('This child is already queued for this event. Sync before adding again.');
        }
        await enqueueAttendance({
          clientUuid: crypto.randomUUID(),
          eventId: selectedEvent.id,
          eventTitle: selectedEvent.title,
          officialId: lookup.officialId,
          childId: lookup.id,
          status,
          checkInAt,
          notes: notes.trim() || undefined,
          queuedAt: new Date().toISOString(),
        });
        return { offline: true as const };
      }
    },
    onSuccess: (result) => {
      if (result.offline) {
        toast.warning('Connection unavailable — attendance saved offline and queued for sync.');
        void queryClient.invalidateQueries({ queryKey: ['attendance', 'queue'] });
      } else {
        toast.success(
          `${result.record.child.firstName} ${result.record.child.lastName} marked ${ATTENDANCE_STATUS_LABELS[result.record.status].toLowerCase()}.`,
        );
        void queryClient.invalidateQueries({ queryKey: eventAttendanceKey(eventId) });
        void queryClient.invalidateQueries({
          queryKey: childAttendanceKey(result.record.child.id),
        });
      }
      setLookup(null);
      setOfficialId('');
      setNotes('');
      setStatus('present');
      setCheckInTime(nowTime());
      setError(null);
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => syncAttendance(queued.map(recordInput)),
    onSuccess: async (result) => {
      const failedIds = new Set(result.failed.map((failure) => failure.clientUuid));
      const savedIds = queued
        .map((row) => row.clientUuid)
        .filter((uuid) => !failedIds.has(uuid));
      await removeQueuedAttendance(savedIds);
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'queue'] });
      if (eventId) void queryClient.invalidateQueries({ queryKey: eventAttendanceKey(eventId) });
      if (result.failed.length === 0) {
        toast.success(
          `Synced ${result.saved} attendance mark${result.saved === 1 ? '' : 's'}${
            result.duplicates > 0 ? ` (${result.duplicates} already saved)` : ''
          }.`,
        );
      } else {
        toast.error(
          `${result.saved} synced, ${result.failed.length} could not be saved. Those records remain queued.`,
        );
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? errorMessage(err)
          : 'Sync failed — records remain queued. Check your connection.',
      );
    },
  });

  const onSubmit = async () => {
    setError(null);
    try {
      await saveMutation.mutateAsync();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const counts = attendanceQuery.data?.counts ?? selectedEvent?.attendance;
  const records = attendanceQuery.data?.records ?? [];
  const marked = counts ? counts.present + counts.absent : 0;
  const presentPercent = counts && marked > 0 ? Math.round((counts.present / marked) * 1000) / 10 : null;
  const eventRecords = useMemo(
    () => new Set(records.map((record) => record.child.id)),
    [records],
  );

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Attendance" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view attendance.
        </Alert>
      </div>
    );
  }

  const offlineBlocked = !online && !officialId.trim();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Record attendance"
        description="Select an event, enter the official child ID, verify the registered name and save."
        actions={
          selectedEvent && canReadReports ? (
            <Button asChild variant="outline">
              <Link
                to={`/reports?type=attendance_event&eventId=${selectedEvent.id}`}
              >
                <FileBarChart />
                Event report
              </Link>
            </Button>
          ) : null
        }
      />

      {!online ? (
        <Alert variant="warning" title="You are offline">
          Attendance can still be captured. Marks are stored on this device and synced when the
          connection returns. Do not clear browser storage before syncing.
        </Alert>
      ) : null}

      <Card>
        <CardContent className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <div className="space-y-1.5">
            <Label htmlFor="attendance-event">Event</Label>
            <Select
              id="attendance-event"
              value={eventId}
              onChange={(event) => changeEvent(event.target.value)}
              disabled={!canReadEvents}
            >
              <option value="">
                {canReadEvents ? 'Select an event' : 'Event access required'}
              </option>
              {events.map((event) => (
                <option key={event.id} value={event.id} disabled={event.status === 'cancelled'}>
                  {formatDateOnly(event.date)} · {event.title} ({EVENT_TYPE_LABELS[event.type]})
                  {event.status === 'cancelled' ? ' — cancelled' : ''}
                </option>
              ))}
            </Select>
            {canReadEvents && eventsQuery.isSuccess && events.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No events available.{' '}
                {canManageEvents ? <Link to="/events" className="underline">Create an event</Link> : null}
              </p>
            ) : null}
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Present
            </p>
            <p className="mt-1 text-2xl font-semibold text-emerald-700">{counts?.present ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Absent
            </p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">{counts?.absent ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Present rate
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {presentPercent === null ? '—' : `${presentPercent}%`}
            </p>
          </div>
        </CardContent>
      </Card>

      {selectedEvent ? (
        <div className="text-xs text-muted-foreground">
          {EVENT_TYPE_LABELS[selectedEvent.type]} · {selectedEvent.branch.name} ·{' '}
          {EVENT_STATUS_LABELS[selectedEvent.status]}
          {selectedEvent.location ? ` · ${selectedEvent.location}` : ''}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Mark attendance</CardTitle>
            <CardDescription>
              Enter the ID printed on the child’s card. The registered name is shown before saving.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!selectedEvent ? (
              <p className="text-sm text-muted-foreground">Select an event to begin.</p>
            ) : (
              <>
                {error ? <Alert variant="destructive">{error}</Alert> : null}

                <div className="space-y-1.5">
                  <Label htmlFor="attendance-official-id">Official child ID</Label>
                  <div className="flex gap-2">
                    <Input
                      id="attendance-official-id"
                      value={officialId}
                      onChange={(event) => {
                        setOfficialId(event.target.value.toUpperCase());
                        setLookup(null);
                        setLookupError(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          void runLookup();
                        }
                      }}
                      placeholder="e.g. ANLM-2026-0001"
                      autoComplete="off"
                      className="font-mono"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void runLookup()}
                      disabled={!online || saveMutation.isPending}
                    >
                      <Search />
                      Verify
                    </Button>
                  </div>
                  {lookupError ? <p className="text-xs text-amber-700">{lookupError}</p> : null}
                </div>

                {lookup ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      <p className="font-semibold">
                        {lookup.firstName} {lookup.lastName}
                        {lookup.otherNames ? ` ${lookup.otherNames}` : ''}
                      </p>
                      <Badge variant="outline">{lookup.officialId}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {lookup.branch.name}
                      {lookup.school ? ` · ${lookup.school.name}` : ''}
                      {lookup.className ? ` · ${lookup.className}` : ''}
                    </p>
                    {lookup.isArchived ? (
                      <p className="mt-2 text-xs text-red-700">
                        This record is archived and cannot be marked.
                      </p>
                    ) : null}
                    {eventRecords.has(lookup.id) ? (
                      <p className="mt-2 text-xs text-amber-700">
                        Already marked for this event. Use a correction if the status is wrong.
                      </p>
                    ) : null}
                  </div>
                ) : !online && officialId.trim() ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Offline capture: {officialId.trim()} will be verified by the server during sync.
                    If the ID cannot be matched, the mark stays in the queue and is reported as a
                    failure.
                  </div>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="attendance-status">Status</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['present', 'absent'] as AttendanceStatus[]).map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setStatus(value)}
                          className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                            status === value
                              ? value === 'present'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-border text-muted-foreground hover:bg-muted/50'
                          }`}
                        >
                          {value === 'present' ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <XCircle className="h-4 w-4" />
                          )}
                          {ATTENDANCE_STATUS_LABELS[value]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="attendance-checkin">Check-in time</Label>
                    <Input
                      id="attendance-checkin"
                      type="time"
                      value={checkInTime}
                      onChange={(event) => setCheckInTime(event.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="attendance-notes">Notes (optional)</Label>
                  <Textarea
                    id="attendance-notes"
                    rows={2}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                </div>

                <Button
                  className="w-full"
                  onClick={() => void onSubmit()}
                  disabled={
                    saveMutation.isPending ||
                    offlineBlocked ||
                    (online && !lookup) ||
                    (lookup ? lookup.isArchived : false)
                  }
                >
                  {saveMutation.isPending ? <Spinner className="h-4 w-4" /> : null}
                  {online ? 'Confirm and save attendance' : 'Save offline'}
                </Button>
                {online && !lookup ? (
                  <p className="text-center text-xs text-muted-foreground">
                    Verify the child ID before saving.
                  </p>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  {online ? (
                    <CloudUpload className="h-4 w-4 text-maroon" aria-hidden="true" />
                  ) : (
                    <CloudOff className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  )}
                  Offline queue ({queued.length})
                </CardTitle>
                <CardDescription>
                  Captured locally on this device until synced. Never deleted without confirmation.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={!online || queued.length === 0 || syncMutation.isPending}
                onClick={() => syncMutation.mutate()}
              >
                {syncMutation.isPending ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw />}
                Sync now
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {queued.length === 0 ? (
              <p className="text-sm text-muted-foreground">No unsynced attendance on this device.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {queued.map((row) => (
                  <li key={row.clientUuid} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{row.officialId ?? row.childId}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.eventTitle ?? row.eventId} · {formatDateTime(row.checkInAt)}
                      </p>
                    </div>
                    <Badge variant={row.status === 'present' ? 'success' : 'warning'}>
                      {ATTENDANCE_STATUS_LABELS[row.status]}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
            {syncMutation.data?.failed.length ? (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-800">
                <p className="flex items-center gap-1 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" /> Some records could not be saved:
                </p>
                <ul className="mt-1 space-y-0.5">
                  {syncMutation.data.failed.map((failure) => (
                    <li key={failure.clientUuid}>
                      {failure.clientUuid.slice(0, 8)}… — {failure.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UsersRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            Event attendance
          </CardTitle>
          <CardDescription>
            {selectedEvent
              ? `${records.length} record${records.length === 1 ? '' : 's'} · ${marked} marked`
              : 'Select an event to view attendance records.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          {!selectedEvent ? null : attendanceQuery.isLoading ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : attendanceQuery.isError ? (
            <div className="p-4">
              <Alert variant="destructive" title="Could not load attendance records">
                <Button
                  variant="link"
                  className="h-auto p-0 text-red-900 underline"
                  onClick={() => void attendanceQuery.refetch()}
                >
                  Try again
                </Button>
              </Alert>
            </div>
          ) : records.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={UsersRound}
                title="No attendance yet"
                description="Marks recorded for this event appear here and on child profiles."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Child</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead className="hidden sm:table-cell">Method</TableHead>
                  <TableHead className="hidden md:table-cell">Recorded by</TableHead>
                  {canCorrect ? <TableHead className="w-16 text-right">Fix</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell>
                      <Link
                        to={`/children/${record.child.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {record.child.firstName} {record.child.lastName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{record.child.officialId}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={record.status === 'present' ? 'success' : 'warning'}>
                        {ATTENDANCE_STATUS_LABELS[record.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDateTime(record.checkInAt)}</TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                      {record.method === 'id_lookup'
                        ? 'ID lookup'
                        : record.method === 'offline_sync'
                          ? 'Offline sync'
                          : 'Manual'}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {record.recordedByName ?? '—'}
                    </TableCell>
                    {canCorrect ? (
                      <TableCell className="text-right">
                        <CorrectionDialog
                          record={record}
                          trigger={
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Correct attendance for ${record.child.firstName}`}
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
    </div>
  );
}
