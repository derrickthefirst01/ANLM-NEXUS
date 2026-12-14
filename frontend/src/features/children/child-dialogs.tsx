import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CHILD_SEXES,
  CHILD_SEX_LABELS,
  CHILD_STATUSES,
  CHILD_STATUS_LABELS,
  GUARDIAN_RELATIONSHIPS,
  GUARDIAN_RELATIONSHIP_LABELS,
  archiveChildSchema,
  childStatusChangeSchema,
  deleteChildSchema,
  guardianInputSchema,
  restoreChildSchema,
  transferChildSchema,
  updateChildSchema,
  type DeleteChildInput,
  type ArchiveChildInput,
  type ChildDto,
  type ChildGuardianDto,
  type ChildStatusChangeInput,
  type GuardianInput,
  type RestoreChildInput,
  type TransferChildInput,
  type UpdateChildInput,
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
import {
  archiveChild,
  changeChildStatus,
  childHistoryKey,
  childKey,
  childrenRootKey,
  deleteChild,
  removeGuardian,
  restoreChild,
  transferChild,
  updateChild,
  updateGuardian,
  addGuardian,
} from './children-api';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

function useSaveChild(childId: string) {
  const queryClient = useQueryClient();
  return (updated: ChildDto) => {
    queryClient.setQueryData(childKey(childId), updated);
    void queryClient.invalidateQueries({ queryKey: childrenRootKey });
  };
}

