import type {
  EventDto,
  EventInput,
  EventStatus,
  EventType,
  EventUpdateInput,
  Paginated,
} from '@anlm/shared';
import { api } from '@/lib/api';

export const eventsRootKey = ['events'] as const;

export interface EventListParams {
  page: number;
  pageSize: number;
  search?: string;
  type?: EventType;
  status?: EventStatus;
  branchId?: string;
  from?: string;
  to?: string;
}

export function eventListKey(params: EventListParams) {
  return ['events', 'list', params] as const;
}

export function fetchEvents(params: EventListParams): Promise<Paginated<EventDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.type) search.set('type', params.type);
  if (params.status) search.set('status', params.status);
  if (params.branchId) search.set('branchId', params.branchId);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  return api.get<Paginated<EventDto>>(`/events?${search.toString()}`);
}

export async function fetchEvent(eventId: string): Promise<EventDto> {
  const result = await api.get<{ event: EventDto }>(`/events/${eventId}`);
  return result.event;
}

export async function createEvent(input: EventInput): Promise<EventDto> {
  const result = await api.post<{ event: EventDto }>('/events', input);
  return result.event;
}

export async function updateEvent(eventId: string, input: EventUpdateInput): Promise<EventDto> {
  const result = await api.patch<{ event: EventDto }>(`/events/${eventId}`, input);
  return result.event;
}
