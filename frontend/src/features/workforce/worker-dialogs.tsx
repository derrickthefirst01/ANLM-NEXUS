import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
  WORKER_STATUSES,
  WORKER_STATUS_LABELS,
  workerAccountSchema,
  workerInputSchema,
  type Permission,
  type RoleDto,
  type WorkerAccountInput,
  type WorkerDto,
  type WorkerInput,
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
import { AccessEditor } from '@/features/administration/access-editor';
import { useAuth } from '@/features/auth/auth-context';
import { useBranches } from '@/features/organization/use-branches';
import { errorMessage } from '@/lib/api';
import {
  createWorker,
  createWorkerAccount,
  fetchRoles,
  updateWorker,
  workersRootKey,
} from './workers-api';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

function defaultsFor(worker?: WorkerDto): WorkerInput {
  return {
    employeeCode: worker?.employeeCode ?? '',
    firstName: worker?.firstName ?? '',
    lastName: worker?.lastName ?? '',
    branchId: worker?.branch.id ?? '',
    phone: worker?.phone ?? '',
    email: worker?.email ?? '',
    jobTitle: worker?.jobTitle ?? '',
    employmentType: worker?.employmentType ?? 'full_time',
    startDate: worker?.startDate ?? '',
    status: worker?.status ?? 'active',
    notes: worker?.notes ?? '',
  };
}

