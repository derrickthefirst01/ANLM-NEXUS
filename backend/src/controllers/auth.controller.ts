import type { Request, Response } from 'express';
import { changePasswordSchema, loginSchema, profileUpdateSchema } from '@anlm/shared';
import * as authService from '../services/auth.service';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from '../utils/cookies';

function sessionMeta(req: Request): authService.SessionMeta {
  return {
    ip: req.ip ?? null,
    userAgent: req.headers['user-agent'] ?? null,
  };
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const result = await authService.login(input, sessionMeta(req));
  setAuthCookies(res, result.accessToken, result.refreshToken);
  res.json({ user: result.user });
}

export async function refreshHandler(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  try {
    const result = await authService.refresh(token, sessionMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.json({ user: result.user });
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
}

export async function logoutHandler(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  await authService.logout(token);
  clearAuthCookies(res);
  res.json({ success: true });
}

export async function meHandler(req: Request, res: Response): Promise<void> {
  const user = await authService.getAuthUser(req.auth!.userId);
  res.json({ user });
}

export async function updateProfileHandler(req: Request, res: Response): Promise<void> {
  const input = profileUpdateSchema.parse(req.body);
  const user = await authService.updateProfile(req.auth!, input);
  res.json({ user });
}

export async function uploadAvatarHandler(req: Request, res: Response): Promise<void> {
  const user = await authService.updateAvatar(req.auth!, req.file);
  res.json({ user });
}

export async function deleteAvatarHandler(req: Request, res: Response): Promise<void> {
  const user = await authService.removeAvatar(req.auth!);
  res.json({ user });
}

export async function avatarHandler(req: Request, res: Response): Promise<void> {
  const { buffer, mimeType } = await authService.readAvatar(req.auth!.userId);
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
}

export async function changePasswordHandler(req: Request, res: Response): Promise<void> {
  const input = changePasswordSchema.parse(req.body);
  await authService.changePassword(req.auth!, input);
  clearAuthCookies(res);
  res.json({ message: 'Password changed. Please sign in again.' });
}
