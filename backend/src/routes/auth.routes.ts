import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { AVATAR_MAX_BYTES } from '@anlm/shared';
import { isTest } from '../config/env';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
});

export const authRouter = Router();

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
});

authRouter.post('/login', authLimiter, authController.loginHandler);
authRouter.post('/refresh', authLimiter, authController.refreshHandler);
authRouter.post('/logout', authController.logoutHandler);

authRouter.get('/me', authenticate, authController.meHandler);
authRouter.patch('/me', authenticate, authController.updateProfileHandler);
authRouter.post(
  '/me/avatar',
  authenticate,
  avatarUpload.single('avatar'),
  authController.uploadAvatarHandler,
);
authRouter.delete('/me/avatar', authenticate, authController.deleteAvatarHandler);
authRouter.get('/me/avatar', authenticate, authController.avatarHandler);
authRouter.post('/change-password', authenticate, authController.changePasswordHandler);
