import type { DeveloperProfileDto, UpdateDeveloperProfileInput } from '@anlm/shared';
import {
  AVATAR_MAX_BYTES,
  DEVELOPER_PROFILE_DEFAULTS,
  DEVELOPER_PROFILE_KEY,
  SUPER_ADMIN_ROLE_KEY,
} from '@anlm/shared';
import { fileTypeFromBuffer } from 'file-type';
import { eq } from 'drizzle-orm';
import { getDb, newId } from '../db/client';
import { developerProfiles, type DeveloperProfileRow } from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { toDeveloperProfileDto } from '../utils/dto';
import { deleteStoredFile, readLocalFile, saveAvatarFile } from '../utils/storage';
import { recordAudit } from './audit.service';

const AVATAR_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const AVATAR_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const defaults = DEVELOPER_PROFILE_DEFAULTS;

function defaultProfileValues() {
  return {
    name: defaults.name,
    role: defaults.role,
    company: defaults.company,
    tagline: defaults.tagline,
    bio: defaults.bio,
    email: defaults.email,
    phone: defaults.phone,
    whatsapp: defaults.whatsapp,
    location: (defaults.location || null) as string | null,
    website: null as string | null,
    team: defaults.team.map((member) => ({ ...member, focus: [...member.focus] })),
    portfolio: defaults.portfolio.map((item) => ({ ...item })),
    serviceGroups: defaults.serviceGroups.map((group) => ({ ...group, items: [...group.items] })),
    process: [...defaults.process],
    whyUs: [...defaults.whyUs],
    whatsappNumbers: [...defaults.whatsappNumbers],
    additionalPhones: [...defaults.additionalPhones],
    additionalEmails: [...defaults.additionalEmails],
  };
}

function fallbackProfile(): DeveloperProfileDto {
  return {
    ...defaults,
    team: defaults.team.map((member) => ({ ...member, focus: [...member.focus] })),
    portfolio: defaults.portfolio.map((item) => ({ ...item })),
    serviceGroups: defaults.serviceGroups.map((group) => ({ ...group, items: [...group.items] })),
    process: [...defaults.process],
    whyUs: [...defaults.whyUs],
    whatsappNumbers: [...defaults.whatsappNumbers],
    additionalPhones: [...defaults.additionalPhones],
    additionalEmails: [...defaults.additionalEmails],
    hasAvatar: false,
    avatarUpdatedAt: null,
    updatedAt: null,
  };
}

async function findProfile(): Promise<DeveloperProfileRow | undefined> {
  const rows = await getDb()
    .select()
    .from(developerProfiles)
    .where(eq(developerProfiles.key, DEVELOPER_PROFILE_KEY))
    .limit(1);
  return rows[0];
}

/** Creates the published developer profile on first boot without overwriting edits. */
export async function ensureDeveloperProfile(): Promise<void> {
  await getDb()
    .insert(developerProfiles)
    .values({ id: newId(), key: DEVELOPER_PROFILE_KEY, ...defaultProfileValues() })
    .onConflictDoNothing({ target: developerProfiles.key });
}

export async function getDeveloperProfile(): Promise<DeveloperProfileDto> {
  const profile = await findProfile();
  if (!profile) return fallbackProfile();
  return toDeveloperProfileDto(profile);
}

function assertSuperAdmin(auth: AuthContext): void {
  if (auth.roleKey !== SUPER_ADMIN_ROLE_KEY) {
    throw AppError.forbidden('Only the super administrator can edit the developer profile.');
  }
}

export async function updateDeveloperProfile(
  auth: AuthContext,
  input: UpdateDeveloperProfileInput,
): Promise<DeveloperProfileDto> {
  assertSuperAdmin(auth);

  const content = {
    name: input.name,
    role: input.role,
    company: input.company,
    tagline: input.tagline ?? '',
    bio: input.bio ?? '',
    email: input.email,
    phone: input.phone,
    whatsapp: input.whatsapp,
    location: input.location || null,
    website: input.website || null,
    team: input.team,
    portfolio: input.portfolio,
    serviceGroups: input.serviceGroups,
    process: input.process,
    whyUs: input.whyUs,
    whatsappNumbers: input.whatsappNumbers,
    additionalPhones: input.additionalPhones,
    additionalEmails: input.additionalEmails,
  };

  const rows = await getDb()
    .insert(developerProfiles)
    .values({ id: newId(), key: DEVELOPER_PROFILE_KEY, ...defaultProfileValues(), ...content })
    .onConflictDoUpdate({ target: developerProfiles.key, set: content })
    .returning();

  const profile = rows[0];
  if (!profile) throw AppError.notFound('Developer profile not found');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'developer.profile.updated',
    entityType: 'developer_profile',
    entityId: profile.id,
    metadata: { fields: Object.keys(input) },
  });

  return toDeveloperProfileDto(profile);
}

export async function updateDeveloperAvatar(
  auth: AuthContext,
  file: Express.Multer.File | undefined,
): Promise<DeveloperProfileDto> {
  assertSuperAdmin(auth);
  if (!file || file.size === 0) throw AppError.badRequest('Choose a photo to upload');
  if (file.size > AVATAR_MAX_BYTES) {
    throw AppError.badRequest('Profile photos must be 4 MB or smaller');
  }

  const detected = await fileTypeFromBuffer(file.buffer);
  const extension = detected ? AVATAR_EXTENSIONS[detected.mime] : undefined;
  if (!detected || !extension) {
    throw AppError.badRequest('Profile photos must be JPEG, PNG or WebP images');
  }

  const current = await findProfile();
  const previous = current?.avatarFileName ?? null;
  const { storedName } = await saveAvatarFile(file.buffer, 'developer', extension);

  const rows = await getDb()
    .insert(developerProfiles)
    .values({
      id: newId(),
      key: DEVELOPER_PROFILE_KEY,
      ...defaultProfileValues(),
      avatarFileName: storedName,
    })
    .onConflictDoUpdate({ target: developerProfiles.key, set: { avatarFileName: storedName } })
    .returning();

  const profile = rows[0];
  if (!profile) throw AppError.notFound('Developer profile not found');
  await deleteStoredFile(previous);

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'developer.avatar.updated',
    entityType: 'developer_profile',
    entityId: profile.id,
    metadata: { mimeType: detected.mime, size: file.size },
  });

  return toDeveloperProfileDto(profile);
}

export async function removeDeveloperAvatar(auth: AuthContext): Promise<DeveloperProfileDto> {
  assertSuperAdmin(auth);

  const current = await findProfile();
  if (!current) return getDeveloperProfile();
  if (!current.avatarFileName) return toDeveloperProfileDto(current);

  const rows = await getDb()
    .update(developerProfiles)
    .set({ avatarFileName: null })
    .where(eq(developerProfiles.key, DEVELOPER_PROFILE_KEY))
    .returning();

  const updated = rows[0] ?? { ...current, avatarFileName: null };
  await deleteStoredFile(current.avatarFileName);

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'developer.avatar.removed',
    entityType: 'developer_profile',
    entityId: updated.id,
  });

  return toDeveloperProfileDto(updated);
}

export async function readDeveloperAvatar(): Promise<{ buffer: Buffer; mimeType: string }> {
  const profile = await findProfile();
  if (!profile?.avatarFileName) throw AppError.notFound('Developer photo not found');

  const extension = profile.avatarFileName.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = AVATAR_MIME_BY_EXTENSION[extension];
  if (!mimeType) throw AppError.notFound('Developer photo not found');

  try {
    return { buffer: await readLocalFile(profile.avatarFileName), mimeType };
  } catch {
    throw AppError.notFound('Developer photo not found');
  }
}
