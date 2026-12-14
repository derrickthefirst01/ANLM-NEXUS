import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  SPONSOR_STATUSES,
  SPONSOR_STATUS_LABELS,
  SPONSOR_TYPES,
  SPONSOR_TYPE_LABELS,
  endSponsorshipSchema,
  sponsorInputSchema,
  sponsorshipInputSchema,
  type EndSponsorshipInput,
  type SponsorDto,
  type SponsorInput,
  type SponsorshipDto,
  type SponsorshipInput,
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
import { childListKey, fetchChildren } from '@/features/children/children-api';
import { useBranches } from '@/features/organization/use-branches';
import { errorMessage } from '@/lib/api';
import {
  createSponsor,
  createSponsorship,
  endSponsorship,
  fetchSponsors,
  fetchSponsorships,
  sponsorListKey,
  sponsorsRootKey,
  sponsorshipsRootKey,
  updateSponsor,
} from './sponsors-api';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

function defaultsFor(sponsor?: SponsorDto): SponsorInput {
  return {
    name: sponsor?.name ?? '',
    type: sponsor?.type ?? 'individual',
    branchId: sponsor?.branch.id ?? '',
    contactPerson: sponsor?.contactPerson ?? '',
    email: sponsor?.email ?? '',
    phone: sponsor?.phone ?? '',
    country: sponsor?.country ?? 'Rwanda',
    city: sponsor?.city ?? '',
    address: sponsor?.address ?? '',
    status: sponsor?.status ?? 'active',
    notes: sponsor?.notes ?? '',
  };
}

