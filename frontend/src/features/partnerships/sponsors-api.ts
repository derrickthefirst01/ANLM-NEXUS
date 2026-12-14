import type {
  EndSponsorshipInput,
  Paginated,
  SponsorDto,
  SponsorInput,
  SponsorStatus,
  SponsorshipDto,
  SponsorshipInput,
  SponsorshipStatus,
  UpdateSponsorInput,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const sponsorsRootKey = ['sponsors'] as const;
export const sponsorshipsRootKey = ['sponsorships'] as const;

export interface SponsorListParams {
  page: number;
  pageSize: number;
  search?: string;
  branchId?: string;
  status?: SponsorStatus;
}

export interface SponsorshipListParams {
  page: number;
  pageSize: number;
  search?: string;
  branchId?: string;
  status?: SponsorshipStatus;
  sponsorId?: string;
  childId?: string;
}

export function sponsorListKey(params: SponsorListParams) {
  return ['sponsors', 'list', params] as const;
}

export function sponsorshipListKey(params: SponsorshipListParams) {
  return ['sponsorships', 'list', params] as const;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  return search.toString();
}

export function fetchSponsors(params: SponsorListParams): Promise<Paginated<SponsorDto>> {
  return api.get<Paginated<SponsorDto>>(`/sponsors?${toQueryString({ ...params })}`);
}

export function fetchSponsorships(
  params: SponsorshipListParams,
): Promise<Paginated<SponsorshipDto>> {
  return api.get<Paginated<SponsorshipDto>>(`/sponsorships?${toQueryString({ ...params })}`);
}

export async function createSponsor(input: SponsorInput): Promise<SponsorDto> {
  const result = await api.post<{ sponsor: SponsorDto }>('/sponsors', input);
  return result.sponsor;
}

export async function updateSponsor(
  sponsorId: string,
  input: UpdateSponsorInput,
): Promise<SponsorDto> {
  const result = await api.patch<{ sponsor: SponsorDto }>(`/sponsors/${sponsorId}`, input);
  return result.sponsor;
}

export async function createSponsorship(input: SponsorshipInput): Promise<SponsorshipDto> {
  const result = await api.post<{ sponsorship: SponsorshipDto }>('/sponsorships', input);
  return result.sponsorship;
}

export async function endSponsorship(
  sponsorshipId: string,
  input: EndSponsorshipInput,
): Promise<SponsorshipDto> {
  const result = await api.post<{ sponsorship: SponsorshipDto }>(
    `/sponsorships/${sponsorshipId}/end`,
    input,
  );
  return result.sponsorship;
}
