import type { Request, Response } from 'express';
import { documentUploadSchema } from '@anlm/shared';
import * as documentService from '../services/document.service';
import { readLocalFile } from '../utils/storage';
import { AppError } from '../utils/app-error';
import { idParamSchema } from '../validators/common';

export async function uploadDocumentHandler(req: Request, res: Response): Promise<void> {
  const input = documentUploadSchema.parse(req.body);
  res
    .status(201)
    .json({ document: await documentService.uploadDocument(req.auth!, input, req.file) });
}

export async function listChildDocumentsHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ documents: await documentService.listChildDocuments(req.auth!, id) });
}

export async function downloadDocumentHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const { document } = await documentService.loadDocumentForDownload(req.auth!, id);
  let buffer: Buffer;
  try {
    buffer = await readLocalFile(document.storedName);
  } catch {
    throw AppError.notFound('The stored file could not be located');
  }
  res.setHeader('Content-Type', document.mimeType);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(document.originalName)}`,
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
}
