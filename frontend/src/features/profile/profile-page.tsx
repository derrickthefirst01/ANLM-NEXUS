import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import {
  AVATAR_ALLOWED_MIME,
  AVATAR_MAX_BYTES,
  profileUpdateSchema,
  type AuthUserDto,
  type ProfileUpdateInput,
} from '@anlm/shared';
import { Camera, Trash2 } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { ChangePasswordForm } from '@/features/auth/change-password-form';
import { useAuth } from '@/features/auth/auth-context';
import { InstallAppCard } from '@/features/pwa/install-app';
import { api, errorMessage } from '@/lib/api';
import { avatarUrl } from '@/lib/avatar';
import { initials } from '@/lib/format';
import { ME_QUERY_KEY } from '@/features/auth/auth-context';
import { useQueryClient } from '@tanstack/react-query';

export function ProfilePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: { name: user?.name ?? '' },
  });

  const mutation = useMutation({
    mutationFn: (input: ProfileUpdateInput) =>
      api.patch<{ user: AuthUserDto }>('/auth/me', input),
    onSuccess: (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      toast.success('Profile updated', { description: 'Your details were saved successfully.' });
    },
  });

  const uploadPhoto = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return api.post<{ user: AuthUserDto }>('/auth/me/avatar', formData);
    },
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(ME_QUERY_KEY, updated);
      toast.success('Profile photo updated', {
        description: 'Your new photo now appears in the top bar and on your profile.',
      });
    },
    onError: (err) => {
      toast.error('Could not upload photo', { description: errorMessage(err) });
    },
  });

  const removePhoto = useMutation({
    mutationFn: () => api.delete<{ user: AuthUserDto }>('/auth/me/avatar'),
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(ME_QUERY_KEY, updated);
      toast.success('Profile photo removed', {
        description: 'Your initials are shown again across the app.',
      });
    },
    onError: (err) => {
      toast.error('Could not remove photo', { description: errorMessage(err) });
    },
  });

  const handlePhotoSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!(AVATAR_ALLOWED_MIME as readonly string[]).includes(file.type)) {
      toast.error('Unsupported file type', { description: 'Choose a JPEG, PNG or WebP image.' });
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      toast.error('Photo is too large', { description: 'Choose an image smaller than 4 MB.' });
      return;
    }
    uploadPhoto.mutate(file);
  };

  if (!user) return null;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My profile"
        description="Your account details and security settings."
      />

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card className="h-fit">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="relative">
              <Avatar className="h-20 w-20 shadow-sm ring-4 ring-background">
                {user.hasAvatar ? (
                  <AvatarImage
                    src={avatarUrl(user) ?? undefined}
                    alt={`${user.name} profile photo`}
                  />
                ) : null}
                <AvatarFallback className="text-xl">{initials(user.name)}</AvatarFallback>
              </Avatar>
              {uploadPhoto.isPending ? (
                <div className="absolute inset-0 grid place-items-center rounded-full bg-brand-deep/55">
                  <Spinner className="text-white" />
                </div>
              ) : null}
            </div>
            <div>
              <p className="text-lg font-semibold">{user.name}</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploadPhoto.isPending}
                onClick={() => photoInputRef.current?.click()}
              >
                <Camera />
                {user.hasAvatar ? 'Change photo' : 'Upload photo'}
              </Button>
              {user.hasAvatar ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-red-50 hover:text-destructive"
                  disabled={removePhoto.isPending}
                  onClick={() => removePhoto.mutate()}
                >
                  <Trash2 />
                  Remove
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">JPEG, PNG or WebP · up to 4 MB</p>
            <input
              ref={photoInputRef}
              type="file"
              accept={AVATAR_ALLOWED_MIME.join(',')}
              aria-label="Upload profile photo"
              className="sr-only"
              onChange={handlePhotoSelected}
            />
            <Badge variant="maroon">{user.role.name}</Badge>
            <Separator />
            <dl className="w-full space-y-2.5 text-left text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted-foreground">Organization</dt>
                <dd className="text-right font-medium">{user.organization.name}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted-foreground">Data scope</dt>
                <dd className="text-right font-medium capitalize">{user.role.scope}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted-foreground">Branches</dt>
                <dd className="text-right font-medium">{user.branchIds.length}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted-foreground">Permissions</dt>
                <dd className="text-right font-medium">{user.role.permissions.length}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Personal details</CardTitle>
              <CardDescription>Update the name shown to other staff members.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmit} className="space-y-4" noValidate>
                {error ? <Alert variant="destructive">{error}</Alert> : null}

                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    autoComplete="name"
                    {...form.register('name')}
                    aria-invalid={Boolean(form.formState.errors.name)}
                  />
                  {form.formState.errors.name ? (
                    <p className="text-xs text-destructive" role="alert">
                      {form.formState.errors.name.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-email">Email address</Label>
                  <Input id="profile-email" value={user.email} readOnly disabled />
                  <p className="text-xs text-muted-foreground">
                    Email changes are handled by an administrator.
                  </p>
                </div>

                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? <Spinner /> : null}
                  Save changes
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Change your password. Other sessions will be signed out.</CardDescription>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>

          <InstallAppCard />
        </div>
      </div>
    </div>
  );
}