export function EditChildDialog({ child, trigger }: { child: ChildDto; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveChild = useSaveChild(child.id);

  const defaults: UpdateChildInput = {
    officialId: child.officialId,
    firstName: child.firstName,
    lastName: child.lastName,
    otherNames: child.otherNames ?? '',
    sex: child.sex,
    dateOfBirth: child.dateOfBirth,
    estimatedBirthDate: child.estimatedBirthDate,
    registrationDate: child.registrationDate,
    district: child.district ?? '',
    sector: child.sector ?? '',
    cell: child.cell ?? '',
    village: child.village ?? '',
    address: child.address ?? '',
    healthNotes: child.healthNotes ?? '',
    notes: child.notes ?? '',
  };

  const form = useForm<UpdateChildInput>({
    resolver: zodResolver(updateChildSchema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset(defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const mutation = useMutation({
    mutationFn: (values: UpdateChildInput) => updateChild(child.id, values),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success('Child profile updated.');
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
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit child profile</DialogTitle>
          <DialogDescription>
            Changes are recorded in this child’s history with your account.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-officialId">Official child ID</Label>
              <Input id="edit-officialId" {...form.register('officialId')} />
              <FieldError message={errors.officialId?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-registrationDate">Registration date</Label>
              <Input id="edit-registrationDate" type="date" {...form.register('registrationDate')} />
              <FieldError message={errors.registrationDate?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-firstName">First name</Label>
              <Input id="edit-firstName" {...form.register('firstName')} />
              <FieldError message={errors.firstName?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-lastName">Last name</Label>
              <Input id="edit-lastName" {...form.register('lastName')} />
              <FieldError message={errors.lastName?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-otherNames">Other names</Label>
              <Input id="edit-otherNames" {...form.register('otherNames')} />
              <FieldError message={errors.otherNames?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sex">Sex</Label>
              <Select id="edit-sex" {...form.register('sex')}>
                {CHILD_SEXES.map((value) => (
                  <option key={value} value={value}>
                    {CHILD_SEX_LABELS[value]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.sex?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-dateOfBirth">Date of birth</Label>
              <Input id="edit-dateOfBirth" type="date" {...form.register('dateOfBirth')} />
              <FieldError message={errors.dateOfBirth?.message} />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  {...form.register('estimatedBirthDate')}
                />
                Date of birth is estimated
              </label>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-district">District</Label>
              <Input id="edit-district" {...form.register('district')} />
              <FieldError message={errors.district?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sector">Sector</Label>
              <Input id="edit-sector" {...form.register('sector')} />
              <FieldError message={errors.sector?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-cell">Cell</Label>
              <Input id="edit-cell" {...form.register('cell')} />
              <FieldError message={errors.cell?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-village">Village</Label>
              <Input id="edit-village" {...form.register('village')} />
              <FieldError message={errors.village?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-address">Address details</Label>
              <Input id="edit-address" {...form.register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-healthNotes">Health notes (sensitive)</Label>
              <Textarea id="edit-healthNotes" rows={2} {...form.register('healthNotes')} />
              <FieldError message={errors.healthNotes?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-notes">Internal notes</Label>
              <Textarea id="edit-notes" rows={2} {...form.register('notes')} />
              <FieldError message={errors.notes?.message} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Save profile
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TransferChildDialog({ child, trigger }: { child: ChildDto; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const branchesQuery = useBranches();
  const saveChild = useSaveChild(child.id);

  const form = useForm<TransferChildInput>({
    resolver: zodResolver(transferChildSchema),
    defaultValues: { branchId: '', reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ branchId: '', reason: '' });
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (values: TransferChildInput) => transferChild(child.id, values),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success(`Child transferred to ${updated.branch.name}.`);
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
  const options = (branchesQuery.data ?? []).filter(
    (branch) => branch.isActive && branch.id !== child.branch.id,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transfer child</DialogTitle>
          <DialogDescription>
            Move {child.firstName} {child.lastName} from {child.branch.name} to another branch. The
            transfer is recorded in the child’s history.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="transfer-branch">Destination branch</Label>
            <Select
              id="transfer-branch"
              {...form.register('branchId')}
              aria-invalid={Boolean(errors.branchId)}
            >
              <option value="">Select a branch</option>
              {options.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name} ({branch.code})
                </option>
              ))}
            </Select>
            <FieldError message={errors.branchId?.message} />
            {options.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No other active branches are available to your account.
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="transfer-reason">Reason (optional)</Label>
            <Textarea id="transfer-reason" rows={3} {...form.register('reason')} />
            <FieldError message={errors.reason?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || options.length === 0}>
              {mutation.isPending ? <Spinner /> : null}
              Transfer child
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ChangeChildStatusDialog({
  child,
  trigger,
}: {
  child: ChildDto;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveChild = useSaveChild(child.id);

  const form = useForm<ChildStatusChangeInput>({
    resolver: zodResolver(childStatusChangeSchema),
    defaultValues: { status: child.status, reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ status: child.status, reason: '' });
  }, [open, child.status, form]);

  const mutation = useMutation({
    mutationFn: (values: ChildStatusChangeInput) => changeChildStatus(child.id, values),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success(`Status changed to ${CHILD_STATUS_LABELS[updated.status]}.`);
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change status</DialogTitle>
          <DialogDescription>
            A reason is required. Status changes are recorded in the child’s history.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="status-value">New status</Label>
            <Select id="status-value" {...form.register('status')}>
              {CHILD_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {CHILD_STATUS_LABELS[value]}
                </option>
              ))}
            </Select>
            <FieldError message={errors.status?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status-reason">Reason</Label>
            <Textarea
              id="status-reason"
              rows={3}
              placeholder="Why is the status changing?"
              {...form.register('reason')}
            />
            <FieldError message={errors.reason?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Save status
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ArchiveChildDialog({ child, trigger }: { child: ChildDto; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveChild = useSaveChild(child.id);

  const form = useForm<ArchiveChildInput>({
    resolver: zodResolver(archiveChildSchema),
    defaultValues: { reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ reason: '' });
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (values: ArchiveChildInput) => archiveChild(child.id, values),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success('Child record archived.');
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive child record</DialogTitle>
          <DialogDescription>
            Archived records are hidden from the default child list but are not deleted. Authorized
            staff can restore them later.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="archive-reason">Reason</Label>
            <Textarea
              id="archive-reason"
              rows={3}
              placeholder="Why is this record being archived?"
              {...form.register('reason')}
            />
            <FieldError message={errors.reason?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Archive record
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreChildDialog({ child, trigger }: { child: ChildDto; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveChild = useSaveChild(child.id);

  const form = useForm<RestoreChildInput>({
    resolver: zodResolver(restoreChildSchema),
    defaultValues: { reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ reason: '' });
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (values: RestoreChildInput) => restoreChild(child.id, values),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success('Child record restored.');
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
          <DialogTitle>Restore child record</DialogTitle>
          <DialogDescription>
            This record will return to the active child list and become editable again.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="restore-reason">Reason (optional)</Label>
            <Textarea id="restore-reason" rows={2} {...form.register('reason')} />
            <FieldError message={form.formState.errors.reason?.message} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Restore record
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteChildDialog({ child, trigger }: { child: ChildDto; trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<DeleteChildInput>({
    resolver: zodResolver(deleteChildSchema),
    defaultValues: { confirmOfficialId: '', reason: '' },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({ confirmOfficialId: '', reason: '' });
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (values: DeleteChildInput) => deleteChild(child.id, values),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: childKey(child.id) });
      queryClient.removeQueries({ queryKey: childHistoryKey(child.id) });
      void queryClient.invalidateQueries({ queryKey: childrenRootKey });
      toast.success('Student record deleted.');
      setOpen(false);
      navigate('/children');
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete student record</DialogTitle>
          <DialogDescription>
            {child.firstName} {child.lastName} · {child.officialId}
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive" title="This action cannot be undone">
          The student record is permanently deleted together with guardians, history,
          attendance, academic records, sponsorships, assignments and uploaded documents.
          To keep the record for later, archive it instead.
        </Alert>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="delete-child-confirm">
              Type <span className="font-semibold">{child.officialId}</span> to confirm
            </Label>
            <Input
              id="delete-child-confirm"
              autoComplete="off"
              {...form.register('confirmOfficialId')}
            />
            <FieldError message={errors.confirmOfficialId?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="delete-child-reason">Reason</Label>
            <Textarea
              id="delete-child-reason"
              rows={3}
              placeholder="Why is this student record being deleted?"
              {...form.register('reason')}
            />
            <FieldError message={errors.reason?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Delete student
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GuardianDialog({
  child,
  guardian,
  trigger,
}: {
  child: ChildDto;
  guardian?: ChildGuardianDto;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveChild = useSaveChild(child.id);
  const editing = Boolean(guardian);

  const defaults: GuardianInput = {
    name: guardian?.name ?? '',
    relationship: guardian?.relationship ?? 'mother',
    phone: guardian?.phone ?? '',
    altPhone: guardian?.altPhone ?? '',
    email: guardian?.email ?? '',
    nationalId: guardian?.nationalId ?? '',
    occupation: guardian?.occupation ?? '',
    address: guardian?.address ?? '',
    isPrimary: guardian?.isPrimary ?? child.guardians.length === 0,
    notes: guardian?.notes ?? '',
  };

  const form = useForm<GuardianInput>({
    resolver: zodResolver(guardianInputSchema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset(defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const mutation = useMutation({
    mutationFn: (values: GuardianInput) =>
      guardian ? updateGuardian(child.id, guardian.id, values) : addGuardian(child.id, values),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success(editing ? 'Guardian updated.' : 'Guardian added.');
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
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit guardian' : 'Add guardian'}</DialogTitle>
          <DialogDescription>
            Guardian contact details are used for care and follow-up.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="guardian-name">Name</Label>
              <Input id="guardian-name" {...form.register('name')} />
              <FieldError message={errors.name?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guardian-relationship">Relationship</Label>
              <Select id="guardian-relationship" {...form.register('relationship')}>
                {GUARDIAN_RELATIONSHIPS.map((value) => (
                  <option key={value} value={value}>
                    {GUARDIAN_RELATIONSHIP_LABELS[value]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.relationship?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guardian-phone">Phone</Label>
              <Input id="guardian-phone" inputMode="tel" {...form.register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guardian-altPhone">Alternative phone</Label>
              <Input id="guardian-altPhone" inputMode="tel" {...form.register('altPhone')} />
              <FieldError message={errors.altPhone?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guardian-email">Email</Label>
              <Input id="guardian-email" type="email" {...form.register('email')} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guardian-nationalId">National ID</Label>
              <Input id="guardian-nationalId" inputMode="numeric" {...form.register('nationalId')} />
              <FieldError message={errors.nationalId?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guardian-occupation">Occupation</Label>
              <Input id="guardian-occupation" {...form.register('occupation')} />
              <FieldError message={errors.occupation?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="guardian-address">Address</Label>
              <Input id="guardian-address" {...form.register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="guardian-notes">Notes</Label>
              <Textarea id="guardian-notes" rows={2} {...form.register('notes')} />
              <FieldError message={errors.notes?.message} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" {...form.register('isPrimary')} />
            Primary guardian
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              {editing ? 'Save guardian' : 'Add guardian'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RemoveGuardianDialog({
  childId,
  guardian,
  trigger,
}: {
  childId: string;
  guardian: ChildGuardianDto;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveChild = useSaveChild(childId);

  const mutation = useMutation({
    mutationFn: () => removeGuardian(childId, guardian.id),
    onSuccess: (updated) => {
      saveChild(updated);
      toast.success('Guardian removed.');
      setOpen(false);
    },
  });

  const onConfirm = async () => {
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove guardian</DialogTitle>
          <DialogDescription>
            Remove {guardian.name} from this child’s guardian contacts? This action is recorded in
            the child’s history. The last guardian cannot be removed.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => void onConfirm()}
          >
            {mutation.isPending ? <Spinner /> : null}
            Remove guardian
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
