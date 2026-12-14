import type {
  AuthUserDto,
  ChangePasswordInput,
  LoginInput,
  ProfileUpdateInput,
} from '@anlm/shared';
import { AVATAR_MAX_BYTES } from '@anlm/shared';
import { fileTypeFromBuffer } from 'file-type';
import { and, eq, isNull, ne } from 'drizzle-orm';
import { env } from '../config/env';
import { getDb, newId } from '../db/client';
import { organizations, roles, sessions, users } from '../db/schema';
import type { AuthContext } from '../middleware/authenticate';
import { AppError } from '../utils/app-error';
import { hashPassword, verifyPassword } from '../utils/password';
import { effectivePermissions } from '../utils/permissions';
import { deleteStoredFile, readLocalFile, saveAvatarFile } from '../utils/storage';
import { generateRefreshToken, sha256, signAccessToken } from '../utils/tokens';
import { recordAudit } from './audit.service';

export interface SessionMeta {
  ip?: string | null;
  userAgent?: string | null;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUserDto;
}

const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export async function getAuthUser(userId: string): Promise<AuthUserDto> {
  const db = getDb();
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) throw AppError.unauthorized();

  const roleRows = await db.select().from(roles).where(eq(roles.id, user.roleId)).limit(1);
  const role = roleRows[0];
  if (!role) throw AppError.forbidden('Your assigned role no longer exists.');

  const orgRows = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, user.organizationId))
    .limit(1);
  const org = orgRows[0];
  if (!org) throw AppError.notFound('Organization not found.');

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    hasAvatar: Boolean(user.avatarFileName),
    avatarUpdatedAt: user.avatarFileName ? (user.updatedAt?.toISOString() ?? null) : null,
    role: {
      key: role.key,
      name: role.name,
      scope: role.scope as AuthUserDto['role']['scope'],
      permissions: effectivePermissions(user, role),
    },
    customAccess: user.permissionOverrides != null,
    branchIds: [...(user.branchIds ?? [])],
    organization: { id: org.id, name: org.name, shortName: org.shortName },
  };
}

async function createSession(
  userId: string,
  meta: SessionMeta,
): Promise<{ refreshToken: string; sessionId: string }> {
  const { token, hash } = generateRefreshToken();
  const rows = await getDb()
    .insert(sessions)
    .values({
      id: newId(),
      userId,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    })
    .returning({ id: sessions.id });
  const session = rows[0];
  if (!session) throw new Error('Could not create session');
  return { refreshToken: token, sessionId: session.id };
}

export async function login(input: LoginInput, meta: SessionMeta): Promise<LoginResult> {
  const db = getDb();
  const userRows = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  const user = userRows[0];

  if (!user || !user.isActive) {
    await recordAudit({
      actorName: input.email,
      action: 'auth.login.failed',
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { reason: user ? 'inactive_account' : 'unknown_account' },
    });
    throw AppError.unauthorized('Invalid email or password');
  }

  const passwordOk = await verifyPassword(user.passwordHash, input.password);
  if (!passwordOk) {
    await recordAudit({
      actorName: input.email,
      action: 'auth.login.failed',
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { reason: 'invalid_password' },
    });
    throw AppError.unauthorized('Invalid email or password');
  }

  const roleRows = await db.select().from(roles).where(eq(roles.id, user.roleId)).limit(1);
  const role = roleRows[0];
  if (!role || !role.isActive) {
    throw AppError.forbidden('Your role is no longer active. Contact an administrator.');
  }

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));

  const session = await createSession(user.id, meta);
  const accessToken = await signAccessToken(user.id, session.sessionId);
  const authUser = await getAuthUser(user.id);

  await recordAudit({
    organizationId: user.organizationId,
    actor: { id: user.id, name: user.name, email: user.email },
    action: 'auth.login.success',
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return { accessToken, refreshToken: session.refreshToken, user: authUser };
}

export async function refresh(
  refreshToken: string | undefined,
  meta: SessionMeta,
): Promise<LoginResult> {
  if (!refreshToken) throw AppError.unauthorized('No active session. Please sign in.');

  const db = getDb();
  const sessionRows = await db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, sha256(refreshToken)))
    .limit(1);
  const session = sessionRows[0];
  if (!session) throw AppError.unauthorized('No active session. Please sign in.');

  if (session.revokedAt) {
    // A revoked token being presented indicates possible token theft.
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, session.userId), isNull(sessions.revokedAt)));
    await recordAudit({
      action: 'auth.session.reuse_detected',
      metadata: { userId: session.userId },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw AppError.unauthorized('Your session has expired. Please sign in again.');
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, session.id));
    throw AppError.unauthorized('Your session has expired. Please sign in again.');
  }

  const userRows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
  const user = userRows[0];
  if (!user || !user.isActive) throw AppError.unauthorized('Your account is not active.');

  const roleRows = await db.select().from(roles).where(eq(roles.id, user.roleId)).limit(1);
  const role = roleRows[0];
  if (!role || !role.isActive) {
    throw AppError.forbidden('Your role is no longer active. Contact an administrator.');
  }

  const rotated = generateRefreshToken();
  const newSessionRows = await db
    .insert(sessions)
    .values({
      id: newId(),
      userId: user.id,
      tokenHash: rotated.hash,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    })
    .returning({ id: sessions.id });
  const newSession = newSessionRows[0];
  if (!newSession) throw new Error('Could not rotate session');

  await db
    .update(sessions)
    .set({ revokedAt: new Date(), replacedBy: newSession.id })
    .where(eq(sessions.id, session.id));

  const accessToken = await signAccessToken(user.id, newSession.id);
  const authUser = await getAuthUser(user.id);

  return { accessToken, refreshToken: rotated.token, user: authUser };
}

