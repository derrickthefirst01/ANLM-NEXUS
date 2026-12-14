import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Send,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ACADEMIC_TERMS,
  ACADEMIC_TERM_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  REPORT_FORMATS,
  REPORT_SUBMISSION_STATUSES,
  REPORT_SUBMISSION_STATUS_LABELS,
  REPORT_TYPES,
  REPORT_TYPE_LABELS,
  type AcademicTerm,
  type EventType,
  type ReportFormat,
  type ReportPreviewDto,
  type ReportRequest,
  type ReportSubmissionDto,
  type ReportSubmissionStatus,
  type ReportType,
  type ReviewAction,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { ChildPicker, type PickedChild } from '@/features/children/child-picker';
import { fetchEvents } from '@/features/attendance/events-api';
import { fetchSchools } from '@/features/schools/schools-api';
import { fetchWorkers } from '@/features/workforce/workers-api';
import { errorMessage } from '@/lib/api';
import { saveBlob } from '@/lib/download';
import { formatDate, formatDateOnly, formatDateTime } from '@/lib/format';
import {
  createSubmission,
  exportReport,
  fetchReportPreview,
  fetchSubmissions,
  reportsRootKey,
  reviewSubmission,
  submissionListKey,
  submitDraft,
  type SubmissionListParams,
} from './reports-api';

const currentYear = String(new Date().getFullYear());
const PAGE_SIZE = 15;

function statusVariant(status: ReportSubmissionStatus) {
  switch (status) {
    case 'approved':
      return 'success' as const;
    case 'rejected':
      return 'destructive' as const;
    case 'under_review':
    case 'requires_correction':
      return 'warning' as const;
    case 'submitted':
      return 'maroon' as const;
    default:
      return 'secondary' as const;
  }
}

