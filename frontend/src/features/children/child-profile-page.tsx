import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  ShieldAlert,
  StickyNote,
  Trash2,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CHILD_STATUS_LABELS,
  type ChildDto,
  type ChildGuardianDto,
  type ChildHistoryDto,
  type ChildHistoryType,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-context';
import { ChildAcademicsPanel } from '@/features/academics/child-academics-panel';
import { ChildAttendancePanel } from '@/features/attendance/child-attendance-panel';
import { ChildDocumentsPanel } from '@/features/documents/child-documents-panel';
import { ageFromDateOfBirth, formatDateOnly, formatDateTime } from '@/lib/format';
import {
  ArchiveChildDialog,
  ChangeChildStatusDialog,
  DeleteChildDialog,
  EditChildDialog,
  GuardianDialog,
  RemoveGuardianDialog,
  RestoreChildDialog,
  TransferChildDialog,
} from './child-dialogs';
import { ChildStatusBadge, relationshipLabel, sexLabel } from './child-ui';
import { childHistoryKey, childKey, fetchChild, fetchChildHistory } from './children-api';

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{value || '—'}</dd>
    </div>
  );
}

function PrimaryGuardianCard({ child }: { child: ChildDto }) {
  const primary = child.guardians.find((guardian) => guardian.isPrimary) ?? child.guardians[0];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Primary guardian</CardTitle>
        <CardDescription>Main contact for care and follow-up</CardDescription>
      </CardHeader>
      <CardContent>
        {primary ? (
          <div className="space-y-2 text-sm">
            <p className="font-medium">{primary.name}</p>
            <p className="text-xs text-muted-foreground">
              {relationshipLabel(primary.relationship)}
            </p>
            <a href={`tel:${primary.phone}`} className="flex items-center gap-2 text-primary">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {primary.phone}
            </a>
            {primary.email ? (
              <a href={`mailto:${primary.email}`} className="flex items-center gap-2 text-primary">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {primary.email}
              </a>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-amber-700">
            No guardian is recorded for this child. Add a guardian when contact details are
            available.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function GuardianCard({
  child,
  guardian,
  canEdit,
}: {
  child: ChildDto;
  guardian: ChildGuardianDto;
  canEdit: boolean;
}) {
  return (
    <Card>
      <CardContent className="space-y-2 p-4 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{guardian.name}</p>
              {guardian.isPrimary ? <Badge variant="maroon">Primary</Badge> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {relationshipLabel(guardian.relationship)}
            </p>
          </div>
          {canEdit ? (
            <div className="flex gap-1">
              <GuardianDialog
                child={child}
                guardian={guardian}
                trigger={
                  <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Edit guardian">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                }
              />
              {child.guardians.length > 1 ? (
                <RemoveGuardianDialog
                  childId={child.id}
                  guardian={guardian}
                  trigger={
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive"
                      aria-label="Remove guardian"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  }
                />
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="space-y-1 text-muted-foreground">
          <p className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            <a href={`tel:${guardian.phone}`} className="text-foreground">
              {guardian.phone}
            </a>
            {guardian.altPhone ? <span className="text-xs">alt. {guardian.altPhone}</span> : null}
          </p>
          {guardian.email ? (
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <a href={`mailto:${guardian.email}`} className="text-foreground">
                {guardian.email}
              </a>
            </p>
          ) : null}
          {guardian.occupation ? <p>Occupation: {guardian.occupation}</p> : null}
          {guardian.address ? (
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5" aria-hidden="true" />
              {guardian.address}
            </p>
          ) : null}
          {guardian.notes ? <p className="text-xs">Notes: {guardian.notes}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

const HISTORY_ICONS: Record<ChildHistoryType, typeof UserPlus> = {
  created: UserPlus,
  updated: Pencil,
  status_changed: RotateCcw,
  branch_transferred: ArrowRightLeft,
  guardian_added: UsersRound,
  guardian_updated: UsersRound,
  guardian_removed: UsersRound,
  archived: Archive,
  restored: CheckCircle2,
};

function HistoryEntry({ entry }: { entry: ChildHistoryDto }) {
  const Icon = HISTORY_ICONS[entry.type];
  return (
    <li className="relative pl-9">
      <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-muted">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      </span>
      <div className="rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium">{entry.title}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(entry.occurredAt)}</p>
        </div>
        {entry.description ? (
          <p className="mt-1 text-xs text-muted-foreground">{entry.description}</p>
        ) : null}
        {entry.changes.length > 0 ? (
          <ul className="mt-2 space-y-1 text-xs">
            {entry.changes.map((change) => (
              <li key={`${entry.id}-${change.field}`}>
                <span className="font-medium">{change.label}:</span>{' '}
                {change.from || change.to ? (
                  <>
                    <span className="text-muted-foreground">{change.from || '—'}</span>
                    {' → '}
                    <span>{change.to || '—'}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">updated</span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {entry.reason ? (
          <p className="mt-2 text-xs text-muted-foreground">
            <span className="font-medium">Reason:</span> {entry.reason}
          </p>
        ) : null}
        {entry.actorName ? (
          <p className="mt-2 text-[11px] text-muted-foreground">Recorded by {entry.actorName}</p>
        ) : null}
      </div>
    </li>
  );
}

function HistoryTab({ childId }: { childId: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...childHistoryKey(childId), page],
    queryFn: () => fetchChildHistory(childId, page),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert variant="destructive" title="Could not load child history">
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

  const items = query.data?.items ?? [];
  const totalPages = query.data?.totalPages ?? 0;

  if (items.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="No history entries"
        description="Changes to this child record will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-3 border-l border-border/70 pl-1">
        {items.map((entry) => (
          <HistoryEntry key={entry.id} entry={entry} />
        ))}
      </ol>
      {page < totalPages ? (
        <Button variant="outline" size="sm" onClick={() => setPage((current) => current + 1)}>
          Load older entries
        </Button>
      ) : null}
    </div>
  );
}

export function ChildProfilePage() {
  const { id } = useParams();
  const { can } = useAuth();
  const [tab, setTab] = useState('overview');

  const canRead = can('children:read');
  const canWrite = can('children:write');
  const canArchive = can('children:archive');
  const canDelete = can('children:delete');
  const canManageGuardians = can('guardians:write');

  const query = useQuery({
    queryKey: childKey(id ?? ''),
    queryFn: () => fetchChild(id ?? ''),
    enabled: Boolean(id) && canRead,
  });

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Child profile" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view child records.
        </Alert>
      </div>
    );
  }

  if (!id || query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading child profile">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Child profile" />
        <Card>
          <CardContent className="space-y-3 p-6 text-center">
            <p className="text-sm font-semibold">This child record could not be loaded.</p>
            <p className="text-sm text-muted-foreground">
              It may not exist, may be archived outside your filters, or may be outside your
              authorized branch scope.
            </p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" onClick={() => void query.refetch()}>
                Try again
              </Button>
              <Button asChild>
                <Link to="/children">Back to children</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const child = query.data;
  const age = ageFromDateOfBirth(child.dateOfBirth);
  const editable = canWrite && !child.isArchived;
  const guardianEditable = canManageGuardians && !child.isArchived;
  const primaryGuardian =
    child.guardians.find((guardian) => guardian.isPrimary) ?? child.guardians[0];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={child.officialId}
        title={`${child.firstName} ${child.lastName}`}
        description={`${child.branch.name} branch · Registered ${formatDateOnly(child.registrationDate)}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/children">
                <ArrowLeft />
                Children
              </Link>
            </Button>
            {editable ? (
              <EditChildDialog
                child={child}
                trigger={
                  <Button variant="outline" size="sm">
                    <Pencil />
                    Edit
                  </Button>
                }
              />
            ) : null}
            {editable ? (
              <TransferChildDialog
                child={child}
                trigger={
                  <Button variant="outline" size="sm">
                    <ArrowRightLeft />
                    Transfer
                  </Button>
                }
              />
            ) : null}
            {editable ? (
              <ChangeChildStatusDialog
                child={child}
                trigger={
                  <Button variant="outline" size="sm">
                    <RotateCcw />
                    Status
                  </Button>
                }
              />
            ) : null}
            {canArchive && !child.isArchived ? (
              <ArchiveChildDialog
                child={child}
                trigger={
                  <Button variant="outline" size="sm" className="text-destructive">
                    <Archive />
                    Archive
                  </Button>
                }
              />
            ) : null}
            {canArchive && child.isArchived ? (
              <RestoreChildDialog
                child={child}
                trigger={
                  <Button variant="outline" size="sm">
                    <RotateCcw />
                    Restore
                  </Button>
                }
              />
            ) : null}
            {canDelete ? (
              <DeleteChildDialog
                child={child}
                trigger={
                  <Button variant="outline" size="sm" className="text-destructive">
                    <Trash2 />
                    Delete
                  </Button>
                }
              />
            ) : null}
          </>
        }
      />

      {child.isArchived ? (
        <Alert variant="warning" title="Archived record">
          This record is hidden from the default child list and cannot be edited until it is
          restored.
        </Alert>
      ) : null}

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Status
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <ChildStatusBadge status={child.status} />
              {child.isArchived ? <Badge variant="secondary">Archived</Badge> : null}
            </div>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Branch
            </p>
            <p className="mt-1 text-sm">{child.branch.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Date of birth
            </p>
            <p className="mt-1 text-sm">
              {formatDateOnly(child.dateOfBirth)}
              {age !== null ? ` · ${age} yrs` : ''}
              {child.estimatedBirthDate ? ' (estimated)' : ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Guardians
            </p>
            <p className="mt-1 text-sm">
              {child.guardians.length} recorded{primaryGuardian ? ` · ${primaryGuardian.name}` : ''}
            </p>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="guardians">Guardians ({child.guardians.length})</TabsTrigger>
          {can('academics:read') ? (
            <TabsTrigger value="academics">Academics</TabsTrigger>
          ) : null}
          {can('attendance:read') ? (
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
          ) : null}
          {can('documents:read') ? (
            <TabsTrigger value="documents">Documents</TabsTrigger>
          ) : null}
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Child details</CardTitle>
                <CardDescription>
                  {CHILD_STATUS_LABELS[child.status]} · {child.officialId}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Detail label="Official child ID" value={child.officialId} />
                  <Detail label="Sex" value={sexLabel(child.sex)} />
                  <Detail
                    label="Date of birth"
                    value={`${formatDateOnly(child.dateOfBirth)}${
                      child.estimatedBirthDate ? ' (estimated)' : ''
                    }`}
                  />
                  <Detail label="Registration date" value={formatDateOnly(child.registrationDate)} />
                  <Detail label="Branch" value={child.branch.name} />
                  <Detail
                    label="School"
                    value={child.school ? `${child.school.name} (${child.school.code})` : undefined}
                  />
                  <Detail label="Class" value={child.className} />
                  <Detail label="Academic year" value={child.academicYear} />
                  <Detail label="Guardians" value={`${child.guardians.length} recorded`} />
                  <Detail label="District" value={child.district} />
                  <Detail label="Sector" value={child.sector} />
                  <Detail label="Cell" value={child.cell} />
                  <Detail label="Village" value={child.village} />
                  <Detail label="Address details" value={child.address} />
                </dl>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <PrimaryGuardianCard child={child} />
              {primaryGuardian ? (
                <Button variant="outline" size="sm" onClick={() => setTab('guardians')}>
                  <UsersRound />
                  View all guardians
                </Button>
              ) : null}

              {child.healthNotes ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">Health notes</CardTitle>
                      <Badge variant="warning">
                        <ShieldAlert className="h-3 w-3" />
                        Sensitive
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm">{child.healthNotes}</p>
                  </CardContent>
                </Card>
              ) : null}

              {child.notes ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <StickyNote className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Internal notes
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm">{child.notes}</p>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="guardians">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {child.guardians.length === 0
                  ? 'No guardians recorded.'
                  : `${child.guardians.length} guardian contact(s) recorded.`}
              </p>
              {guardianEditable ? (
                <GuardianDialog
                  child={child}
                  trigger={
                    <Button size="sm">
                      <Plus />
                      Add guardian
                    </Button>
                  }
                />
              ) : null}
            </div>

            {child.guardians.length === 0 ? (
              <EmptyState
                icon={UsersRound}
                title="No guardians recorded"
                description="Add a guardian contact so staff can follow up on this child’s care."
                action={
                  guardianEditable ? (
                    <GuardianDialog
                      child={child}
                      trigger={
                        <Button size="sm" variant="outline">
                          <Plus />
                          Add guardian
                        </Button>
                      }
                    />
                  ) : undefined
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {child.guardians.map((guardian) => (
                  <GuardianCard
                    key={guardian.id}
                    child={child}
                    guardian={guardian}
                    canEdit={guardianEditable}
                  />
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {can('academics:read') ? (
          <TabsContent value="academics">
            <ChildAcademicsPanel child={child} canWrite={can('academics:write')} />
          </TabsContent>
        ) : null}

        {can('attendance:read') ? (
          <TabsContent value="attendance">
            <ChildAttendancePanel childId={child.id} />
          </TabsContent>
        ) : null}

        {can('documents:read') ? (
          <TabsContent value="documents">
            <ChildDocumentsPanel childId={child.id} canUpload={can('documents:upload')} />
          </TabsContent>
        ) : null}

        <TabsContent value="history">
          <HistoryTab childId={child.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
