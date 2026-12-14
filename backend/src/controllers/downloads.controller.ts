import type { Request, Response } from 'express';
import * as downloadsService from '../services/downloads.service';

export async function androidInfoHandler(req: Request, res: Response): Promise<void> {
  const download = await downloadsService.getAndroidDownloadInfo(
    `${req.protocol}://${req.get('host') ?? 'localhost'}`,
  );
  res.json({ download });
}

export async function androidApkHandler(req: Request, res: Response): Promise<void> {
  await downloadsService.sendAndroidApk(req, res);
}
