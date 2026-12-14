import { useQuery } from '@tanstack/react-query';
import { DEVELOPER_PROFILE_DEFAULTS, type DeveloperProfileDto } from '@anlm/shared';
import { api } from '@/lib/api';

export const DEVELOPER_QUERY_KEY = ['public', 'developer'] as const;

export const DEFAULT_DEVELOPER_PROFILE: DeveloperProfileDto = {
  ...DEVELOPER_PROFILE_DEFAULTS,
  team: DEVELOPER_PROFILE_DEFAULTS.team.map((member) => ({ ...member, focus: [...member.focus] })),
  portfolio: DEVELOPER_PROFILE_DEFAULTS.portfolio.map((item) => ({ ...item })),
  serviceGroups: DEVELOPER_PROFILE_DEFAULTS.serviceGroups.map((group) => ({
    ...group,
    items: [...group.items],
  })),
  process: [...DEVELOPER_PROFILE_DEFAULTS.process],
  whyUs: [...DEVELOPER_PROFILE_DEFAULTS.whyUs],
  whatsappNumbers: [...DEVELOPER_PROFILE_DEFAULTS.whatsappNumbers],
  additionalPhones: [...DEVELOPER_PROFILE_DEFAULTS.additionalPhones],
  additionalEmails: [...DEVELOPER_PROFILE_DEFAULTS.additionalEmails],
  hasAvatar: false,
  avatarUpdatedAt: null,
  updatedAt: null,
};

export const BOOK_MESSAGE =
  'Hello Derrick Digital Solutions! I found you through ANLM NEXUS and I would like to book a website, system or branding project. Can we chat?';

export function useDeveloperProfile() {
  return useQuery({
    queryKey: DEVELOPER_QUERY_KEY,
    queryFn: async () => {
      const { profile } = await api.get<{ profile: DeveloperProfileDto }>('/public/developer');
      return profile;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function developerPhotoUrl(profile: DeveloperProfileDto | undefined): string {
  if (profile?.hasAvatar) {
    return `/api/public/developer/avatar?v=${encodeURIComponent(profile.avatarUpdatedAt ?? '1')}`;
  }
  return '/brand/derrick-avatar.jpg';
}

export function whatsappLinkFor(number: string, message = BOOK_MESSAGE): string | null {
  const digits = number.replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function whatsappLink(profile: DeveloperProfileDto | undefined, message = BOOK_MESSAGE) {
  const numbers = profile?.whatsappNumbers ?? DEFAULT_DEVELOPER_PROFILE.whatsappNumbers;
  const primary = profile?.whatsapp ?? DEFAULT_DEVELOPER_PROFILE.whatsapp;
  return whatsappLinkFor(primary || numbers[0] || '', message);
}

export function phoneLink(profile: DeveloperProfileDto | undefined, phone?: string): string {
  const value = phone ?? profile?.phone ?? DEFAULT_DEVELOPER_PROFILE.phone;
  return `tel:${value.replace(/[^\d+]/g, '')}`;
}

export function whatsappDisplay(number: string): string {
  const digits = number.replace(/\D/g, '');
  if (digits.startsWith('250') && digits.length === 12) {
    return `+250 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }
  return `+${digits}`;
}
