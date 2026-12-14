import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { childListKey, fetchChildren } from './children-api';

export interface PickedChild {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
}

export function ChildPicker({
  id,
  value,
  onChange,
  branchId,
  disabled,
}: {
  id?: string;
  value: PickedChild | null;
  onChange: (child: PickedChild | null) => void;
  branchId?: string;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const params = useMemo(
    () => ({
      page: 1,
      pageSize: 50,
      search: debouncedSearch || undefined,
      branchId: branchId || undefined,
      status: 'active' as const,
    }),
    [debouncedSearch, branchId],
  );

  const query = useQuery({
    queryKey: childListKey(params),
    queryFn: () => fetchChildren(params),
    enabled: !disabled,
    placeholderData: keepPreviousData,
  });

  const children = query.data?.items ?? [];

  return (
    <div className="space-y-2">
      <Input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by name or official ID"
        disabled={disabled}
        aria-label="Search children"
      />
      <Select
        id={id}
        value={value?.id ?? ''}
        disabled={disabled || query.isLoading}
        onChange={(event) => {
          const next = children.find((child) => child.id === event.target.value);
          onChange(
            next
              ? {
                  id: next.id,
                  officialId: next.officialId,
                  firstName: next.firstName,
                  lastName: next.lastName,
                }
              : null,
          );
        }}
      >
        <option value="">
          {query.isLoading ? 'Loading children…' : 'Select a child'}
        </option>
        {value && !children.some((child) => child.id === value.id) ? (
          <option value={value.id}>
            {value.officialId} — {value.firstName} {value.lastName}
          </option>
        ) : null}
        {children.map((child) => (
          <option key={child.id} value={child.id}>
            {child.officialId} — {child.firstName} {child.lastName}
          </option>
        ))}
      </Select>
      {query.isSuccess && children.length === 0 ? (
        <p className="text-xs text-muted-foreground">No matching active children.</p>
      ) : null}
    </div>
  );
}
