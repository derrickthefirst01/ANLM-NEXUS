import type { Request, Response } from 'express';
import { updateDeveloperProfileSchema } from '@anlm/shared';
import * as developerService from '../services/developer.service';

export async function getProfileHandler(_req: Request, res: Response): Promise<void> {
  const profile = await developerService.getDeveloperProfile();
  res.json({ profile });
}

export async function updateProfileHandler(req: Request, res: Response): Promise<void> {
  const input = updateDeveloperProfileSchema.parse(req.body);
  const profile = await developerService.updateDeveloperProfile(req.auth!, input);
  res.json({ profile });
}

export async function uploadAvatarHandler(req: Request, res: Response): Promise<void> {
  const profile = await developerService.updateDeveloperAvatar(req.auth!, req.file);
  res.json({ profile });
}

export async function deleteAvatarHandler(req: Request, res: Response): Promise<void> {
  const profile = await developerService.removeDeveloperAvatar(req.auth!);
  res.json({ profile });
}

export async function avatarHandler(_req: Request, res: Response): Promise<void> {
  const { buffer, mimeType } = await developerService.readDeveloperAvatar();
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
}
