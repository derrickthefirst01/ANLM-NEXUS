import { z } from 'zod';
import type { Paginated } from './types';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export function buildPaginated<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): Paginated<T> {
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) : 0;
  return { items, page, pageSize, total, totalPages };
}

export function paginationSkip(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}
