import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  ACADEMIC_TERMS,
  ACADEMIC_TERM_LABELS,
  academicRecordInputSchema,
  type AcademicRecordDto,
  type AcademicTerm,
  type GradingScaleEntryDto,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { ChildPicker, type PickedChild } from '@/features/children/child-picker';
import { childKey, childrenRootKey } from '@/features/children/children-api';
import { fetchSchoolOptions, schoolsRootKey } from '@/features/schools/schools-api';
import { errorMessage } from '@/lib/api';
import {
  academicsRootKey,
  createAcademicRecord,
  fetchGradingScale,
  updateAcademicRecord,
} from './academics-api';

interface SubjectRow {
  name: string;
  marks: string;
  outOf: string;
}

export interface AcademicDialogDefaults {
  child?: PickedChild;
  schoolId?: string;
  academicYear?: string;
  term?: AcademicTerm;
  className?: string;
}

const currentYear = String(new Date().getFullYear());

function emptyRows(): SubjectRow[] {
  return [{ name: '', marks: '', outOf: '100' }];
}

function rowsFromRecord(record: AcademicRecordDto): SubjectRow[] {
  return record.subjects.map((subject) => ({
    name: subject.name,
    marks: String(subject.marks),
    outOf: String(subject.outOf),
  }));
}

function gradeFor(percent: number, scale: GradingScaleEntryDto[]): string {
  const sorted = [...scale].sort((a, b) => b.min - a.min);
  return sorted.find((entry) => percent >= entry.min)?.grade ?? '—';
}

