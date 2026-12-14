import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Save, Trash2, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFieldArray, useForm, type FieldErrors } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CHILD_SEXES,
  CHILD_SEX_LABELS,
  GUARDIAN_RELATIONSHIPS,
  GUARDIAN_RELATIONSHIP_LABELS,
  createChildSchema,
  type CreateChildInput,
  type GuardianInput,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { useBranches } from '@/features/organization/use-branches';
import { errorMessage } from '@/lib/api';
import { childrenRootKey, createChild } from './children-api';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyGuardian(isPrimary: boolean): GuardianInput {
  return {
    name: '',
    relationship: 'mother',
    phone: '',
    altPhone: '',
    email: '',
    nationalId: '',
    occupation: '',
    address: '',
    isPrimary,
    notes: '',
  };
}

export function ChildRegisterPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const branchesQuery = useBranches(can('branches:read'));
  const [error, setError] = useState<string | null>(null);

  const form = useForm<CreateChildInput>({
    resolver: zodResolver(createChildSchema),
    defaultValues: {
      officialId: '',
      firstName: '',
      lastName: '',
      otherNames: '',
      sex: undefined,
      dateOfBirth: '',
      estimatedBirthDate: false,
      branchId: '',
      registrationDate: todayDateOnly(),
      district: '',
      sector: '',
      cell: '',
      village: '',
      address: '',
      healthNotes: '',
      notes: '',
      guardians: [emptyGuardian(true)],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'guardians',
  });

  useEffect(() => {
    if (form.getValues('branchId')) return;
    const branches = branchesQuery.data;
    if (branches && branches.length === 1) {
      const only = branches[0];
      if (only) form.setValue('branchId', only.id);
    }
  }, [branchesQuery.data, form]);

  const mutation = useMutation({
    mutationFn: createChild,
    onSuccess: (child) => {
      void queryClient.invalidateQueries({ queryKey: childrenRootKey });
      toast.success(`Registered ${child.firstName} ${child.lastName}.`);
      navigate(`/children/${child.id}`, { replace: true });
    },
  });

  if (!can('children:write')) {
    return (
      <div className="space-y-6">
        <PageHeader title="Register a child" />
        <Alert variant="warning" title="Access restricted">
          You do not have permission to register child records.
        </Alert>
      </div>
    );
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  const errors = form.formState.errors;
  const guardianRootError = (
    errors.guardians as unknown as { message?: string; root?: { message?: string } } | undefined
  );
  const guardiansMessage = guardianRootError?.message ?? guardianRootError?.root?.message;

  const guardianError = (index: number, field: keyof GuardianInput): string | undefined => {
    const list = errors.guardians as unknown as
      | Array<FieldErrors<GuardianInput> | undefined>
      | undefined;
    return list?.[index]?.[field]?.message;
  };

  const setPrimary = (index: number, checked: boolean) => {
    fields.forEach((_field, fieldIndex) => {
      form.setValue(`guardians.${fieldIndex}.isPrimary`, checked ? fieldIndex === index : false, {
        shouldDirty: true,
      });
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Register a child"
        description="Create the official child record. Guardians can be added now or later."
        actions={
          <Button asChild variant="outline">
            <Link to="/children">
              <ArrowLeft />
              Back to children
            </Link>
          </Button>
        }
      />

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Child details</CardTitle>
            <CardDescription>Identity information used across the pilot workspace.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="officialId">Official child ID</Label>
              <Input
                id="officialId"
                placeholder="BUG-2026-0001"
                autoFocus
                {...form.register('officialId')}
                aria-invalid={Boolean(errors.officialId)}
              />
              <FieldError message={errors.officialId?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="branchId">Branch</Label>
              <Select
                id="branchId"
                {...form.register('branchId')}
                aria-invalid={Boolean(errors.branchId)}
              >
                <option value="">Select a branch</option>
                {(branchesQuery.data ?? [])
                  .filter((branch) => branch.isActive)
                  .map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
              </Select>
              <FieldError message={errors.branchId?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" {...form.register('firstName')} />
              <FieldError message={errors.firstName?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" {...form.register('lastName')} />
              <FieldError message={errors.lastName?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="otherNames">Other names (optional)</Label>
              <Input id="otherNames" {...form.register('otherNames')} />
              <FieldError message={errors.otherNames?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sex">Sex</Label>
              <Select id="sex" {...form.register('sex')} aria-invalid={Boolean(errors.sex)}>
                <option value="" disabled>
                  Select sex
                </option>
                {CHILD_SEXES.map((value) => (
                  <option key={value} value={value}>
                    {CHILD_SEX_LABELS[value]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.sex?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dateOfBirth">Date of birth</Label>
              <Input id="dateOfBirth" type="date" {...form.register('dateOfBirth')} />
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
              <Label htmlFor="registrationDate">Registration date</Label>
              <Input id="registrationDate" type="date" {...form.register('registrationDate')} />
              <FieldError message={errors.registrationDate?.message} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Location</CardTitle>
            <CardDescription>Optional community details for follow-up visits.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="district">District</Label>
              <Input id="district" {...form.register('district')} />
              <FieldError message={errors.district?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sector">Sector</Label>
              <Input id="sector" {...form.register('sector')} />
              <FieldError message={errors.sector?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cell">Cell</Label>
              <Input id="cell" {...form.register('cell')} />
              <FieldError message={errors.cell?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="village">Village</Label>
              <Input id="village" {...form.register('village')} />
              <FieldError message={errors.village?.message} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="address">Address details (optional)</Label>
              <Input id="address" {...form.register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Guardians</CardTitle>
                <CardDescription>
                  Record at least one reachable guardian when this information is known.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={fields.length >= 6}
                onClick={() => append(emptyGuardian(fields.length === 0))}
              >
                <Plus />
                Add guardian
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {guardiansMessage ? <Alert variant="destructive">{guardiansMessage}</Alert> : null}

            {fields.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center">
                <UsersRound className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium">No guardian recorded</p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  A child can be registered without a guardian, but follow-up will need a contact.
                </p>
              </div>
            ) : null}

            {fields.map((field, index) => (
              <div key={field.id} className="rounded-xl border border-border bg-canvas/40 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Guardian {index + 1}</p>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={Boolean(form.watch(`guardians.${index}.isPrimary`))}
                        onChange={(event) => setPrimary(index, event.target.checked)}
                      />
                      Primary contact
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      aria-label={`Remove guardian ${index + 1}`}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-name-${index}`}>Name</Label>
                    <Input
                      id={`guardian-name-${index}`}
                      {...form.register(`guardians.${index}.name`)}
                    />
                    <FieldError message={guardianError(index, 'name')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-relationship-${index}`}>Relationship</Label>
                    <Select
                      id={`guardian-relationship-${index}`}
                      {...form.register(`guardians.${index}.relationship`)}
                    >
                      {GUARDIAN_RELATIONSHIPS.map((value) => (
                        <option key={value} value={value}>
                          {GUARDIAN_RELATIONSHIP_LABELS[value]}
                        </option>
                      ))}
                    </Select>
                    <FieldError message={guardianError(index, 'relationship')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-phone-${index}`}>Phone</Label>
                    <Input
                      id={`guardian-phone-${index}`}
                      inputMode="tel"
                      placeholder="+250 7xx xxx xxx"
                      {...form.register(`guardians.${index}.phone`)}
                    />
                    <FieldError message={guardianError(index, 'phone')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-altPhone-${index}`}>Alternative phone</Label>
                    <Input
                      id={`guardian-altPhone-${index}`}
                      inputMode="tel"
                      {...form.register(`guardians.${index}.altPhone`)}
                    />
                    <FieldError message={guardianError(index, 'altPhone')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-email-${index}`}>Email</Label>
                    <Input
                      id={`guardian-email-${index}`}
                      type="email"
                      {...form.register(`guardians.${index}.email`)}
                    />
                    <FieldError message={guardianError(index, 'email')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-nationalId-${index}`}>National ID</Label>
                    <Input
                      id={`guardian-nationalId-${index}`}
                      inputMode="numeric"
                      {...form.register(`guardians.${index}.nationalId`)}
                    />
                    <FieldError message={guardianError(index, 'nationalId')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-occupation-${index}`}>Occupation</Label>
                    <Input
                      id={`guardian-occupation-${index}`}
                      {...form.register(`guardians.${index}.occupation`)}
                    />
                    <FieldError message={guardianError(index, 'occupation')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`guardian-address-${index}`}>Address</Label>
                    <Input
                      id={`guardian-address-${index}`}
                      {...form.register(`guardians.${index}.address`)}
                    />
                    <FieldError message={guardianError(index, 'address')} />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
            <CardDescription>
              Only record information needed for care and follow-up. Do not include unnecessary
              sensitive details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="healthNotes">Health notes (sensitive)</Label>
              <Textarea
                id="healthNotes"
                rows={3}
                placeholder="Only if needed for the child’s care"
                {...form.register('healthNotes')}
              />
              <FieldError message={errors.healthNotes?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Internal notes</Label>
              <Textarea
                id="notes"
                rows={3}
                placeholder="Follow-up notes for authorized staff"
                {...form.register('notes')}
              />
              <FieldError message={errors.notes?.message} />
            </div>
          </CardContent>
        </Card>

        <Alert variant="warning" title="Fictional development data only">
          This build is a proposal and development workspace. Do not enter real child information
          without formal authorization.
        </Alert>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" asChild>
            <Link to="/children">Cancel</Link>
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner /> : <Save />}
            Register child
          </Button>
        </div>
      </form>
    </div>
  );
}
