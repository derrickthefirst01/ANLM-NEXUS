import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { changePasswordSchema, type ChangePasswordInput } from '@anlm/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from './auth-context';

export function ChangePasswordForm({ onSuccess }: { onSuccess?: () => void }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const mutation = useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      api.post<{ message: string }>('/auth/change-password', input),
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await mutation.mutateAsync(values);
      toast.success(result.message);
      await logout();
      onSuccess?.();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">Current password</Label>
        <Input
          id="currentPassword"
          type="password"
          autoComplete="current-password"
          {...form.register('currentPassword')}
          aria-invalid={Boolean(errors.currentPassword)}
        />
        {errors.currentPassword ? (
          <p className="text-xs text-destructive" role="alert">
            {errors.currentPassword.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="newPassword">New password</Label>
        <Input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          {...form.register('newPassword')}
          aria-invalid={Boolean(errors.newPassword)}
        />
        {errors.newPassword ? (
          <p className="text-xs text-destructive" role="alert">
            {errors.newPassword.message}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            At least 10 characters, including a letter and a number.
          </p>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Changing your password signs out your other active sessions.
      </p>

      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? <Spinner /> : null}
        Update password
      </Button>
    </form>
  );
}
