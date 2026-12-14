import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  createBranchSchema,
  updateOrganizationSchema,
  type BranchDto,
  type CreateBranchInput,
  type OrganizationDto,
  type UpdateOrganizationInput,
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { api, errorMessage } from '@/lib/api';
import { BRANCHES_QUERY_KEY } from './use-branches';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function EditOrganizationDialog({
  organization,
  trigger,
}: {
  organization: OrganizationDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<UpdateOrganizationInput>({
    resolver: zodResolver(updateOrganizationSchema),
    defaultValues: {
      name: organization.name,
      shortName: organization.shortName,
      email: organization.email ?? '',
      phone: organization.phone ?? '',
      website: organization.website ?? '',
      address: organization.address ?? '',
      country: organization.country ?? 'Rwanda',
      timezone: organization.timezone,
    },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({
      name: organization.name,
      shortName: organization.shortName,
      email: organization.email ?? '',
      phone: organization.phone ?? '',
      website: organization.website ?? '',
      address: organization.address ?? '',
      country: organization.country ?? 'Rwanda',
      timezone: organization.timezone,
    });
  }, [open, organization, form]);

  const mutation = useMutation({
    mutationFn: async (input: UpdateOrganizationInput) => {
      const result = await api.patch<{ organization: OrganizationDto }>(
        '/organization',
        input,
      );
      return result.organization;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['organization'], updated);
      toast.success('Organization settings saved.');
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
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit organization</DialogTitle>
          <DialogDescription>
            These details appear across the workspace and in exported reports.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="org-name">Organization name</Label>
              <Input id="org-name" {...form.register('name')} />
              <FieldError message={errors.name?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-short">Short name</Label>
              <Input id="org-short" {...form.register('shortName')} />
              <FieldError message={errors.shortName?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-country">Country</Label>
              <Input id="org-country" {...form.register('country')} />
              <FieldError message={errors.country?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-email">Email</Label>
              <Input id="org-email" type="email" {...form.register('email')} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-phone">Phone</Label>
              <Input id="org-phone" {...form.register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="org-website">Website</Label>
              <Input id="org-website" placeholder="https://" {...form.register('website')} />
              <FieldError message={errors.website?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="org-address">Address</Label>
              <Textarea id="org-address" rows={2} {...form.register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="org-timezone">Time zone</Label>
              <Input id="org-timezone" placeholder="Africa/Kigali" {...form.register('timezone')} />
              <FieldError message={errors.timezone?.message} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BranchDialog({ branch, trigger }: { branch?: BranchDto; trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = Boolean(branch);

  const form = useForm<CreateBranchInput>({
    resolver: zodResolver(createBranchSchema),
    defaultValues: {
      name: branch?.name ?? '',
      code: branch?.code ?? '',
      address: branch?.address ?? '',
      phone: branch?.phone ?? '',
      email: branch?.email ?? '',
      timezone: branch?.timezone ?? 'Africa/Kigali',
      isActive: branch?.isActive ?? true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setError(null);
    form.reset({
      name: branch?.name ?? '',
      code: branch?.code ?? '',
      address: branch?.address ?? '',
      phone: branch?.phone ?? '',
      email: branch?.email ?? '',
      timezone: branch?.timezone ?? 'Africa/Kigali',
      isActive: branch?.isActive ?? true,
    });
  }, [open, branch, form]);

  const mutation = useMutation({
    mutationFn: async (input: CreateBranchInput) => {
      if (branch) {
        const result = await api.patch<{ branch: BranchDto }>(`/branches/${branch.id}`, {
          name: input.name,
          address: input.address,
          phone: input.phone,
          email: input.email,
          timezone: input.timezone,
          isActive: input.isActive,
        });
        return result.branch;
      }
      const result = await api.post<{ branch: BranchDto }>('/branches', input);
      return result.branch;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BRANCHES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['children'] });
      toast.success(editing ? 'Branch updated.' : 'Branch created.');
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
          <DialogTitle>{editing ? 'Edit branch' : 'Add branch'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Update this branch’s contact details or operational status.'
              : 'Create an operational location for this organization.'}
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="branch-name">Branch name</Label>
              <Input id="branch-name" {...form.register('name')} />
              <FieldError message={errors.name?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="branch-code">Branch code</Label>
              <Input
                id="branch-code"
                placeholder="BUG"
                disabled={editing}
                {...form.register('code')}
              />
              <FieldError message={errors.code?.message} />
              {editing ? (
                <p className="text-xs text-muted-foreground">
                  Branch codes are permanent and used by imports.
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="branch-timezone">Time zone</Label>
              <Input id="branch-timezone" {...form.register('timezone')} />
              <FieldError message={errors.timezone?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="branch-phone">Phone</Label>
              <Input id="branch-phone" {...form.register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="branch-email">Email</Label>
              <Input id="branch-email" type="email" {...form.register('email')} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="branch-address">Address</Label>
              <Input id="branch-address" {...form.register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" {...form.register('isActive')} />
            Active branch (accepts new child registrations)
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              {editing ? 'Save changes' : 'Create branch'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
