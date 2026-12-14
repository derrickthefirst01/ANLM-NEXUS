import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import {
  adminSetPasswordSchema,
  createUserSchema,
  updateUserSchema,
  type AdminSetPasswordInput,
  type BranchDto,
  type CreateUserInput,
  type Permission,
  type RoleDto,
  type UpdateUserInput,
  type UserDto,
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
import { useAuth } from '@/features/auth/auth-context';
import { errorMessage } from '@/lib/api';
import { AccessEditor } from './access-editor';
import {
  createUser,
  deleteUser,
  resetUserPassword,
  updateUser,
  usersRootKey,
} from './users-api';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

function BranchPicker({
  branches,
  selected,
  onChange,
  disabled,
}: {
  branches: BranchDto[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  if (branches.length === 0) {
    return <p className="text-xs text-muted-foreground">No branches are available.</p>;
  }
  return (
    <div className="grid gap-1.5 rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-2">
      {branches.map((branch) => {
        const checked = selected.includes(branch.id);
        return (
          <label key={branch.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border accent-primary"
              checked={checked}
              disabled={disabled}
              onChange={() =>
                onChange(
                  checked
                    ? selected.filter((id) => id !== branch.id)
                    : [...selected, branch.id],
                )
              }
            />
            <span>
              {branch.name} <span className="text-muted-foreground">({branch.code})</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

export function CreateUserDialog({
  roles,
  branches,
  trigger,
}: {
  roles: RoleDto[];
  branches: BranchDto[];
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customize, setCustomize] = useState(false);
  const [selected, setSelected] = useState<Permission[]>([]);

  const form = useForm<z.input<typeof createUserSchema>, unknown, CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      roleKey: 'mentor',
      branchIds: [],
    },
  });

  const roleKey = form.watch('roleKey');
  const branchIds = form.watch('branchIds');
  const role = roles.find((item) => item.key === roleKey);
  const roleRegistration = form.register('roleKey');

  useEffect(() => {
    if (!open) return;
    const initialRole = roles[0];
    form.reset({
      name: '',
      email: '',
      password: '',
      roleKey: initialRole?.key ?? 'mentor',
      branchIds: branches.length === 1 ? [branches[0]!.id] : [],
    });
    setCustomize(false);
    setSelected(initialRole?.permissions ?? []);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const mutation = useMutation({
    mutationFn: (input: CreateUserInput) => createUser(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: usersRootKey });
      toast.success('User created. They must change the password at first sign-in.');
      setOpen(false);
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await mutation.mutateAsync({
        ...values,
        permissions: customize ? selected : undefined,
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
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>
            Create a login account. Super administrators can assign any role; branch
            administrators can assign roles within their own branches.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="user-name">Full name</Label>
              <Input id="user-name" autoComplete="off" {...form.register('name')} />
              <FieldError message={errors.name?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-email">Email</Label>
              <Input
                id="user-email"
                type="email"
                autoComplete="off"
                {...form.register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="user-role">Role</Label>
              <Select
                id="user-role"
                {...roleRegistration}
                onChange={(event) => {
                  roleRegistration.onChange(event);
                  const nextRole = roles.find((item) => item.key === event.target.value);
                  if (nextRole) setSelected([...nextRole.permissions]);
                }}
              >
                {roles.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name}
                  </option>
                ))}
              </Select>
              {role ? (
                <p className="text-xs text-muted-foreground">{role.description}</p>
              ) : null}
              <FieldError message={errors.roleKey?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-password">Temporary password</Label>
              <Input
                id="user-password"
                type="password"
                autoComplete="new-password"
                {...form.register('password')}
              />
              <p className="text-xs text-muted-foreground">
                At least 10 characters with a letter and a number.
              </p>
              <FieldError message={errors.password?.message} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Branches</Label>
            <BranchPicker
              branches={branches}
              selected={branchIds ?? []}
              onChange={(ids) => form.setValue('branchIds', ids, { shouldValidate: true })}
            />
            <p className="text-xs text-muted-foreground">
              Required for branch and mentor roles. Access is always limited to the
              selected branches.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
                checked={customize}
                onChange={(event) => {
                  setCustomize(event.target.checked);
                  if (event.target.checked && role) setSelected([...role.permissions]);
                }}
              />
              Customize this user&apos;s access
            </label>
            {customize && role ? (
              <AccessEditor
                value={selected}
                onChange={setSelected}
                rolePermissions={role.permissions}
                scope={role.scope}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                The role&apos;s default permissions will be used.
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || roles.length === 0}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Create user
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditUserDialog({
  user,
  roles,
  branches,
  trigger,
}: {
  user: UserDto;
  roles: RoleDto[];
  branches: BranchDto[];
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const { user: authUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customize, setCustomize] = useState(false);
  const [selected, setSelected] = useState<Permission[]>([]);
  const isSelf = authUser?.id === user.id;

  const form = useForm<UpdateUserInput>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      name: user.name,
      roleKey: user.role.key,
      branchIds: user.branchIds,
      isActive: user.isActive,
    },
  });

  const roleKey = form.watch('roleKey');
  const branchIds = form.watch('branchIds') ?? [];
  const role = roles.find((item) => item.key === roleKey);
  const roleRegistration = form.register('roleKey');

  useEffect(() => {
    if (!open) return;
    form.reset({
      name: user.name,
      roleKey: user.role.key,
      branchIds: user.branchIds,
      isActive: user.isActive,
    });
    const roleForUser = roles.find((item) => item.key === user.role.key);
    setCustomize(user.permissionOverrides != null);
    setSelected([...(user.permissionOverrides ?? roleForUser?.permissions ?? [])]);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  const mutation = useMutation({
    mutationFn: (input: UpdateUserInput) => updateUser(user.id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: usersRootKey });
      void queryClient.invalidateQueries({ queryKey: ['workers'] });
      toast.success('User updated.');
      setOpen(false);
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await mutation.mutateAsync({
        ...values,
        permissions: customize ? selected : null,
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
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="edit-user-name">Full name</Label>
            <Input id="edit-user-name" autoComplete="off" {...form.register('name')} />
            <FieldError message={errors.name?.message} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-role">Role</Label>
              <Select
                id="edit-user-role"
                disabled={isSelf}
                {...roleRegistration}
                onChange={(event) => {
                  roleRegistration.onChange(event);
                  const nextRole = roles.find((item) => item.key === event.target.value);
                  if (nextRole) setSelected([...nextRole.permissions]);
                }}
              >
                {roles.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name}
                  </option>
                ))}
              </Select>
              {isSelf ? (
                <p className="text-xs text-muted-foreground">
                  You cannot change your own role.
                </p>
              ) : null}
              <FieldError message={errors.roleKey?.message} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <label className="flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-primary"
                  disabled={isSelf}
                  {...form.register('isActive')}
                />
                Active account
              </label>
              {isSelf ? (
                <p className="text-xs text-muted-foreground">
                  You cannot deactivate your own account.
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Branches</Label>
            <BranchPicker
              branches={branches}
              selected={branchIds ?? []}
              onChange={(ids) => form.setValue('branchIds', ids, { shouldValidate: true })}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-border p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
                checked={customize}
                onChange={(event) => {
                  setCustomize(event.target.checked);
                  if (event.target.checked && role) setSelected([...role.permissions]);
                }}
              />
              Customize this user&apos;s access
            </label>
            {customize && role ? (
              <AccessEditor
                value={selected}
                onChange={setSelected}
                rolePermissions={role.permissions}
                scope={role.scope}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                The role&apos;s default permissions will be used. Saving with customization
                off resets any previous custom access.
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteUserDialog({
  user,
  trigger,
}: {
  user: UserDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    if (!open) return;
    setConfirmation('');
    setError(null);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => deleteUser(user.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: usersRootKey });
      toast.success('User account deleted.');
      setOpen(false);
    },
  });

  const matches = confirmation.trim().toLowerCase() === user.email.toLowerCase();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!matches) return;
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
          <DialogTitle>Delete user account</DialogTitle>
          <DialogDescription>
            {user.name} · {user.email}
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive" title="This action cannot be undone">
          The account, its password and all active sign-in sessions are permanently deleted.
          Any worker profile linked to this account is kept, but it will no longer be linked to
          a login.
        </Alert>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="delete-user-confirm">
              Type <span className="font-semibold">{user.email}</span> to confirm
            </Label>
            <Input
              id="delete-user-confirm"
              autoComplete="off"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={!matches || mutation.isPending}
            >
              {mutation.isPending ? <Spinner /> : null}
              Delete account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ResetUserPasswordDialog({
  user,
  trigger,
}: {
  user: UserDto;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<
    z.input<typeof adminSetPasswordSchema>,
    unknown,
    AdminSetPasswordInput
  >({
    resolver: zodResolver(adminSetPasswordSchema),
    defaultValues: { newPassword: '', mustChangePassword: true },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({ newPassword: '', mustChangePassword: true });
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const mutation = useMutation({
    mutationFn: (input: AdminSetPasswordInput) => resetUserPassword(user.id, input),
    onSuccess: () => {
      toast.success('Password reset. Existing sessions were signed out.');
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
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription>
            Set a new password for {user.name}. Their current sessions will be revoked.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="reset-user-password">New password</Label>
            <Input
              id="reset-user-password"
              type="password"
              autoComplete="new-password"
              {...form.register('newPassword')}
            />
            <p className="text-xs text-muted-foreground">
              At least 10 characters with a letter and a number.
            </p>
            <FieldError message={errors.newPassword?.message} />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border accent-primary"
              {...form.register('mustChangePassword')}
            />
            Require a password change at next sign-in
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              Reset password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
