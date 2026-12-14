import { Router } from 'express';
import multer from 'multer';
import { AVATAR_MAX_BYTES } from '@anlm/shared';
import * as developerController from '../controllers/developer.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
});

/** Public profile published on the developer page and site footer. */
export const publicRouter = Router();
publicRouter.get('/developer', developerController.getProfileHandler);
publicRouter.get('/developer/avatar', developerController.avatarHandler);

/** Super administrator editing endpoints. */
export const developerRouter = Router();
developerRouter.use(authenticate);
developerRouter.put(
  '/profile',
  requirePermission('org:manage'),
  developerController.updateProfileHandler,
);
developerRouter.post(
  '/avatar',
  requirePermission('org:manage'),
  avatarUpload.single('avatar'),
  developerController.uploadAvatarHandler,
);
developerRouter.delete(
  '/avatar',
  requirePermission('org:manage'),
  developerController.deleteAvatarHandler,
);
