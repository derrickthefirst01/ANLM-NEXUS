import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { Request, Response } from 'express';
import type { AndroidDownloadDto } from '@anlm/shared';
import { AppError } from '../utils/app-error';

const APK_FILE_NAME = 'anlm-nexus.apk';
const APK_VERSION = '1.0';

function apkCandidates(): string[] {
  return [
    path.resolve(process.cwd(), 'downloads', APK_FILE_NAME),
    path.resolve(process.cwd(), '..', 'downloads', APK_FILE_NAME),
    path.resolve(process.cwd(), 'mobile/android/app/build/outputs/apk/debug/app-debug.apk'),
    path.resolve(process.cwd(), '../mobile/android/app/build/outputs/apk/debug/app-debug.apk'),
  ];
}

function resolveApkPath(): string | null {
  return apkCandidates().find((candidate) => existsSync(candidate)) ?? null;
}

export async function getAndroidDownloadInfo(serverUrl: string): Promise<AndroidDownloadDto> {
  const apkPath = resolveApkPath();
  if (!apkPath) {
    return {
      available: false,
      fileName: APK_FILE_NAME,
      sizeBytes: 0,
      updatedAt: null,
      version: APK_VERSION,
      serverUrl,
    };
  }

  const info = await stat(apkPath);
  return {
    available: true,
    fileName: APK_FILE_NAME,
    sizeBytes: info.size,
    updatedAt: info.mtime.toISOString(),
    version: APK_VERSION,
    serverUrl,
  };
}

export async function sendAndroidApk(_req: Request, res: Response): Promise<void> {
  const apkPath = resolveApkPath();
  if (!apkPath) {
    throw AppError.notFound('The Android app has not been built on this server yet.');
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${APK_FILE_NAME}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(apkPath);
}
