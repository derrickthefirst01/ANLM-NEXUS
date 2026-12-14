import { useQuery } from '@tanstack/react-query';
import type { BranchDto } from '@anlm/shared';
import { api } from '@/lib/api';

export const BRANCHES_QUERY_KEY = ['branches'] as const;

export function useBranches(enabled = true) {
  return useQuery({
    queryKey: BRANCHES_QUERY_KEY,
    queryFn: async () => {
      const result = await api.get<{ branches: BranchDto[] }>('/branches');
      return result.branches;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}
