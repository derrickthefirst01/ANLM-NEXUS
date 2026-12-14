import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const userRouter = Router();

userRouter.use(authenticate);

userRouter.get('/', requirePermission('users:read'), userController.listUsersHandler);
userRouter.post('/', requirePermission('users:manage'), userController.createUserHandler);
userRouter.patch('/:id', requirePermission('users:manage'), userController.updateUserHandler);
userRouter.post(
  '/:id/reset-password',
  requirePermission('users:manage'),
  userController.resetPasswordHandler,
);
userRouter.delete('/:id', requirePermission('users:manage'), userController.deleteUserHandler);