function PreviewTable({ report }: { report: ReportPreviewDto }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[36rem] text-sm">
        <thead className="bg-brand text-left text-xs uppercase tracking-wide text-white">
          <tr>
            {report.columns.map((column) => (
              <th key={column} className="px-3 py-2 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.rows.length === 0 ? (
            <tr>
              <td
                colSpan={report.columns.length}
                className="px-3 py-6 text-center text-muted-foreground"
              >
                No records match this report scope.
              </td>
            </tr>
          ) : (
            report.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className={rowIndex % 2 === 0 ? 'bg-card' : 'bg-muted/40'}
              >
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-2 align-top">
                    {cell === '' ? '—' : cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function SubmissionDialog({
  submission,
  canApprove,
  trigger,
}: {
  submission: ReportSubmissionDto;
  canApprove: boolean;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<ReviewAction>('approve');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAction('approve');
    setNote('');
    setError(null);
  }, [open]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: reportsRootKey });
  };

  const reviewMutation = useMutation({
    mutationFn: () => reviewSubmission(submission.id, { action, note: note.trim() || undefined }),
    onSuccess: () => {
      invalidate();
      toast.success('Review recorded.');
      setOpen(false);
    },
  });
  const submitMutation = useMutation({
    mutationFn: () => submitDraft(submission.id),
    onSuccess: () => {
      invalidate();
      toast.success('Report submitted for review.');
      setOpen(false);
    },
  });

  const canSubmitDraft =
    submission.status === 'draft' || submission.status === 'requires_correction';

  const availableActions: ReviewAction[] =
    submission.status === 'under_review'
      ? ['approve', 'reject', 'request_correction']
      : submission.status === 'submitted'
        ? ['start_review', 'approve', 'reject', 'request_correction']
        : submission.status === 'requires_correction'
          ? ['start_review', 'reject', 'request_correction']
          : [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{submission.title}</DialogTitle>
          <DialogDescription>
            {REPORT_TYPE_LABELS[submission.type]} ·{' '}
            {REPORT_SUBMISSION_STATUS_LABELS[submission.status]}
            {submission.branch ? ` · ${submission.branch.name}` : ''}
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <div className="space-y-4 text-sm">
          <div className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Requested by</p>
              <p>{submission.requestedByName ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Created</p>
              <p>{formatDateTime(submission.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Submitted</p>
              <p>{submission.submittedAt ? formatDateTime(submission.submittedAt) : 'Not submitted'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Reviewed by</p>
              <p>
                {submission.reviewedByName
                  ? `${submission.reviewedByName} · ${submission.reviewedAt ? formatDateTime(submission.reviewedAt) : ''}`
                  : '—'}
              </p>
            </div>
          </div>

          {submission.reviewNote ? (
            <p className="rounded-lg bg-muted/50 p-3 text-xs">
              <span className="font-medium">Review note:</span> {submission.reviewNote}
            </p>
          ) : null}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              History
            </p>
            <ol className="space-y-2 border-l border-border pl-3">
              {submission.history.map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="text-xs">
                  <p className="font-medium">
                    {REPORT_SUBMISSION_STATUS_LABELS[entry.status]}{' '}
                    <span className="font-normal text-muted-foreground">
                      · {entry.actorName} · {formatDateTime(entry.at)}
                    </span>
                  </p>
                  {entry.note ? <p className="text-muted-foreground">{entry.note}</p> : null}
                </li>
              ))}
            </ol>
          </div>

          {canApprove && availableActions.length > 0 ? (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Review decision
              </p>
              <Select
                value={action}
                onChange={(event) => setAction(event.target.value as ReviewAction)}
              >
                {availableActions.map((value) => (
                  <option key={value} value={value}>
                    {value === 'start_review'
                      ? 'Start review'
                      : value === 'approve'
                        ? 'Approve'
                        : value === 'reject'
                          ? 'Reject'
                          : 'Request correction'}
                  </option>
                ))}
              </Select>
              <Textarea
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={
                  action === 'approve' || action === 'start_review'
                    ? 'Optional note'
                    : 'Explain the decision (required)'
                }
              />
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
          {canSubmitDraft ? (
            <Button
              disabled={submitMutation.isPending}
              onClick={() => {
                setError(null);
                submitMutation.mutate(undefined, {
                  onError: (err) => setError(errorMessage(err)),
                });
              }}
            >
              {submitMutation.isPending ? <Spinner className="h-4 w-4" /> : <Send />}
              Submit for review
            </Button>
          ) : null}
          {canApprove && availableActions.length > 0 ? (
            <Button
              disabled={reviewMutation.isPending}
              onClick={() => {
                setError(null);
                reviewMutation.mutate(undefined, {
                  onError: (err) => setError(errorMessage(err)),
                });
              }}
            >
              {reviewMutation.isPending ? <Spinner className="h-4 w-4" /> : <CheckCircle2 />}
              Record decision
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SubmitReportDialog({
  request,
  title,
  disabled,
}: {
  request: ReportRequest | null;
  title: string;
  disabled: boolean;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reportTitle, setReportTitle] = useState(title);
  const [note, setNote] = useState('');
  const [saveAsDraft, setSaveAsDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReportTitle(title);
    setNote('');
    setSaveAsDraft(false);
    setError(null);
  }, [open, title]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!request) throw new Error('Preview the report before submitting it.');
      return createSubmission({
        type: request.type,
        title: reportTitle.trim(),
        params: request,
        note: note.trim() || undefined,
        draft: saveAsDraft,
      });
    },
    onSuccess: (submission) => {
      void queryClient.invalidateQueries({ queryKey: reportsRootKey });
      toast.success(
        submission.status === 'draft'
          ? 'Draft saved. It is not visible to reviewers until submitted.'
          : 'Report submitted for review.',
      );
      setOpen(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <Send />
          Submit report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Submit report</DialogTitle>
          <DialogDescription>
            Internal reports can be exported directly. Submit for review when acknowledgment or
            approval is required.
          </DialogDescription>
        </DialogHeader>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="submission-title">Report title</Label>
            <Input
              id="submission-title"
              value={reportTitle}
              onChange={(event) => setReportTitle(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="submission-note">Note to reviewer</Label>
            <Textarea
              id="submission-note"
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={saveAsDraft}
              onChange={(event) => setSaveAsDraft(event.target.checked)}
            />
            Save as draft (do not submit yet)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending || !request}
            onClick={() => {
              setError(null);
              mutation.mutate(undefined, {
                onError: (err) => setError(errorMessage(err)),
              });
            }}
          >
            {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
            {saveAsDraft ? 'Save draft' : 'Submit report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SubmissionsCard({ canApprove }: { canApprove: boolean }) {
  const [status, setStatus] = useState<ReportSubmissionStatus | ''>('');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status]);

  const params: SubmissionListParams = {
    page,
    pageSize: PAGE_SIZE,
    status: status || undefined,
  };

  const query = useQuery({
    queryKey: submissionListKey(params),
    queryFn: () => fetchSubmissions(params),
  });

  const items = query.data?.items ?? [];
  const totalPages = query.data?.totalPages ?? 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Report submissions
            </CardTitle>
            <CardDescription>
              {canApprove
                ? 'Submitted reports awaiting review in your branch scope.'
                : 'Drafts and reports you submitted for review.'}
            </CardDescription>
          </div>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as ReportSubmissionStatus | '')}
            className="w-48"
            aria-label="Filter submission status"
          >
            <option value="">All statuses</option>
            {REPORT_SUBMISSION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {REPORT_SUBMISSION_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {query.isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : query.isError ? (
          <div className="p-4">
            <Alert variant="destructive" title="Could not load submissions">
              <Button
                variant="link"
                className="h-auto p-0 text-red-900 underline"
                onClick={() => void query.refetch()}
              >
                Try again
              </Button>
            </Alert>
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={FileText}
              title="No submissions"
              description="Reports submitted for acknowledgment or approval appear here."
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Report</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Requested by</TableHead>
                <TableHead className="hidden sm:table-cell">Created</TableHead>
                <TableHead className="w-20 text-right">View</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((submission) => (
                <TableRow key={submission.id}>
                  <TableCell>
                    <p className="font-medium">{submission.title}</p>
                    {submission.branch ? (
                      <p className="text-xs text-muted-foreground">{submission.branch.name}</p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs">
                    {REPORT_TYPE_LABELS[submission.type]}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(submission.status)}>
                      {REPORT_SUBMISSION_STATUS_LABELS[submission.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs">
                    {submission.requestedByName ?? '—'}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                    {formatDate(submission.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <SubmissionDialog
                      submission={submission}
                      canApprove={canApprove}
                      trigger={
                        <Button variant="ghost" size="sm" aria-label="Open submission">
                          <Eye />
                          Open
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      {totalPages > 1 ? (
        <CardContent className="flex items-center justify-between border-t border-border py-3 text-xs text-muted-foreground">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
              <ChevronRight />
            </Button>
          </div>
        </CardContent>
      ) : null}
    </Card>
  );
}

export function ReportCenterPage() {
  const { can } = useAuth();
  const canRead = can('reports:read');
  const canExport = can('reports:export');
  const canApprove = can('reports:approve');
  const [searchParams, setSearchParams] = useSearchParams();

  const initialType = REPORT_TYPES.includes(searchParams.get('type') as ReportType)
    ? (searchParams.get('type') as ReportType)
    : 'attendance_event';

  const [type, setType] = useState<ReportType>(initialType);
  const [eventId, setEventId] = useState(searchParams.get('eventId') ?? '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [eventType, setEventType] = useState<EventType | ''>('');
  const [schoolId, setSchoolId] = useState('');
  const [className, setClassName] = useState('');
  const [academicYear, setAcademicYear] = useState(currentYear);
  const [term, setTerm] = useState<AcademicTerm>('term1');
  const [child, setChild] = useState<PickedChild | null>(null);
  const [workerId, setWorkerId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['events', 'report-options'],
    queryFn: () => fetchEvents({ page: 1, pageSize: 100 }),
    enabled: canRead && can('events:read'),
  });
  const schoolsQuery = useQuery({
    queryKey: ['schools', 'report-options'],
    queryFn: () => fetchSchools({ page: 1, pageSize: 100 }),
    enabled: canRead,
    staleTime: 5 * 60 * 1000,
  });
  const workersQuery = useQuery({
    queryKey: ['workers', 'report-options'],
    queryFn: () => fetchWorkers({ page: 1, pageSize: 100, status: 'active' }),
    enabled: canRead && can('workers:read'),
  });

  const schools = schoolsQuery.data?.items ?? [];
  const events = eventsQuery.data?.items ?? [];
  const workers = workersQuery.data?.items ?? [];

  const request = useMemo<ReportRequest | null>(() => {
    const base: ReportRequest = { type };
    switch (type) {
      case 'attendance_event':
        return eventId ? { ...base, eventId } : null;
      case 'attendance_period':
        return from && to
          ? { ...base, from, to, eventType: eventType || undefined }
          : null;
      case 'academic_term':
      case 'missing_academics':
        return /^(19|20)\d{2}$/.test(academicYear)
          ? {
              ...base,
              academicYear,
              term,
              schoolId: schoolId || undefined,
              className: className.trim() || undefined,
            }
          : null;
      case 'academic_child':
      case 'combined_child':
        return child ? { ...base, childId: child.id } : null;
      case 'children_roster':
        return {
          ...base,
          schoolId: schoolId || undefined,
          className: className.trim() || undefined,
          workerId: workerId || undefined,
        };
      default:
        return null;
    }
  }, [type, eventId, from, to, eventType, schoolId, className, academicYear, term, child, workerId]);

  const previewMutation = useMutation({
    mutationFn: (input: ReportRequest) => fetchReportPreview(input),
  });

  const previewMatches =
    previewMutation.data &&
    request &&
    JSON.stringify(previewMutation.variables) === JSON.stringify(request);

  const preview = previewMatches ? previewMutation.data : null;

  const exportMutation = useMutation({
    mutationFn: (format: ReportFormat) => {
      if (!request) throw new Error('Complete the report scope before exporting.');
      return exportReport(request, format);
    },
    onSuccess: (file, format) => {
      saveBlob(
        file.blob,
        file.fileName ?? `anlm-report-${request?.type ?? 'report'}.${format}`,
      );
      toast.success(`${format.toUpperCase()} export downloaded.`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onTypeChange = (value: ReportType) => {
    setType(value);
    setFormError(null);
    const next = new URLSearchParams(searchParams);
    next.set('type', value);
    if (value !== 'attendance_event') next.delete('eventId');
    setSearchParams(next, { replace: true });
  };

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Report center" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view reports.
        </Alert>
      </div>
    );
  }

  const generatePreview = () => {
    setFormError(null);
    if (!request) {
      setFormError('Complete the required fields for this report type.');
      return;
    }
    previewMutation.mutate(request, {
      onError: (err) => setFormError(errorMessage(err)),
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reports"
        title="Report center"
        description="Build reports from live attendance, academic and child records, preview them, then export PDF, Excel or CSV."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Select report</CardTitle>
          <CardDescription>
            Only records within your authorized branch or assigned scope are included.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {formError ? <Alert variant="destructive">{formError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="report-type">Report type</Label>
              <Select
                id="report-type"
                value={type}
                onChange={(event) => onTypeChange(event.target.value as ReportType)}
              >
                {REPORT_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {REPORT_TYPE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>

            {type === 'attendance_event' ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="report-event">Event</Label>
                <Select
                  id="report-event"
                  value={eventId}
                  onChange={(event) => setEventId(event.target.value)}
                >
                  <option value="">Select an event</option>
                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {formatDateOnly(event.date)} · {event.title}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            {type === 'attendance_period' ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="report-from">From</Label>
                  <Input
                    id="report-from"
                    type="date"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="report-to">To</Label>
                  <Input
                    id="report-to"
                    type="date"
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="report-event-type">Event type</Label>
                  <Select
                    id="report-event-type"
                    value={eventType}
                    onChange={(event) => setEventType(event.target.value as EventType | '')}
                  >
                    <option value="">All event types</option>
                    {EVENT_TYPES.map((value) => (
                      <option key={value} value={value}>
                        {EVENT_TYPE_LABELS[value]}
                      </option>
                    ))}
                  </Select>
                </div>
              </>
            ) : null}

            {type === 'academic_term' || type === 'missing_academics' ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="report-year">Academic year</Label>
                  <Input
                    id="report-year"
                    value={academicYear}
                    onChange={(event) => setAcademicYear(event.target.value)}
                    inputMode="numeric"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="report-term">Term</Label>
                  <Select
                    id="report-term"
                    value={term}
                    onChange={(event) => setTerm(event.target.value as AcademicTerm)}
                  >
                    {ACADEMIC_TERMS.map((value) => (
                      <option key={value} value={value}>
                        {ACADEMIC_TERM_LABELS[value]}
                      </option>
                    ))}
                  </Select>
                </div>
              </>
            ) : null}

            {type === 'academic_term' ||
            type === 'missing_academics' ||
            type === 'children_roster' ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="report-school">School</Label>
                  <Select
                    id="report-school"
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
                  <Label htmlFor="report-class">Class</Label>
                  <Input
                    id="report-class"
                    value={className}
                    onChange={(event) => setClassName(event.target.value)}
                    placeholder="All classes"
                  />
                </div>
              </>
            ) : null}

            {type === 'children_roster' && can('workers:read') ? (
              <div className="space-y-1.5">
                <Label htmlFor="report-worker">Assigned worker</Label>
                <Select
                  id="report-worker"
                  value={workerId}
                  onChange={(event) => setWorkerId(event.target.value)}
                >
                  <option value="">All workers</option>
                  {workers.map((worker) => (
                    <option key={worker.id} value={worker.id}>
                      {worker.fullName} ({worker.employeeCode})
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>

          {type === 'academic_child' || type === 'combined_child' ? (
            <div className="space-y-1.5 sm:max-w-xl">
              <Label>Child</Label>
              <ChildPicker value={child} onChange={setChild} />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={generatePreview} disabled={previewMutation.isPending}>
              {previewMutation.isPending ? <Spinner className="h-4 w-4" /> : <Eye />}
              Preview report
            </Button>
            {canExport ? (
              <>
                <span className="text-xs text-muted-foreground">Export:</span>
                {REPORT_FORMATS.map((format) => (
                  <Button
                    key={format}
                    variant="outline"
                    size="sm"
                    disabled={!preview || exportMutation.isPending}
                    onClick={() => exportMutation.mutate(format)}
                  >
                    {format === 'pdf' ? (
                      <FileText />
                    ) : format === 'xlsx' ? (
                      <FileSpreadsheet />
                    ) : (
                      <Download />
                    )}
                    {format.toUpperCase()}
                  </Button>
                ))}
              </>
            ) : null}
            <SubmitReportDialog
              request={request}
              title={
                preview?.title ??
                `${REPORT_TYPE_LABELS[type]} — ${academicYear} ${ACADEMIC_TERM_LABELS[term]}`
              }
              disabled={!preview}
            />
          </div>
          {!preview && previewMutation.data ? (
            <p className="text-xs text-amber-700">
              Report parameters changed. Generate a new preview before exporting.
            </p>
          ) : null}
          {!canExport ? (
            <p className="text-xs text-muted-foreground">
              Your role can preview reports but not export files.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {previewMutation.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : preview ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{preview.title}</CardTitle>
                <CardDescription>
                  {preview.subtitle ? `${preview.subtitle} · ` : ''}
                  {preview.organizationName}
                  {preview.branchLabel ? ` · ${preview.branchLabel}` : ''}
                </CardDescription>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                {preview.periodLabel ? <p>{preview.periodLabel}</p> : null}
                <p>Generated {formatDateTime(preview.generatedAt)}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {preview.summary.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {preview.summary.map((item) => (
                  <div key={item.label} className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="text-sm font-semibold">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
            <PreviewTable report={preview} />
            <p className="text-xs text-muted-foreground">
              {preview.rows.length} row{preview.rows.length === 1 ? '' : 's'} built from stored
              records. Exports are generated from the same query.
            </p>
          </CardContent>
        </Card>
      ) : previewMutation.isError ? null : (
        <Card>
          <CardContent className="p-4">
            <EmptyState
              icon={FileText}
              title="Nothing previewed yet"
              description="Choose a report type and scope, then select Preview report."
            />
          </CardContent>
        </Card>
      )}

      <SubmissionsCard canApprove={canApprove} />

      <p className="text-xs text-muted-foreground">
        Looking for a child’s attendance or academic history?{' '}
        <Link to="/my-children" className="underline">
          Open a child profile
        </Link>{' '}
        from My children.
      </p>
    </div>
  );
}