export function AcademicRecordDialog({
  record,
  defaults,
  trigger,
}: {
  record?: AcademicRecordDto;
  defaults?: AcademicDialogDefaults;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [child, setChild] = useState<PickedChild | null>(null);
  const [schoolId, setSchoolId] = useState('');
  const [academicYear, setAcademicYear] = useState(currentYear);
  const [term, setTerm] = useState<AcademicTerm>('term1');
  const [className, setClassName] = useState('');
  const [subjects, setSubjects] = useState<SubjectRow[]>(emptyRows());
  const [teacherComment, setTeacherComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const schoolsQuery = useQuery({
    queryKey: ['schools', 'options'],
    queryFn: fetchSchoolOptions,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const scaleQuery = useQuery({
    queryKey: ['academics', 'grading-scale'],
    queryFn: fetchGradingScale,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!open) return;
    if (record) {
      setChild({
        id: record.child.id,
        officialId: record.child.officialId,
        firstName: record.child.firstName,
        lastName: record.child.lastName,
      });
      setSchoolId(record.school.id);
      setAcademicYear(record.academicYear);
      setTerm(record.term);
      setClassName(record.className);
      setSubjects(rowsFromRecord(record));
      setTeacherComment(record.teacherComment ?? '');
    } else {
      setChild(defaults?.child ?? null);
      setSchoolId(defaults?.schoolId ?? '');
      setAcademicYear(defaults?.academicYear ?? currentYear);
      setTerm(defaults?.term ?? 'term1');
      setClassName(defaults?.className ?? '');
      setSubjects(emptyRows());
      setTeacherComment('');
    }
    setError(null);
  }, [open, record, defaults]);

  const schools = schoolsQuery.data ?? [];
  const scale = scaleQuery.data ?? [];

  const preview = useMemo(() => {
    const percents = subjects
      .map((row) => {
        const marks = Number(row.marks);
        const outOf = Number(row.outOf);
        if (!Number.isFinite(marks) || !Number.isFinite(outOf) || outOf <= 0) return null;
        if (marks < 0 || marks > outOf) return null;
        return Math.round((marks / outOf) * 1000) / 10;
      })
      .filter((value): value is number => value !== null);
    if (percents.length !== subjects.length || percents.length === 0) return null;
    const average = Math.round((percents.reduce((sum, value) => sum + value, 0) / percents.length) * 10) / 10;
    return { average, grade: gradeFor(average, scale) };
  }, [subjects, scale]);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = academicRecordInputSchema.safeParse({
        childId: child?.id ?? '',
        schoolId,
        academicYear,
        term,
        className,
        subjects: subjects.map((row) => ({
          name: row.name,
          marks: row.marks,
          outOf: row.outOf,
        })),
        teacherComment: teacherComment.trim() || undefined,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Check the academic record');
      }
      if (record) {
        return updateAcademicRecord(record.id, {
          schoolId: parsed.data.schoolId,
          academicYear: parsed.data.academicYear,
          term: parsed.data.term,
          className: parsed.data.className,
          subjects: parsed.data.subjects,
          teacherComment: parsed.data.teacherComment,
        });
      }
      return createAcademicRecord(parsed.data);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: academicsRootKey });
      void queryClient.invalidateQueries({ queryKey: childrenRootKey });
      void queryClient.invalidateQueries({ queryKey: childKey(saved.child.id) });
      void queryClient.invalidateQueries({ queryKey: schoolsRootKey });
      toast.success(
        `${saved.child.firstName} ${saved.child.lastName}: ${ACADEMIC_TERM_LABELS[saved.term]} ${saved.academicYear} average ${saved.average}% (${saved.grade}).`,
      );
      setOpen(false);
    },
  });

  const setRow = (index: number, key: keyof SubjectRow, value: string) => {
    setSubjects((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
    );
  };

  const onSubmit = async () => {
    setError(null);
    try {
      await mutation.mutateAsync();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{record ? 'Edit academic record' : 'Record academic results'}</DialogTitle>
          <DialogDescription>
            Marks are stored as submitted. Grades follow the organization’s configurable grading
            scale.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
        >
          {record ? (
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              <span className="font-medium">
                {record.child.firstName} {record.child.lastName}
              </span>{' '}
              · {record.child.officialId}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Child</Label>
              <ChildPicker value={child} onChange={setChild} />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="academic-school">School</Label>
              <Select
                id="academic-school"
                value={schoolId}
                onChange={(event) => setSchoolId(event.target.value)}
                required
              >
                <option value="">Select a school</option>
                {record &&
                !schools.some((school) => school.id === record.school.id) ? (
                  <option value={record.school.id}>
                    {record.school.name} ({record.school.code})
                  </option>
                ) : null}
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name} ({school.code})
                  </option>
                ))}
              </Select>
              {schoolsQuery.isSuccess && schools.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active schools are available. Register a school first.
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="academic-class">Class / grade</Label>
              <Input
                id="academic-class"
                value={className}
                onChange={(event) => setClassName(event.target.value)}
                placeholder="e.g. P4"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="academic-year">Academic year</Label>
              <Input
                id="academic-year"
                value={academicYear}
                onChange={(event) => setAcademicYear(event.target.value)}
                placeholder="2026"
                inputMode="numeric"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="academic-term">Term</Label>
              <Select
                id="academic-term"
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
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Subjects</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSubjects((current) => [...current, { name: '', marks: '', outOf: '100' }])}
                disabled={subjects.length >= 20}
              >
                <Plus />
                Add subject
              </Button>
            </div>
            <div className="space-y-2">
              {subjects.map((row, index) => (
                <div
                  key={index}
                  className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                >
                  <Input
                    value={row.name}
                    onChange={(event) => setRow(index, 'name', event.target.value)}
                    placeholder="Subject"
                    aria-label={`Subject ${index + 1} name`}
                  />
                  <Input
                    value={row.marks}
                    onChange={(event) => setRow(index, 'marks', event.target.value)}
                    placeholder="Marks"
                    inputMode="decimal"
                    aria-label={`Subject ${index + 1} marks`}
                  />
                  <Input
                    value={row.outOf}
                    onChange={(event) => setRow(index, 'outOf', event.target.value)}
                    placeholder="Out of"
                    inputMode="decimal"
                    aria-label={`Subject ${index + 1} total`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove subject ${index + 1}`}
                    disabled={subjects.length <= 1}
                    onClick={() => setSubjects((current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {preview
                ? `Average ${preview.average}% · Grade ${preview.grade}`
                : 'Enter marks for every subject to preview the average and grade.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="academic-comment">Teacher comment</Label>
            <Textarea
              id="academic-comment"
              rows={2}
              value={teacherComment}
              onChange={(event) => setTeacherComment(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !child}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              {record ? 'Save record' : 'Save academic record'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
