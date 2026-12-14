import type { AuthUserDto } from '@anlm/shared';

type AvatarState = Pick<AuthUserDto, 'hasAvatar' | 'avatarUpdatedAt'>;

export function avatarUrl(user: AvatarState): string | null {
  if (!user.hasAvatar) return null;
  return `/api/auth/me/avatar?v=${encodeURIComponent(user.avatarUpdatedAt ?? '1')}`;
}
