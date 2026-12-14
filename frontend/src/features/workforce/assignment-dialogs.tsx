import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  endAssignmentSchema,
  type AssignmentDto,
  type BulkAssignmentInput,
  type EndAssignmentInput,
} from '@anlm/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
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
import { childListKey, fetchChildren } from '@/features/children/children-api';
import { errorMessage } from '@/lib/api';
import {
  assignmentListKey,
  assignmentsRootKey,
  bulkAssign,
  endAssignment,
  fetchAssignments,
} from './assignments-api';
import { fetchWorkers, workerListKey } from './workers-api';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function BulkAssignDialog({ trigger }: { trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [workerId, setWorkerId] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const workersQuery = useQuery({
    queryKey: workerListKey({ page: 1, pageSize: 100, status: 'active' }),
    queryFn: () => fetchWorkers({ page: 1, pageSize: 100, status: 'active' }),
    enabled: open,
  });
  const workers = workersQuery.data?.items ?? [];
  const worker = workers.find((row) => row.id === workerId);

  const childParams = {
    page: 1,
    pageSize: 100,
    branchId: worker?.branch.id,
    status: 'active' as const,
  };
  const childrenQuery = useQuery({
    queryKey: childListKey(childParams),
    queryFn: () => fetchChildren(childParams),
    enabled: open && Boolean(worker),
    placeholderData: keepPreviousData,
  });
  const children = childrenQuery.data?.items ?? [];

  const assignedQuery = useQuery({
    queryKey: assignmentListKey({ page: 1, pageSize: 100, workerId, status: 'active' }),
    queryFn: () => fetchAssignments({ page: 1, pageSize: 100, workerId, status: 'active' }),
    enabled: open && Boolean(workerId),
  });
  const assignedChildIds = useMemo(
    () => new Set((assignedQuery.data?.items ?? []).map((row) => row.child.id)),
    [assignedQuery.data],
  );

  useEffect(() => {
    if (!open) return;
    setWorkerId('');
    setSelected(new Set());
    setSearch('');
    setNotes('');
    setError(null);
  }, [open]);

  useEffect(() => {
    setSelected(new Set());
  }, [workerId]);

  const visibleChildren = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return children;
    return children.filter((child) =>
      `${child.officialId} ${child.firstName} ${child.lastName}`.toLowerCase().includes(term),
    );
  }, [children, search]);

  const toggle = (childId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(childId)) next.delete(childId);
      else next.add(childId);
      return next;
    });
  };

  const mutation = useMutation({
    mutationFn: (input: BulkAssignmentInput) => bulkAssign(input),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: assignmentsRootKey });
      const skippedText = result.skipped > 0 ? ` ${result.skipped} already assigned.` : '';
      toast.success(`Assigned ${result.assigned} children.${skippedText}`);
      setOpen(false);
    },
  });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!workerId) {
      setError('Select a worker.');
      return;
    }
    if (selected.size === 0) {
      setError('Select at least one child.');
      return;
    }
    try {
      await mutation.mutateAsync({
        workerId,
        childIds: [...selected],
        notes: notes.trim() || undefined,
      });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bulk assign children</DialogTitle>
          <DialogDescription>
            Assign multiple active children in the worker’s branch. Children already assigned to
            this worker are skipped.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bulk-worker">Worker</Label>
            <Select
              id="bulk-worker"
              value={workerId}
              onChange={(event) => setWorkerId(event.target.value)}
            >
              <option value="">Select an active worker</option>
              {workers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.fullName} — {row.employeeCode} ({row.branch.code})
                </option>
              ))}
            </Select>
            {workersQuery.isSuccess && workers.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Register an active worker before assigning children.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Children</Label>
              {worker ? (
                <span className="text-xs text-muted-foreground">
                  {worker.branch.name} • {selected.size} selected
                </span>
              ) : null}
            </div>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter by name or official ID"
              disabled={!worker}
            />
            <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
              {!worker ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  Select a worker to load children.
                </p>
              ) : childrenQuery.isLoading ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  Loading children…
                </p>
              ) : visibleChildren.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  No matching active children in this branch.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {visibleChildren.map((child) => {
                    const already = assignedChildIds.has(child.id);
                    return (
                      <li key={child.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/50">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-maroon"
                            checked={already || selected.has(child.id)}
                            disabled={already || assignedQuery.isLoading}
                            onChange={() => toggle(child.id)}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">
                              {child.firstName} {child.lastName}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {child.officialId}
                            </span>
                          </span>
                          {already ? <span className="text-xs text-muted-foreground">Assigned</span> : null}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {childrenQuery.data && childrenQuery.data.total > children.length ? (
              <p className="text-xs text-muted-foreground">
                Showing the first {children.length} of {childrenQuery.data.total} active children.
                Narrow the branch roster before assigning more.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bulk-notes">Notes</Label>
            <Textarea
              id="bulk-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !workerId || selected.size === 0}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Assign {selected.size > 0 ? `${selected.size} children` : 'children'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EndAssignmentDialog({
  assignment,
  trigger,
}: {
  assignment: AssignmentDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<EndAssignmentInput>({
    resolver: zodResolver(endAssignmentSchema),
    defaultValues: { endDate: '', reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ endDate: '', reason: '' });
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (values: EndAssignmentInput) => endAssignment(assignment.id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentsRootKey });
      toast.success('Assignment ended. The worker no longer has access to this child.');
      setOpen(false);
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>End assignment</DialogTitle>
          <DialogDescription>
            End the assignment between {assignment.worker.fullName} and{' '}
            {assignment.child.firstName} {assignment.child.lastName}. The history remains available.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="assignment-end-date">End date</Label>
            <Input
              id="assignment-end-date"
              type="date"
              {...form.register('endDate', {
                setValueAs: (value: string) => (value === '' ? undefined : value),
              })}
            />
            <p className="text-xs text-muted-foreground">
              Leave blank to end the assignment today.
            </p>
            <FieldError message={form.formState.errors.endDate?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assignment-end-reason">Reason</Label>
            <Textarea id="assignment-end-reason" rows={3} {...form.register('reason')} />
            <FieldError message={form.formState.errors.reason?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              End assignment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
