import { Router } from 'express';
import { listRolesHandler } from '../controllers/user.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const roleRouter = Router();

roleRouter.use(authenticate);

roleRouter.get('/', requirePermission('roles:read'), listRolesHandler);