export function WorkerDialog({
  worker,
  trigger,
}: {
  worker?: WorkerDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const branchesQuery = useBranches(true);
  const defaults = defaultsFor(worker);

  const form = useForm<WorkerInput>({
    resolver: zodResolver(workerInputSchema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    const next = defaultsFor(worker);
    form.reset(next);
    if (!worker && !next.branchId && branchesQuery.data?.length === 1) {
      form.setValue('branchId', branchesQuery.data[0]!.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, worker, form, branchesQuery.data]);

  const mutation = useMutation({
    mutationFn: (values: WorkerInput) =>
      worker ? updateWorker(worker.id, values) : createWorker(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workersRootKey });
      toast.success(worker ? 'Worker updated.' : 'Worker registered.');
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
          <DialogTitle>{worker ? 'Edit worker' : 'Register worker'}</DialogTitle>
          <DialogDescription>
            Worker records hold employment details. A login account can be added separately.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="worker-code">Employee code</Label>
              <Input id="worker-code" {...form.register('employeeCode')} />
              <FieldError message={errors.employeeCode?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-branch">Branch</Label>
              <Select id="worker-branch" {...form.register('branchId')}>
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
              <Label htmlFor="worker-first">First name</Label>
              <Input id="worker-first" {...form.register('firstName')} />
              <FieldError message={errors.firstName?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-last">Last name</Label>
              <Input id="worker-last" {...form.register('lastName')} />
              <FieldError message={errors.lastName?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-job">Job title</Label>
              <Input id="worker-job" {...form.register('jobTitle')} />
              <FieldError message={errors.jobTitle?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-employment">Employment type</Label>
              <Select id="worker-employment" {...form.register('employmentType')}>
                {EMPLOYMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {EMPLOYMENT_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.employmentType?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-email">Email</Label>
              <Input id="worker-email" type="email" {...form.register('email')} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-phone">Phone</Label>
              <Input id="worker-phone" {...form.register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-start">Start date</Label>
              <Input
                id="worker-start"
                type="date"
                {...form.register('startDate', {
                  setValueAs: (value: string) => (value === '' ? undefined : value),
                })}
              />
              <FieldError message={errors.startDate?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker-status">Status</Label>
              <Select id="worker-status" {...form.register('status')}>
                {WORKER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {WORKER_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.status?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="worker-notes">Notes</Label>
              <Textarea id="worker-notes" rows={3} {...form.register('notes')} />
              <FieldError message={errors.notes?.message} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              {worker ? 'Save changes' : 'Register worker'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WorkerAccountDialog({
  worker,
  trigger,
}: {
  worker: WorkerDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const { can, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customize, setCustomize] = useState(false);
  const [permissions, setPermissions] = useState<Permission[]>([]);

  const rolesQuery = useQuery({
    queryKey: ['roles', 'assignable'],
    queryFn: fetchRoles,
    enabled: open && can('roles:read'),
  });

  const assignableRoles: RoleDto[] = (rolesQuery.data ?? []).filter((role) => {
    if (role.scope === 'organization' && user?.role.scope !== 'organization') return false;
    return role.permissions.every((permission) => can(permission));
  });
  const roleOptions =
    assignableRoles.length > 0
      ? assignableRoles
      : [{ key: 'mentor', name: 'Mentor / Child Worker' } as Pick<RoleDto, 'key' | 'name'>];

  const form = useForm<WorkerAccountInput>({
    resolver: zodResolver(workerAccountSchema),
    defaultValues: { email: worker.email ?? '', password: '', roleKey: 'mentor' },
  });

  const roleKey = form.watch('roleKey');
  const roleRegistration = form.register('roleKey');
  const allRoles = rolesQuery.data ?? [];
  const selectedRole = assignableRoles.some((role) => role.key === roleKey)
    ? allRoles.find((role) => role.key === roleKey)
    : undefined;
  const canCustomize = can('roles:read') && Boolean(selectedRole);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCustomize(false);
    form.reset({ email: worker.email ?? '', password: '', roleKey: 'mentor' });
    const defaultRole = allRoles.find((role) => role.key === 'mentor');
    setPermissions(defaultRole ? [...defaultRole.permissions] : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, worker, form]);

  const mutation = useMutation({
    mutationFn: (values: WorkerAccountInput) => createWorkerAccount(worker.id, values),
    onSuccess: (updated) => {
      queryClient.setQueryData(['workers', 'detail', worker.id], updated);
      void queryClient.invalidateQueries({ queryKey: workersRootKey });
      toast.success('Login account created. The worker must change the password at first sign-in.');
      setOpen(false);
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await mutation.mutateAsync({
        ...values,
        ...(customize ? { permissions } : {}),
      });
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create login account</DialogTitle>
          <DialogDescription>
            {worker.firstName} {worker.lastName} will receive a login scoped to {worker.branch.name}.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="account-email">Email</Label>
            <Input id="account-email" type="email" autoComplete="off" {...form.register('email')} />
            <FieldError message={errors.email?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="account-role">Role</Label>
            <Select
              id="account-role"
              {...roleRegistration}
              onChange={(event) => {
                roleRegistration.onChange(event);
                const nextRole = allRoles.find((role) => role.key === event.target.value);
                if (nextRole) setPermissions([...nextRole.permissions]);
              }}
            >
              {roleOptions.map((role) => (
                <option key={role.key} value={role.key}>
                  {role.name}
                </option>
              ))}
            </Select>
            <FieldError message={errors.roleKey?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="account-password">Temporary password</Label>
            <Input
              id="account-password"
              type="password"
              autoComplete="new-password"
              {...form.register('password')}
            />
            <p className="text-xs text-muted-foreground">
              At least 10 characters with a letter and a number. The worker must change it after
              signing in.
            </p>
            <FieldError message={errors.password?.message} />
          </div>

          {canCustomize && selectedRole ? (
            <div className="space-y-3 rounded-xl border border-border p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-primary"
                  checked={customize}
                  onChange={(event) => {
                    setCustomize(event.target.checked);
                    if (event.target.checked) {
                      setPermissions([...selectedRole.permissions]);
                    }
                  }}
                />
                Customize this account&apos;s access
              </label>
              {customize ? (
                <AccessEditor
                  value={permissions}
                  onChange={setPermissions}
                  rolePermissions={selectedRole.permissions}
                  scope={selectedRole.scope}
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  The role&apos;s default permissions will be used.
                </p>
              )}
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Create account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
