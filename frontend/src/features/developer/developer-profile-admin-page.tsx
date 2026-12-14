import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AVATAR_ALLOWED_MIME,
  AVATAR_MAX_BYTES,
  updateDeveloperProfileSchema,
  type DeveloperProfileDto,
  type UpdateDeveloperProfileInput,
} from '@anlm/shared';
import { Camera, ExternalLink, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { api, errorMessage } from '@/lib/api';
import { initials } from '@/lib/format';
import {
  DEFAULT_DEVELOPER_PROFILE,
  DEVELOPER_QUERY_KEY,
  developerPhotoUrl,
  useDeveloperProfile,
} from './developer-api';

const formSchema = updateDeveloperProfileSchema
  .omit({
    team: true,
    portfolio: true,
    serviceGroups: true,
    process: true,
    whyUs: true,
    whatsappNumbers: true,
    additionalPhones: true,
    additionalEmails: true,
  })
  .extend({
    teamText: z.string().max(6000, 'Keep the team list concise'),
    portfolioText: z.string().max(8000, 'Keep the portfolio concise'),
    serviceGroupsText: z.string().max(8000, 'Keep the service list concise'),
    processText: z.string().max(3000, 'Keep the process concise'),
    whyUsText: z.string().max(3000, 'Keep the highlights concise'),
    whatsappNumbersText: z.string().max(500, 'List up to 5 numbers'),
    additionalPhonesText: z.string().max(500, 'List up to 5 numbers'),
    additionalEmailsText: z.string().max(1000, 'List up to 5 emails'),
  });
type FormValues = z.infer<typeof formSchema>;

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseTeam(text: string) {
  return splitLines(text).map((line) => {
    const [name = '', role = '', summary = '', focus = ''] = line.split('|').map((part) => part.trim());
    return {
      name,
      role,
      summary,
      focus: focus
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    };
  });
}

function parsePortfolio(text: string) {
  return splitLines(text).map((line) => {
    const separator = line.indexOf('|');
    if (separator === -1) return { title: line, description: '' };
    return { title: line.slice(0, separator).trim(), description: line.slice(separator + 1).trim() };
  });
}

function parseServiceGroups(text: string) {
  return splitLines(text).map((line) => {
    const separator = line.indexOf(':');
    if (separator === -1) return { title: line, items: [] as string[] };
    return {
      title: line.slice(0, separator).trim(),
      items: line
        .slice(separator + 1)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    };
  });
}

function toFormValues(profile: DeveloperProfileDto): FormValues {
  return {
    name: profile.name,
    role: profile.role,
    company: profile.company,
    tagline: profile.tagline,
    bio: profile.bio,
    email: profile.email,
    phone: profile.phone,
    whatsapp: profile.whatsapp,
    location: profile.location,
    website: profile.website,
    teamText: profile.team
      .map((member) => [member.name, member.role, member.summary, member.focus.join(', ')].join(' | '))
      .join('\n'),
    portfolioText: profile.portfolio
      .map((item) => [item.title, item.description].join(' | '))
      .join('\n'),
    serviceGroupsText: profile.serviceGroups
      .map((group) => `${group.title}: ${group.items.join(', ')}`)
      .join('\n'),
    processText: profile.process.join('\n'),
    whyUsText: profile.whyUs.join('\n'),
    whatsappNumbersText: profile.whatsappNumbers.join('\n'),
    additionalPhonesText: profile.additionalPhones.join('\n'),
    additionalEmailsText: profile.additionalEmails.join('\n'),
  };
}

function buildPayload(values: FormValues): UpdateDeveloperProfileInput {
  const {
    teamText,
    portfolioText,
    serviceGroupsText,
    processText,
    whyUsText,
    whatsappNumbersText,
    additionalPhonesText,
    additionalEmailsText,
    ...rest
  } = values;

  return {
    ...rest,
    team: parseTeam(teamText),
    portfolio: parsePortfolio(portfolioText),
    serviceGroups: parseServiceGroups(serviceGroupsText),
    process: splitLines(processText),
    whyUs: splitLines(whyUsText),
    whatsappNumbers: splitLines(whatsappNumbersText),
    additionalPhones: splitLines(additionalPhonesText),
    additionalEmails: splitLines(additionalEmailsText),
  };
}

export function DeveloperProfileAdminPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data, isLoading } = useDeveloperProfile();
  const profile = data ?? DEFAULT_DEVELOPER_PROFILE;
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const isSuperAdmin = user?.role.key === 'super_admin';

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: toFormValues(DEFAULT_DEVELOPER_PROFILE),
  });

  useEffect(() => {
    if (data) form.reset(toFormValues(data));
  }, [data, form]);

  const save = useMutation({
    mutationFn: (payload: UpdateDeveloperProfileInput) =>
      api.put<{ profile: DeveloperProfileDto }>('/developer/profile', payload),
    onSuccess: ({ profile: updated }) => {
      queryClient.setQueryData(DEVELOPER_QUERY_KEY, updated);
      form.reset(toFormValues(updated));
      toast.success('Company page updated', {
        description: 'The public page, footer credit and download page now show the latest details.',
      });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const uploadPhoto = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return api.post<{ profile: DeveloperProfileDto }>('/developer/avatar', formData);
    },
    onSuccess: ({ profile: updated }) => {
      queryClient.setQueryData(DEVELOPER_QUERY_KEY, updated);
      toast.success('Developer photo updated', {
        description: 'Your new photo appears on the public developer page.',
      });
    },
    onError: (err) => toast.error('Could not upload photo', { description: errorMessage(err) }),
  });

  const removePhoto = useMutation({
    mutationFn: () => api.delete<{ profile: DeveloperProfileDto }>('/developer/avatar'),
    onSuccess: ({ profile: updated }) => {
      queryClient.setQueryData(DEVELOPER_QUERY_KEY, updated);
      toast.success('Developer photo removed', {
        description: 'The default portrait will be shown until a new photo is uploaded.',
      });
    },
    onError: (err) => toast.error('Could not remove photo', { description: errorMessage(err) }),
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

  if (!isSuperAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Company profile"
          description="The public company page and footer credit."
        />
        <Alert variant="warning" title="Super administrator access required">
          Only the super administrator can edit the public developer profile.
        </Alert>
      </div>
    );
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    const team = parseTeam(values.teamText);
    if (team.some((member) => !member.name || !member.role)) {
      setError('Each team line needs a name and a role, separated by "|".');
      return;
    }
    const groups = parseServiceGroups(values.serviceGroupsText);
    if (groups.some((group) => group.items.length === 0)) {
      setError('Each service line needs a category followed by ":" and at least one service.');
      return;
    }
    try {
      await save.mutateAsync(buildPayload(values));
    } catch {
      // onError surfaces the message.
    }
  });

  const errors = form.formState.errors;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company profile"
        description="This profile powers the public /developer company page, the footer credit and the download page."
      />

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Card className="h-fit">
            <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
              <div className="relative">
                <Avatar className="h-24 w-24 shadow-sm ring-4 ring-background">
                  <AvatarImage
                    src={developerPhotoUrl(profile)}
                    alt={`${profile.name} portrait`}
                    className="object-cover"
                  />
                  <AvatarFallback className="text-2xl">{initials(profile.name)}</AvatarFallback>
                </Avatar>
                {uploadPhoto.isPending ? (
                  <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white">
                    <Spinner />
                  </span>
                ) : null}
              </div>
              <div>
                <p className="text-sm font-semibold text-brand">{profile.name}</p>
                <p className="text-xs text-muted-foreground">{profile.company}</p>
              </div>
              {!profile.hasAvatar && !isLoading ? (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Showing the default portrait. Upload your real photo to personalise the page.
                </p>
              ) : null}
              <input
                ref={photoInputRef}
                type="file"
                accept={AVATAR_ALLOWED_MIME.join(',')}
                className="sr-only"
                aria-label="Upload developer photo"
                onChange={handlePhotoSelected}
              />
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadPhoto.isPending}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Upload photo
                </Button>
                {profile.hasAvatar ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removePhoto.mutate()}
                    disabled={removePhoto.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Public link</CardTitle>
              <CardDescription>
                Share this page with anyone who wants to book the company.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <a
                href="/developer"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-maroon hover:underline"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Open /developer preview
              </a>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Public details</CardTitle>
            <CardDescription>
              Everything here is shown on the company page. Contact details are published
              intentionally so clients can book the team directly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="dev-name">Founder name</Label>
                  <Input id="dev-name" {...form.register('name')} aria-invalid={Boolean(errors.name)} />
                  {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dev-company">Company name</Label>
                  <Input
                    id="dev-company"
                    {...form.register('company')}
                    aria-invalid={Boolean(errors.company)}
                  />
                  {errors.company ? (
                    <p className="text-xs text-destructive">{errors.company.message}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-role">Title / role</Label>
                <Input id="dev-role" {...form.register('role')} aria-invalid={Boolean(errors.role)} />
                {errors.role ? <p className="text-xs text-destructive">{errors.role.message}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-tagline">Tagline</Label>
                <Input id="dev-tagline" {...form.register('tagline')} />
                {errors.tagline ? (
                  <p className="text-xs text-destructive">{errors.tagline.message}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="dev-email">Primary email</Label>
                  <Input
                    id="dev-email"
                    type="email"
                    {...form.register('email')}
                    aria-invalid={Boolean(errors.email)}
                  />
                  {errors.email ? (
                    <p className="text-xs text-destructive">{errors.email.message}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dev-phone">Primary phone</Label>
                  <Input
                    id="dev-phone"
                    {...form.register('phone')}
                    aria-invalid={Boolean(errors.phone)}
                  />
                  {errors.phone ? (
                    <p className="text-xs text-destructive">{errors.phone.message}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dev-whatsapp">Primary WhatsApp</Label>
                  <Input
                    id="dev-whatsapp"
                    {...form.register('whatsapp')}
                    aria-invalid={Boolean(errors.whatsapp)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    International format, for example 250723142765.
                  </p>
                  {errors.whatsapp ? (
                    <p className="text-xs text-destructive">{errors.whatsapp.message}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dev-location">Location</Label>
                  <Input id="dev-location" {...form.register('location')} />
                  {errors.location ? (
                    <p className="text-xs text-destructive">{errors.location.message}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-website">Website (optional)</Label>
                <Input
                  id="dev-website"
                  placeholder="https://"
                  {...form.register('website')}
                  aria-invalid={Boolean(errors.website)}
                />
                {errors.website ? (
                  <p className="text-xs text-destructive">{errors.website.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-bio">About the company</Label>
                <Textarea id="dev-bio" rows={5} {...form.register('bio')} />
                {errors.bio ? <p className="text-xs text-destructive">{errors.bio.message}</p> : null}
              </div>

              <div className="rounded-lg border border-border bg-canvas/60 p-4">
                <p className="text-sm font-semibold text-brand">Team, portfolio and services</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  One entry per line. Keep the separators exactly as shown so the public page parses
                  the lists correctly.
                </p>

                <div className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="dev-team">Team — Name | Role | Summary | skill, skill</Label>
                    <Textarea
                      id="dev-team"
                      rows={5}
                      placeholder="Derrick | Full-Stack Developer | Builds complete systems | Frontend, Backend"
                      {...form.register('teamText')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="dev-portfolio">Portfolio — Project | Description</Label>
                    <Textarea
                      id="dev-portfolio"
                      rows={6}
                      placeholder="Global Scorex | A global sports platform for scores and fixtures"
                      {...form.register('portfolioText')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="dev-service-groups">Service areas — Category: service, service, service</Label>
                    <Textarea
                      id="dev-service-groups"
                      rows={5}
                      placeholder="Software & Technology: Web development, Dashboards, APIs"
                      {...form.register('serviceGroupsText')}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="dev-process">Process steps (one per line)</Label>
                      <Textarea id="dev-process" rows={4} {...form.register('processText')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dev-why">Why work with us (one per line)</Label>
                      <Textarea id="dev-why" rows={4} {...form.register('whyUsText')} />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="dev-whatsapps">More WhatsApp numbers</Label>
                      <Textarea id="dev-whatsapps" rows={3} {...form.register('whatsappNumbersText')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dev-phones">More phone numbers</Label>
                      <Textarea id="dev-phones" rows={3} {...form.register('additionalPhonesText')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dev-emails">More emails</Label>
                      <Textarea id="dev-emails" rows={3} {...form.register('additionalEmailsText')} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="submit" variant="maroon" disabled={save.isPending || isLoading}>
                  {save.isPending ? <Spinner /> : null}
                  {save.isPending ? 'Saving...' : 'Save company page'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
