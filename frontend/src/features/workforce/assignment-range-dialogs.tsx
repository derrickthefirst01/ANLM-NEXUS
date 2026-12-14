import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  bulkRangeAssignmentSchema,
  transferAssignmentSchema,
  type AssignmentDto,
  type BulkRangeAssignmentInput,
  type TransferAssignmentInput,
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
import { errorMessage } from '@/lib/api';
import {
  assignmentsRootKey,
  bulkAssignByRange,
  fetchAssignments,
  transferAssignment,
  type AssignmentListParams,
} from './assignments-api';
import { fetchWorkers, workerListKey } from './workers-api';

export function RangeAssignDialog({ trigger }: { trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [workerId, setWorkerId] = useState('');
  const [fromOfficialId, setFromOfficialId] = useState('');
  const [toOfficialId, setToOfficialId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const workersQuery = useQuery({
    queryKey: workerListKey({ page: 1, pageSize: 100, status: 'active' }),
    queryFn: () => fetchWorkers({ page: 1, pageSize: 100, status: 'active' }),
    enabled: open,
  });
  const workers = workersQuery.data?.items ?? [];
  const worker = workers.find((row) => row.id === workerId);

  useEffect(() => {
    if (!open) return;
    setWorkerId('');
    setFromOfficialId('');
    setToOfficialId('');
    setNotes('');
    setError(null);
  }, [open]);

  const mutation = useMutation({
    mutationFn: (input: BulkRangeAssignmentInput) => bulkAssignByRange(input),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: assignmentsRootKey });
      const skipped = result.skipped > 0 ? ` ${result.skipped} already assigned.` : '';
      toast.success(`Assigned ${result.assigned} children in the ID range.${skipped}`);
      setOpen(false);
    },
  });

  const onSubmit = async () => {
    setError(null);
    const parsed = bulkRangeAssignmentSchema.safeParse({
      workerId,
      fromOfficialId,
      toOfficialId,
      notes: notes.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the assignment details.');
      return;
    }
    try {
      await mutation.mutateAsync(parsed.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign children by ID range</DialogTitle>
          <DialogDescription>
            Matches active, non-archived children in the worker’s branch whose official ID falls
            between the two values. Each child receives an individual assignment record.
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
          <div className="space-y-1.5">
            <Label htmlFor="range-worker">Worker</Label>
            <Select
              id="range-worker"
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
            {worker ? (
              <p className="text-xs text-muted-foreground">
                Range applies to {worker.branch.name} children only.
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="range-from">First child ID</Label>
              <Input
                id="range-from"
                value={fromOfficialId}
                onChange={(event) => setFromOfficialId(event.target.value)}
                placeholder="e.g. ANLM-2026-0100"
                className="font-mono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="range-to">Last child ID</Label>
              <Input
                id="range-to"
                value={toOfficialId}
                onChange={(event) => setToOfficialId(event.target.value)}
                placeholder="e.g. ANLM-2026-0400"
                className="font-mono"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="range-notes">Notes</Label>
            <Textarea
              id="range-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || !workerId || !fromOfficialId || !toOfficialId}
            >
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Assign range
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TransferAssignmentDialog({
  assignment,
  trigger,
}: {
  assignment: AssignmentDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [toWorkerId, setToWorkerId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const workersQuery = useQuery({
    queryKey: workerListKey({
      page: 1,
      pageSize: 100,
      status: 'active',
      branchId: assignment.branch.id,
    }),
    queryFn: () =>
      fetchWorkers({
        page: 1,
        pageSize: 100,
        status: 'active',
        branchId: assignment.branch.id,
      }),
    enabled: open,
  });
  const options = (workersQuery.data?.items ?? []).filter(
    (worker) => worker.id !== assignment.worker.id,
  );

  useEffect(() => {
    if (!open) return;
    setToWorkerId('');
    setReason('');
    setError(null);
  }, [open]);

  const mutation = useMutation({
    mutationFn: (input: TransferAssignmentInput) => transferAssignment(input),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: assignmentsRootKey });
      toast.success(
        `Transferred ${result.assignment.child.firstName} to ${result.assignment.worker.fullName}.`,
      );
      setOpen(false);
    },
  });

  const onSubmit = async () => {
    setError(null);
    const parsed = transferAssignmentSchema.safeParse({
      childId: assignment.child.id,
      toWorkerId,
      reason: reason.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the transfer details.');
      return;
    }
    try {
      await mutation.mutateAsync(parsed.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transfer child</DialogTitle>
          <DialogDescription>
            End {assignment.worker.fullName}’s assignment for {assignment.child.firstName}{' '}
            {assignment.child.lastName} and assign the child to another worker in the same branch.
            Both records stay in history.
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
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
            {assignment.child.officialId} · {assignment.child.firstName}{' '}
            {assignment.child.lastName} · {assignment.branch.name}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="transfer-worker">Receiving worker</Label>
            <Select
              id="transfer-worker"
              value={toWorkerId}
              onChange={(event) => setToWorkerId(event.target.value)}
            >
              <option value="">Select a worker</option>
              {options.map((worker) => (
                <option key={worker.id} value={worker.id}>
                  {worker.fullName} ({worker.employeeCode})
                </option>
              ))}
            </Select>
            {workersQuery.isSuccess && options.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No other active workers are available in this branch.
              </p>
            ) : null}
            {workersQuery.isError ? (
              <p className="text-xs text-destructive">{errorMessage(workersQuery.error)}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="transfer-reason">Reason</Label>
            <Textarea
              id="transfer-reason"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || !toWorkerId || options.length === 0}
            >
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Transfer assignment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
