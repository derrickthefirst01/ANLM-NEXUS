import { Router } from 'express';
import multer from 'multer';
import { DOCUMENT_MAX_BYTES } from '@anlm/shared';
import * as documentController from '../controllers/document.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: DOCUMENT_MAX_BYTES, files: 1 },
});

export const documentRouter = Router();
documentRouter.use(authenticate);

documentRouter.post(
  '/',
  requirePermission('documents:upload'),
  upload.single('file'),
  documentController.uploadDocumentHandler,
);
documentRouter.get(
  '/child/:id',
  requirePermission('documents:read'),
  documentController.listChildDocumentsHandler,
);
documentRouter.get(
  '/:id/download',
  requirePermission('documents:read'),
  documentController.downloadDocumentHandler,
);
