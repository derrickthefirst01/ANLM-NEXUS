import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  GraduationCap,
  UsersRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { WorkerDashboardDto } from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export function useWorkerDashboard(enabled: boolean) {
  return useQuery({
    queryKey: ['dashboard', 'worker'],
    queryFn: async () => {
      const result = await api.get<{ dashboard: WorkerDashboardDto }>('/dashboard/worker');
      return result.dashboard;
    },
    enabled,
  });
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'text-primary',
}: {
  label: string;
  value: string;
  hint?: string;
  icon: typeof UsersRound;
  tone?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        <span className="rounded-lg bg-muted p-2">
          <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  );
}

export function WorkerDashboard() {
  const query = useWorkerDashboard(true);

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading worker dashboard">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert variant="destructive" title="Could not load your worker dashboard">
        {errorMessage(query.error)}{' '}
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

  const dashboard = query.data;
  if (!dashboard) return null;

  if (!dashboard.worker) {
    return (
      <Alert variant="warning" title="No worker record linked">
        Your account is not linked to a worker record yet, so assigned children cannot be shown.
        Ask an administrator to create a worker record with your account.
      </Alert>
    );
  }

  const attendancePercent = dashboard.attendance.percent;

  return (
    <div className="space-y-5">
      <Card className="border-maroon/30 bg-maroon/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-sm font-semibold">{dashboard.worker.fullName}</p>
            <p className="text-xs text-muted-foreground">
              {dashboard.worker.jobTitle} · {dashboard.worker.employeeCode} ·{' '}
              {dashboard.worker.branch.name}
            </p>
          </div>
          <Badge variant="maroon">Assigned caseload</Badge>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned children"
          value={String(dashboard.assignedChildren)}
          hint="Active assignments"
          icon={UsersRound}
        />
        <StatCard
          label="Attendance"
          value={attendancePercent === null ? '—' : `${attendancePercent}%`}
          hint={`${dashboard.attendance.present} present · ${dashboard.attendance.absent} absent`}
          icon={CalendarCheck2}
          tone="text-emerald-700"
        />
        <StatCard
          label="Academic average"
          value={dashboard.academics.average === null ? '—' : `${dashboard.academics.average}%`}
          hint={`${dashboard.academics.records} record(s) · latest period`}
          icon={BookOpenCheck}
          tone="text-maroon"
        />
        <StatCard
          label="Missing reports"
          value={String(dashboard.academics.missingCurrentTerm)}
          hint="For the latest recorded term"
          icon={ClipboardList}
          tone="text-amber-700"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Grouped by school
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboard.groups.bySchool.length === 0 ? (
              <p className="text-sm text-muted-foreground">No school placement recorded.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {dashboard.groups.bySchool.map((group) => (
                  <li key={group.key} className="flex items-center justify-between gap-3">
                    <span>{group.label}</span>
                    <Badge variant="secondary">{group.count}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UsersRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Grouped by class
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboard.groups.byClass.length === 0 ? (
              <p className="text-sm text-muted-foreground">No class placement recorded.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {dashboard.groups.byClass.map((group) => (
                  <li key={group.key} className="flex items-center justify-between gap-3">
                    <span>{group.label}</span>
                    <Badge variant="secondary">{group.count}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">My assigned children</CardTitle>
          <CardDescription>
            Attendance and latest academic result per child. Open a profile for full history.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {dashboard.children.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={UsersRound}
                title="No children assigned"
                description="When an administrator assigns children to you, their profiles appear here."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Child</TableHead>
                  <TableHead className="hidden sm:table-cell">School</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead className="text-right">Attendance</TableHead>
                  <TableHead className="hidden md:table-cell">Latest result</TableHead>
                  <TableHead className="w-20 text-right">Profile</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dashboard.children.map((child) => (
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
                      {child.school?.name ?? '—'}
                    </TableCell>
                    <TableCell>{child.className ?? '—'}</TableCell>
                    <TableCell className="text-right">
                      {child.attendance.percent === null ? (
                        '—'
                      ) : (
                        <span className="font-medium">{child.attendance.percent}%</span>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {child.attendance.present}/{child.attendance.total} present
                      </p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {child.latestAcademic ? (
                        <span>
                          {child.latestAcademic.average}% · {child.latestAcademic.grade}
                          <span className="block text-xs text-muted-foreground">
                            {child.latestAcademic.className} · {child.latestAcademic.academicYear}{' '}
                            {child.latestAcademic.term}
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

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-amber-700" aria-hidden="true" />
              Missing academic reports
            </CardTitle>
            <CardDescription>
              Latest recorded period: {dashboard.academics.period.academicYear}{' '}
              {dashboard.academics.period.term}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.missingAcademics.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                All assigned children have a result for this period.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {dashboard.missingAcademics.map((child) => (
                  <li key={child.childId} className="flex items-center justify-between gap-3">
                    <Link to={`/children/${child.childId}`} className="text-primary hover:underline">
                      {child.name}
                    </Link>
                    <span className="text-xs text-muted-foreground">{child.officialId}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-maroon" aria-hidden="true" />
              Recent activity
            </CardTitle>
            <CardDescription>Latest recorded updates across your assigned children.</CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.recentActivities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity recorded.</p>
            ) : (
              <ul className="space-y-3">
                {dashboard.recentActivities.map((activity) => (
                  <li key={activity.id} className="text-sm">
                    <p className="font-medium">{activity.title}</p>
                    {activity.description ? (
                      <p className="text-xs text-muted-foreground">{activity.description}</p>
                    ) : null}
                    <p className="text-[11px] text-muted-foreground">
                      {formatDateTime(activity.occurredAt)}
                      {activity.actorName ? ` · ${activity.actorName}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
