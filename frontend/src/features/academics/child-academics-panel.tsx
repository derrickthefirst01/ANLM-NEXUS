import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, GraduationCap, Pencil, Plus, School } from 'lucide-react';
import type { ChildDto } from '@anlm/shared';
import { ACADEMIC_TERM_LABELS } from '@anlm/shared';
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
import { formatDate } from '@/lib/format';
import { AcademicRecordDialog } from './academic-record-dialog';
import { academicsRootKey, fetchChildAcademics } from './academics-api';

export function ChildAcademicsPanel({
  child,
  canWrite,
}: {
  child: ChildDto;
  canWrite: boolean;
}) {
  const query = useQuery({
    queryKey: [...academicsRootKey, 'child', child.id],
    queryFn: () => fetchChildAcademics(child.id),
  });

  const picked = {
    id: child.id,
    officialId: child.officialId,
    firstName: child.firstName,
    lastName: child.lastName,
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <School className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            School placement
          </CardTitle>
          <CardDescription>
            Placement is updated when authorized staff save an academic record.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                School
              </dt>
              <dd className="mt-1 text-sm">
                {child.school ? `${child.school.name} (${child.school.code})` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Class
              </dt>
              <dd className="mt-1 text-sm">{child.className ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Academic year
              </dt>
              <dd className="mt-1 text-sm">{child.academicYear ?? '—'}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <GraduationCap className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          Academic history
        </h3>
        {canWrite && !child.isArchived ? (
          <AcademicRecordDialog
            defaults={{ child: picked }}
            trigger={
              <Button size="sm" variant="outline">
                <Plus />
                Record results
              </Button>
            }
          />
        ) : null}
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : query.isError ? (
        <Alert variant="destructive" title="Could not load academic history">
          <Button
            variant="link"
            className="h-auto p-0 text-red-900 underline"
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        </Alert>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="No academic records"
          description="Saved term results appear here with subject marks, averages and grades."
          action={
            canWrite && !child.isArchived ? (
              <AcademicRecordDialog
                defaults={{ child: picked }}
                trigger={
                  <Button size="sm">
                    <Plus />
                    Record results
                  </Button>
                }
              />
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {(query.data ?? []).map((record) => (
            <Card key={record.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      {record.academicYear} · {ACADEMIC_TERM_LABELS[record.term]}
                    </CardTitle>
                    <CardDescription>
                      {record.school.name} · {record.className}
                      {record.recordedByName ? ` · recorded by ${record.recordedByName}` : ''}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="maroon">Average {record.average}%</Badge>
                    <Badge variant="outline">Grade {record.grade}</Badge>
                    {canWrite && !child.isArchived ? (
                      <AcademicRecordDialog
                        record={record}
                        trigger={
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Edit academic record"
                          >
                            <Pencil />
                          </Button>
                        }
                      />
                    ) : null}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-right">Marks</TableHead>
                      <TableHead className="text-right">Percent</TableHead>
                      <TableHead>Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {record.subjects.map((subject) => (
                      <TableRow key={subject.name}>
                        <TableCell>{subject.name}</TableCell>
                        <TableCell className="text-right">
                          {subject.marks}/{subject.outOf}
                        </TableCell>
                        <TableCell className="text-right">{subject.percent}%</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{subject.grade}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {record.teacherComment ? (
                  <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Teacher comment:</span>{' '}
                    {record.teacherComment}
                  </p>
                ) : null}
                <p className="text-[11px] text-muted-foreground">
                  Saved {formatDate(record.createdAt)}
                  {record.updatedAt !== record.createdAt
                    ? ` · updated ${formatDate(record.updatedAt)}`
                    : ''}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
