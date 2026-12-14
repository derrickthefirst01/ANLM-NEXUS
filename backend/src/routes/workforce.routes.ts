import { Router } from 'express';
import * as workforceController from '../controllers/workforce.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const sponsorRouter = Router();
sponsorRouter.use(authenticate);

sponsorRouter.get('/', requirePermission('sponsors:read'), workforceController.listSponsorsHandler);
sponsorRouter.post(
  '/',
  requirePermission('sponsors:write'),
  workforceController.createSponsorHandler,
);
sponsorRouter.get(
  '/:id',
  requirePermission('sponsors:read'),
  workforceController.getSponsorHandler,
);
sponsorRouter.patch(
  '/:id',
  requirePermission('sponsors:write'),
  workforceController.updateSponsorHandler,
);

export const sponsorshipRouter = Router();
sponsorshipRouter.use(authenticate);

sponsorshipRouter.get(
  '/',
  requirePermission('sponsorships:read'),
  workforceController.listSponsorshipsHandler,
);
sponsorshipRouter.post(
  '/',
  requirePermission('sponsorships:write'),
  workforceController.createSponsorshipHandler,
);
sponsorshipRouter.get(
  '/:id',
  requirePermission('sponsorships:read'),
  workforceController.getSponsorshipHandler,
);
sponsorshipRouter.post(
  '/:id/end',
  requirePermission('sponsorships:write'),
  workforceController.endSponsorshipHandler,
);

export const workerRouter = Router();
workerRouter.use(authenticate);

workerRouter.get('/', requirePermission('workers:read'), workforceController.listWorkersHandler);
workerRouter.post(
  '/',
  requirePermission('workers:manage'),
  workforceController.createWorkerHandler,
);
workerRouter.get('/:id', requirePermission('workers:read'), workforceController.getWorkerHandler);
workerRouter.patch(
  '/:id',
  requirePermission('workers:manage'),
  workforceController.updateWorkerHandler,
);
workerRouter.post(
  '/:id/account',
  requirePermission('workers:manage', 'users:manage'),
  workforceController.createWorkerAccountHandler,
);

export const assignmentRouter = Router();
assignmentRouter.use(authenticate);

assignmentRouter.get(
  '/',
  requirePermission('assignments:read'),
  workforceController.listAssignmentsHandler,
);
assignmentRouter.post(
  '/',
  requirePermission('assignments:manage'),
  workforceController.createAssignmentHandler,
);
assignmentRouter.post(
  '/bulk',
  requirePermission('assignments:manage'),
  workforceController.bulkAssignHandler,
);
assignmentRouter.post(
  '/bulk-range',
  requirePermission('assignments:manage'),
  workforceController.bulkRangeAssignHandler,
);
assignmentRouter.post(
  '/transfer',
  requirePermission('assignments:manage'),
  workforceController.transferAssignmentHandler,
);
assignmentRouter.post(
  '/:id/end',
  requirePermission('assignments:manage'),
  workforceController.endAssignmentHandler,
);
