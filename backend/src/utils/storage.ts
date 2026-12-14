import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { AppError } from './app-error';

const rootDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
const avatarDir = 'avatars';

function resolveStoredPath(storedName: string): string {
  const target = path.resolve(rootDir, storedName);
  if (!target.startsWith(rootDir + path.sep)) {
    throw AppError.badRequest('Invalid document location');
  }
  return target;
}

export async function saveLocalFile(
  buffer: Buffer,
  parts: { organizationId: string; branchId: string; childId: string },
  extension: string,
): Promise<{ storedName: string; size: number }> {
  const storedName = path.posix.join(
    parts.organizationId,
    parts.branchId,
    parts.childId,
    `${randomUUID()}.${extension}`,
  );
  const target = resolveStoredPath(storedName);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer, { flag: 'wx' });
  return { storedName, size: buffer.byteLength };
}

export async function readLocalFile(storedName: string): Promise<Buffer> {
  return readFile(resolveStoredPath(storedName));
}

export async function saveAvatarFile(
  buffer: Buffer,
  userId: string,
  extension: string,
): Promise<{ storedName: string }> {
  const storedName = path.posix.join(avatarDir, `${userId}-${randomUUID()}.${extension}`);
  const target = resolveStoredPath(storedName);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer, { flag: 'wx' });
  return { storedName };
}

export async function deleteStoredFile(storedName: string | null | undefined): Promise<void> {
  if (!storedName) return;
  try {
    await rm(resolveStoredPath(storedName), { force: true });
  } catch {
    // Best effort: a missing file must not block the record change.
  }
}

export { resolveStoredPath };