export async function logout(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) return;
  await getDb()
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenHash, sha256(refreshToken)), isNull(sessions.revokedAt)));
}

export async function changePassword(
  auth: AuthContext,
  input: ChangePasswordInput,
): Promise<void> {
  const db = getDb();
  const rows = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  const user = rows[0];
  if (!user) throw AppError.unauthorized();

  const ok = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!ok) throw AppError.badRequest('Current password is incorrect');

  await db
    .update(users)
    .set({
      passwordHash: await hashPassword(input.newPassword),
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.userId, user.id),
        ne(sessions.id, auth.sessionId),
        isNull(sessions.revokedAt),
      ),
    );

  await recordAudit({
    organizationId: user.organizationId,
    actor: { id: user.id, name: user.name, email: user.email },
    action: 'auth.password.changed',
    entityType: 'user',
    entityId: user.id,
  });
}

export async function updateProfile(
  auth: AuthContext,
  input: ProfileUpdateInput,
): Promise<AuthUserDto> {
  const rows = await getDb()
    .update(users)
    .set({ name: input.name })
    .where(and(eq(users.id, auth.userId), eq(users.isActive, true)))
    .returning();
  const user = rows[0];
  if (!user) throw AppError.unauthorized();

  await recordAudit({
    organizationId: user.organizationId,
    actor: { id: user.id, name: user.name, email: user.email },
    action: 'user.profile.updated',
    entityType: 'user',
    entityId: user.id,
    metadata: { fields: ['name'] },
  });

  return getAuthUser(auth.userId);
}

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

export async function updateAvatar(
  auth: AuthContext,
  file: Express.Multer.File | undefined,
): Promise<AuthUserDto> {
  if (!file || file.size === 0) throw AppError.badRequest('Choose a photo to upload');
  if (file.size > AVATAR_MAX_BYTES) {
    throw AppError.badRequest('Profile photos must be 4 MB or smaller');
  }

  const detected = await fileTypeFromBuffer(file.buffer);
  const extension = detected ? AVATAR_EXTENSIONS[detected.mime] : undefined;
  if (!detected || !extension) {
    throw AppError.badRequest('Profile photos must be JPEG, PNG or WebP images');
  }

  const db = getDb();
  const rows = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  const user = rows[0];
  if (!user) throw AppError.unauthorized();

  const previous = user.avatarFileName ?? null;
  const { storedName } = await saveAvatarFile(file.buffer, user.id, extension);
  await db.update(users).set({ avatarFileName: storedName }).where(eq(users.id, user.id));
  await deleteStoredFile(previous);

  await recordAudit({
    organizationId: user.organizationId,
    actor: { id: user.id, name: user.name, email: user.email },
    action: 'user.avatar.updated',
    entityType: 'user',
    entityId: user.id,
    metadata: { mimeType: detected.mime, size: file.size },
  });

  return getAuthUser(user.id);
}

export async function removeAvatar(auth: AuthContext): Promise<AuthUserDto> {
  const db = getDb();
  const rows = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  const user = rows[0];
  if (!user) throw AppError.unauthorized();

  const previous = user.avatarFileName ?? null;
  if (!previous) return getAuthUser(user.id);

  await db.update(users).set({ avatarFileName: null }).where(eq(users.id, user.id));
  await deleteStoredFile(previous);

  await recordAudit({
    organizationId: user.organizationId,
    actor: { id: user.id, name: user.name, email: user.email },
    action: 'user.avatar.removed',
    entityType: 'user',
    entityId: user.id,
  });

  return getAuthUser(user.id);
}

export async function readAvatar(
  userId: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  const rows = await getDb().select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user || !user.isActive || !user.avatarFileName) {
    throw AppError.notFound('Profile photo not found');
  }

  const extension = user.avatarFileName.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = AVATAR_MIME_BY_EXTENSION[extension];
  if (!mimeType) throw AppError.notFound('Profile photo not found');

  try {
    return { buffer: await readLocalFile(user.avatarFileName), mimeType };
  } catch {
    throw AppError.notFound('Profile photo not found');
  }
}
