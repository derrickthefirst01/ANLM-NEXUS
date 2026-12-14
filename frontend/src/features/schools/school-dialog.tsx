import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
  SCHOOL_TYPES,
  SCHOOL_TYPE_LABELS,
  schoolCreateSchema,
  type SchoolDto,
  type SchoolType,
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
import { createSchool, schoolsRootKey, updateSchool } from './schools-api';

interface SchoolFormState {
  name: string;
  code: string;
  type: SchoolType;
  branchId: string;
  location: string;
  sector: string;
  phone: string;
  email: string;
  contactPerson: string;
  notes: string;
  isActive: boolean;
}

function initialState(school?: SchoolDto): SchoolFormState {
  return {
    name: school?.name ?? '',
    code: school?.code ?? '',
    type: school?.type ?? 'public',
    branchId: school?.branch.id ?? '',
    location: school?.location ?? '',
    sector: school?.sector ?? '',
    phone: school?.phone ?? '',
    email: school?.email ?? '',
    contactPerson: school?.contactPerson ?? '',
    notes: school?.notes ?? '',
    isActive: school?.isActive ?? true,
  };
}

export function SchoolDialog({
  school,
  trigger,
}: {
  school?: SchoolDto;
  trigger: ReactNode;
}) {
  const queryClient = useQueryClient();
  const branchesQuery = useBranches();
  const branches = branchesQuery.data ?? [];
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SchoolFormState>(initialState(school));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(school));
    setError(null);
  }, [open, school]);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schoolCreateSchema.safeParse({
        name: form.name,
        code: form.code,
        type: form.type,
        branchId: form.branchId,
        location: form.location || undefined,
        sector: form.sector || undefined,
        phone: form.phone || undefined,
        email: form.email || undefined,
        contactPerson: form.contactPerson || undefined,
        notes: form.notes || undefined,
        isActive: form.isActive,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Check the school details');
      }
      return school
        ? updateSchool(school.id, parsed.data)
        : createSchool(parsed.data);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: schoolsRootKey });
      toast.success(school ? `Updated ${saved.name}.` : `Registered ${saved.name}.`);
      setOpen(false);
    },
  });

  const set = <K extends keyof SchoolFormState>(key: K, value: SchoolFormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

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
          <DialogTitle>{school ? 'Edit school' : 'New school'}</DialogTitle>
          <DialogDescription>
            Schools are shared across academic records, attendance and child profiles.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="school-name">School name</Label>
              <Input
                id="school-name"
                value={form.name}
                onChange={(event) => set('name', event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-code">School code</Label>
              <Input
                id="school-code"
                value={form.code}
                onChange={(event) => set('code', event.target.value)}
                placeholder="e.g. RIL-P"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-type">Type</Label>
              <Select
                id="school-type"
                value={form.type}
                onChange={(event) => set('type', event.target.value as SchoolType)}
              >
                {SCHOOL_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {SCHOOL_TYPE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-branch">Branch</Label>
              <Select
                id="school-branch"
                value={form.branchId}
                onChange={(event) => set('branchId', event.target.value)}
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
              <Label htmlFor="school-sector">Sector</Label>
              <Input
                id="school-sector"
                value={form.sector}
                onChange={(event) => set('sector', event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-location">Location</Label>
              <Input
                id="school-location"
                value={form.location}
                onChange={(event) => set('location', event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-contact">Contact person</Label>
              <Input
                id="school-contact"
                value={form.contactPerson}
                onChange={(event) => set('contactPerson', event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-phone">Phone</Label>
              <Input
                id="school-phone"
                value={form.phone}
                onChange={(event) => set('phone', event.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="school-email">Email</Label>
              <Input
                id="school-email"
                type="email"
                value={form.email}
                onChange={(event) => set('email', event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="school-notes">Notes</Label>
            <Textarea
              id="school-notes"
              rows={2}
              value={form.notes}
              onChange={(event) => set('notes', event.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={form.isActive}
              onChange={(event) => set('isActive', event.target.checked)}
            />
            School is active
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="h-4 w-4" /> : null}
              {school ? 'Save school' : 'Register school'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
