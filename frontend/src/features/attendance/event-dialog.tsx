import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  eventInputSchema,
  type EventDto,
  type EventStatus,
  type EventType,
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
import { useBranches } from '@/features/organization/use-branches';
import { errorMessage } from '@/lib/api';
import { createEvent, eventsRootKey, updateEvent } from './events-api';

interface EventFormState {
  title: string;
  type: EventType;
  branchId: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  notes: string;
  status: EventStatus;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function initialState(event?: EventDto): EventFormState {
  return {
    title: event?.title ?? '',
    type: event?.type ?? 'center_day',
    branchId: event?.branch.id ?? '',
    date: event?.date.slice(0, 10) ?? today(),
    startTime: event?.startTime ?? '09:00',
    endTime: event?.endTime ?? '',
    location: event?.location ?? '',
    notes: event?.notes ?? '',
    status: event?.status ?? 'scheduled',
  };
}

export function EventDialog({ event, trigger }: { event?: EventDto; trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const branchesQuery = useBranches();
  const branches = branchesQuery.data ?? [];
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<EventFormState>(initialState(event));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(event));
    setError(null);
  }, [open, event]);

  const set = <K extends keyof EventFormState>(key: K, value: EventFormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = eventInputSchema.safeParse({
        title: form.title,
        type: form.type,
        branchId: form.branchId,
        date: form.date,
        startTime: form.startTime || undefined,
        endTime: form.endTime || undefined,
        location: form.location || undefined,
        notes: form.notes || undefined,
        status: form.status,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Check the event details');
      }
      if (event) {
        return updateEvent(event.id, {
          title: parsed.data.title,
          type: parsed.data.type,
          date: parsed.data.date,
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          location: parsed.data.location,
          notes: parsed.data.notes,
          status: parsed.data.status,
        });
      }
      return createEvent(parsed.data);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: eventsRootKey });
      toast.success(event ? `Updated ${saved.title}.` : `Created ${saved.title}.`);
      setOpen(false);
    },
  });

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
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{event ? 'Edit event' : 'New event'}</DialogTitle>
          <DialogDescription>
            Center Days, COMPASS sessions and other events use this shared calendar.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form
          className="space-y-4"
          onSubmit={(formEvent) => {
            formEvent.preventDefault();
            void onSubmit();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              value={form.title}
              onChange={(formEvent) => set('title', formEvent.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="event-type">Type</Label>
              <Select
                id="event-type"
                value={form.type}
                onChange={(formEvent) => set('type', formEvent.target.value as EventType)}
              >
                {EVENT_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {EVENT_TYPE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-branch">Branch</Label>
              <Select
                id="event-branch"
                value={form.branchId}
                onChange={(formEvent) => set('branchId', formEvent.target.value)}
                disabled={Boolean(event)}
                required
              >
                <option value="">Select a branch</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.code})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-date">Date</Label>
              <Input
                id="event-date"
                type="date"
                value={form.date}
                onChange={(formEvent) => set('date', formEvent.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-status">Status</Label>
              <Select
                id="event-status"
                value={form.status}
                onChange={(formEvent) => set('status', formEvent.target.value as EventStatus)}
              >
                {EVENT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {EVENT_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-start">Start time</Label>
              <Input
                id="event-start"
                type="time"
                value={form.startTime}
                onChange={(formEvent) => set('startTime', formEvent.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-end">End time</Label>
              <Input
                id="event-end"
                type="time"
                value={form.endTime}
                onChange={(formEvent) => set('endTime', formEvent.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-location">Location</Label>
            <Input
              id="event-location"
              value={form.location}
              onChange={(formEvent) => set('location', formEvent.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-notes">Notes</Label>
            <Textarea
              id="event-notes"
              rows={2}
              value={form.notes}
              onChange={(formEvent) => set('notes', formEvent.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              {event ? 'Save event' : 'Create event'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
