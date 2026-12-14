import { Router } from 'express';
import {
  createBranchHandler,
  getOrganizationHandler,
  listBranchesHandler,
  updateBranchHandler,
  updateOrganizationHandler,
} from '../controllers/organization.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const organizationRouter = Router();
organizationRouter.use(authenticate);
organizationRouter.get('/', requirePermission('org:read'), getOrganizationHandler);
organizationRouter.patch('/', requirePermission('org:manage'), updateOrganizationHandler);

export const branchRouter = Router();
branchRouter.use(authenticate);
branchRouter.get('/', requirePermission('branches:read'), listBranchesHandler);
branchRouter.post('/', requirePermission('branches:manage'), createBranchHandler);
branchRouter.patch('/:id', requirePermission('branches:manage'), updateBranchHandler);
