import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

dashboardRouter.get(
  '/worker',
  requirePermission('dashboard:read'),
  dashboardController.workerDashboardHandler,
);
