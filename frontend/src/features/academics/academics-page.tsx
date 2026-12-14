import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Pencil,
  Plus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACADEMIC_TERMS,
  ACADEMIC_TERM_LABELS,
  type AcademicRecordDto,
  type AcademicTerm,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-context';
import { fetchSchoolOptions } from '@/features/schools/schools-api';
import { formatDate } from '@/lib/format';
import { AcademicRecordDialog } from './academic-record-dialog';
import {
  academicListKey,
  fetchAcademics,
  fetchMissingAcademics,
  type AcademicListParams,
} from './academics-api';

const PAGE_SIZE = 20;
const currentYear = String(new Date().getFullYear());

function subjectSummary(record: AcademicRecordDto): string {
  return record.subjects
    .map((subject) => `${subject.name} ${subject.percent}%`)
    .join(' · ');
}

function RecordsTab({ canWrite }: { canWrite: boolean }) {
  const [schoolId, setSchoolId] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [term, setTerm] = useState<AcademicTerm | ''>('');
  const [className, setClassName] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [schoolId, academicYear, term, className]);

  const schoolsQuery = useQuery({
    queryKey: ['schools', 'options'],
    queryFn: fetchSchoolOptions,
    staleTime: 5 * 60 * 1000,
  });

  const params: AcademicListParams = {
    page,
    pageSize: PAGE_SIZE,
    schoolId: schoolId || undefined,
    academicYear: academicYear || undefined,
    term: term || undefined,
    className: className.trim() || undefined,
  };

  const query = useQuery({
    queryKey: academicListKey(params),
    queryFn: () => fetchAcademics(params),
    placeholderData: keepPreviousData,
  });

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="academic-filter-school">School</Label>
            <Select
              id="academic-filter-school"
              value={schoolId}
              onChange={(event) => setSchoolId(event.target.value)}
            >
              <option value="">All schools</option>
              {(schoolsQuery.data ?? []).map((school) => (
                <option key={school.id} value={school.id}>
                  {school.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="academic-filter-year">Academic year</Label>
            <Input
              id="academic-filter-year"
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              placeholder="All years"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="academic-filter-term">Term</Label>
            <Select
              id="academic-filter-term"
              value={term}
              onChange={(event) => setTerm(event.target.value as AcademicTerm | '')}
            >
              <option value="">All terms</option>
              {ACADEMIC_TERMS.map((value) => (
                <option key={value} value={value}>
                  {ACADEMIC_TERM_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="academic-filter-class">Class</Label>
            <Input
              id="academic-filter-class"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              placeholder="All classes"
            />
          </div>
        </CardContent>
      </Card>

      {query.isError ? (
        <Alert variant="destructive" title="Could not load academic records">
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
                icon={BookOpenCheck}
                title="No academic records"
                description="Results saved by authorized staff appear here and on each child profile."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Child</TableHead>
                  <TableHead className="hidden sm:table-cell">School</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Average</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead className="hidden lg:table-cell">Subjects</TableHead>
                  {canWrite ? <TableHead className="w-16 text-right">Edit</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((record) => (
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
                    <TableCell className="hidden sm:table-cell">{record.school.name}</TableCell>
                    <TableCell>{record.className}</TableCell>
                    <TableCell>
                      {record.academicYear} · {ACADEMIC_TERM_LABELS[record.term]}
                    </TableCell>
                    <TableCell className="text-right font-semibold">{record.average}%</TableCell>
                    <TableCell>
                      <Badge variant="maroon">{record.grade}</Badge>
                    </TableCell>
                    <TableCell className="hidden max-w-xs lg:table-cell">
                      <p className="truncate text-xs text-muted-foreground" title={subjectSummary(record)}>
                        {subjectSummary(record)}
                      </p>
                    </TableCell>
                    {canWrite ? (
                      <TableCell className="text-right">
                        <AcademicRecordDialog
                          record={record}
                          trigger={
                            <Button variant="ghost" size="sm" aria-label="Edit academic record">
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

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {total === 0
            ? 'No records'
            : `${total} record${total === 1 ? '' : 's'} · page ${page} of ${Math.max(totalPages, 1)}`}
        </span>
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
    </div>
  );
}

function MissingTab({ canWrite }: { canWrite: boolean }) {
  const [academicYear, setAcademicYear] = useState(currentYear);
  const [term, setTerm] = useState<AcademicTerm>('term1');
  const [schoolId, setSchoolId] = useState('');
  const [className, setClassName] = useState('');

  const schoolsQuery = useQuery({
    queryKey: ['schools', 'options'],
    queryFn: fetchSchoolOptions,
    staleTime: 5 * 60 * 1000,
  });

  const query = useQuery({
    queryKey: [
      'academics',
      'missing',
      { academicYear, term, schoolId, className: className.trim() },
    ],
    queryFn: () =>
      fetchMissingAcademics({
        academicYear,
        term,
        schoolId: schoolId || undefined,
        className: className.trim() || undefined,
      }),
    enabled: /^(19|20)\d{2}$/.test(academicYear),
  });

  const items = query.data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="missing-year">Academic year</Label>
            <Input
              id="missing-year"
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="missing-term">Term</Label>
            <Select
              id="missing-term"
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
          <div className="space-y-1.5">
            <Label htmlFor="missing-school">School</Label>
            <Select
              id="missing-school"
              value={schoolId}
              onChange={(event) => setSchoolId(event.target.value)}
            >
              <option value="">All schools</option>
              {(schoolsQuery.data ?? []).map((school) => (
                <option key={school.id} value={school.id}>
                  {school.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="missing-class">Class</Label>
            <Input
              id="missing-class"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              placeholder="All classes"
            />
          </div>
        </CardContent>
      </Card>

      {query.isError ? (
        <Alert variant="destructive" title="Could not load missing records">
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
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ClipboardList}
                title="No missing academic reports"
                description={`Every active child in scope has a ${ACADEMIC_TERM_LABELS[term]} ${academicYear} record.`}
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Child</TableHead>
                  <TableHead className="hidden sm:table-cell">School</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>{ACADEMIC_TERM_LABELS[term]}</TableHead>
                  {canWrite ? <TableHead className="text-right">Action</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.child.id}>
                    <TableCell>
                      <Link
                        to={`/children/${item.child.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {item.child.firstName} {item.child.lastName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{item.child.officialId}</p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {item.school?.name ?? '—'}
                    </TableCell>
                    <TableCell>{item.className || '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      Missing · {item.academicYear}
                    </TableCell>
                    {canWrite ? (
                      <TableCell className="text-right">
                        <AcademicRecordDialog
                          defaults={{
                            child: {
                              id: item.child.id,
                              officialId: item.child.officialId,
                              firstName: item.child.firstName,
                              lastName: item.child.lastName,
                            },
                            schoolId: item.school?.id,
                            academicYear: item.academicYear,
                            term: item.term,
                            className: item.className,
                          }}
                          trigger={
                            <Button variant="outline" size="sm">
                              <Plus />
                              Record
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

      {query.isSuccess && items.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          {items.length} child{items.length === 1 ? '' : 'ren'} without a{' '}
          {ACADEMIC_TERM_LABELS[term]} {academicYear} record · checked{' '}
          {formatDate(new Date())}
        </p>
      ) : null}
    </div>
  );
}

export function AcademicsPage() {
  const { can } = useAuth();
  const canRead = can('academics:read');
  const canWrite = can('academics:write');

  if (!canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Academic records" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to view academic records.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academics"
        title="Academic records"
        description="Term results, averages and missing report tracking for children in your scope."
        actions={
          canWrite ? (
            <AcademicRecordDialog
              trigger={
                <Button>
                  <Plus />
                  Record results
                </Button>
              }
            />
          ) : null
        }
      />

      <Tabs defaultValue="records">
        <TabsList>
          <TabsTrigger value="records">Records</TabsTrigger>
          <TabsTrigger value="missing">Missing reports</TabsTrigger>
        </TabsList>
        <TabsContent value="records">
          <RecordsTab canWrite={canWrite} />
        </TabsContent>
        <TabsContent value="missing">
          <MissingTab canWrite={canWrite} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