export function SponsorDialog({
  sponsor,
  trigger,
}: {
  sponsor?: SponsorDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const branchesQuery = useBranches(true);
  const defaults = defaultsFor(sponsor);

  const form = useForm<SponsorInput>({
    resolver: zodResolver(sponsorInputSchema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    const next = defaultsFor(sponsor);
    form.reset(next);
    if (!sponsor && !next.branchId && branchesQuery.data?.length === 1) {
      form.setValue('branchId', branchesQuery.data[0]!.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sponsor, form, branchesQuery.data]);

  const mutation = useMutation({
    mutationFn: (values: SponsorInput) =>
      sponsor ? updateSponsor(sponsor.id, values) : createSponsor(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sponsorsRootKey });
      void queryClient.invalidateQueries({ queryKey: sponsorshipsRootKey });
      toast.success(sponsor ? 'Sponsor updated.' : 'Sponsor added.');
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

  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{sponsor ? 'Edit sponsor' : 'Add sponsor'}</DialogTitle>
          <DialogDescription>
            Sponsors are scoped to a branch and can be linked to children in the same branch.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sponsor-name">Sponsor name</Label>
              <Input id="sponsor-name" {...form.register('name')} />
              <FieldError message={errors.name?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-type">Type</Label>
              <Select id="sponsor-type" {...form.register('type')}>
                {SPONSOR_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {SPONSOR_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.type?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-branch">Branch</Label>
              <Select id="sponsor-branch" {...form.register('branchId')}>
                <option value="">Select a branch</option>
                {(branchesQuery.data ?? []).map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.code})
                  </option>
                ))}
              </Select>
              <FieldError message={errors.branchId?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-contact">Contact person</Label>
              <Input id="sponsor-contact" {...form.register('contactPerson')} />
              <FieldError message={errors.contactPerson?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-status">Status</Label>
              <Select id="sponsor-status" {...form.register('status')}>
                {SPONSOR_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {SPONSOR_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.status?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-email">Email</Label>
              <Input id="sponsor-email" type="email" {...form.register('email')} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-phone">Phone</Label>
              <Input id="sponsor-phone" {...form.register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-country">Country</Label>
              <Input id="sponsor-country" {...form.register('country')} />
              <FieldError message={errors.country?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-city">City</Label>
              <Input id="sponsor-city" {...form.register('city')} />
              <FieldError message={errors.city?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sponsor-address">Address</Label>
              <Input id="sponsor-address" {...form.register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sponsor-notes">Notes</Label>
              <Textarea id="sponsor-notes" rows={3} {...form.register('notes')} />
              <FieldError message={errors.notes?.message} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              {sponsor ? 'Save changes' : 'Add sponsor'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SponsorshipDialog({ trigger }: { trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<SponsorshipInput>({
    resolver: zodResolver(sponsorshipInputSchema),
    defaultValues: { sponsorId: '', childId: '', startDate: '', reference: '', notes: '' },
  });
  const sponsorId = form.watch('sponsorId');

  const sponsorsQuery = useQuery({
    queryKey: sponsorListKey({ page: 1, pageSize: 100, status: 'active' }),
    queryFn: () => fetchSponsors({ page: 1, pageSize: 100, status: 'active' }),
    enabled: open,
  });
  const sponsors = sponsorsQuery.data?.items ?? [];
  const selectedSponsor = sponsors.find((sponsor) => sponsor.id === sponsorId);

  const activeSponsorshipsQuery = useQuery({
    queryKey: ['sponsorships', 'active-child-ids'],
    queryFn: () => fetchSponsorships({ page: 1, pageSize: 100, status: 'active' }),
    enabled: open,
  });
  const sponsoredChildIds = new Set(
    (activeSponsorshipsQuery.data?.items ?? []).map((sponsorship) => sponsorship.child.id),
  );

  const childParams = {
    page: 1,
    pageSize: 100,
    branchId: selectedSponsor?.branch.id,
    status: 'active' as const,
  };
  const childrenQuery = useQuery({
    queryKey: childListKey(childParams),
    queryFn: () => fetchChildren(childParams),
    enabled: open && Boolean(selectedSponsor),
  });
  const children = childrenQuery.data?.items ?? [];

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ sponsorId: '', childId: '', startDate: '', reference: '', notes: '' });
  }, [open, form]);

  useEffect(() => {
    form.setValue('childId', '');
  }, [sponsorId, form]);

  const mutation = useMutation({
    mutationFn: createSponsorship,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sponsorshipsRootKey });
      void queryClient.invalidateQueries({ queryKey: sponsorsRootKey });
      void queryClient.invalidateQueries({ queryKey: ['sponsorships', 'active-child-ids'] });
      toast.success('Sponsorship linked.');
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

  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Link a sponsorship</DialogTitle>
          <DialogDescription>
            A child can have one active sponsorship at a time. Archived children cannot be
            sponsored.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-sponsor">Sponsor</Label>
            <Select id="sponsorship-sponsor" {...form.register('sponsorId')}>
              <option value="">Select an active sponsor</option>
              {sponsors.map((sponsor) => (
                <option key={sponsor.id} value={sponsor.id}>
                  {sponsor.name} — {sponsor.branch.code}
                </option>
              ))}
            </Select>
            <FieldError message={errors.sponsorId?.message} />
            {sponsorsQuery.isSuccess && sponsors.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add an active sponsor before linking a sponsorship.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-child">Child</Label>
            <Select
              id="sponsorship-child"
              disabled={!selectedSponsor || childrenQuery.isLoading}
              {...form.register('childId')}
            >
              <option value="">
                {selectedSponsor ? 'Select an active child' : 'Select a sponsor first'}
              </option>
              {children.map((child) => {
                const alreadySponsored = sponsoredChildIds.has(child.id);
                return (
                  <option key={child.id} value={child.id} disabled={alreadySponsored}>
                    {child.officialId} — {child.firstName} {child.lastName}
                    {alreadySponsored ? ' (already sponsored)' : ''}
                  </option>
                );
              })}
            </Select>
            <FieldError message={errors.childId?.message} />
            {selectedSponsor && childrenQuery.isSuccess && children.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No active children are available in this branch.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-start">Start date</Label>
            <Input
              id="sponsorship-start"
              type="date"
              {...form.register('startDate', {
                setValueAs: (value: string) => (value === '' ? undefined : value),
              })}
            />
            <FieldError message={errors.startDate?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-reference">Reference</Label>
            <Input
              id="sponsorship-reference"
              placeholder="Optional internal reference"
              {...form.register('reference')}
            />
            <FieldError message={errors.reference?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-notes">Notes</Label>
            <Textarea id="sponsorship-notes" rows={3} {...form.register('notes')} />
            <FieldError message={errors.notes?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !sponsors.length}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Link sponsorship
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EndSponsorshipDialog({
  sponsorship,
  trigger,
}: {
  sponsorship: SponsorshipDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<EndSponsorshipInput>({
    resolver: zodResolver(endSponsorshipSchema),
    defaultValues: { endDate: '', reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ endDate: '', reason: '' });
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (values: EndSponsorshipInput) => endSponsorship(sponsorship.id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sponsorshipsRootKey });
      void queryClient.invalidateQueries({ queryKey: sponsorsRootKey });
      toast.success('Sponsorship ended.');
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
          <DialogTitle>End sponsorship</DialogTitle>
          <DialogDescription>
            End the sponsorship between {sponsorship.sponsor.name} and{' '}
            {sponsorship.child.firstName} {sponsorship.child.lastName}. The record remains in
            history.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-end-date">End date</Label>
            <Input
              id="sponsorship-end-date"
              type="date"
              {...form.register('endDate', {
                setValueAs: (value: string) => (value === '' ? undefined : value),
              })}
            />
            <p className="text-xs text-muted-foreground">
              Leave blank to end the sponsorship today.
            </p>
            <FieldError message={form.formState.errors.endDate?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sponsorship-end-reason">Reason</Label>
            <Textarea id="sponsorship-end-reason" rows={3} {...form.register('reason')} />
            <FieldError message={form.formState.errors.reason?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              End sponsorship
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
