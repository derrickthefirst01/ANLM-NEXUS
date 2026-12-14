import { Router } from 'express';
import * as reportController from '../controllers/report.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const reportRouter = Router();
reportRouter.use(authenticate);

reportRouter.post(
  '/preview',
  requirePermission('reports:read'),
  reportController.previewReportHandler,
);
reportRouter.post(
  '/export',
  requirePermission('reports:export'),
  reportController.exportReportHandler,
);

reportRouter.get(
  '/submissions',
  requirePermission('reports:read'),
  reportController.listSubmissionsHandler,
);
reportRouter.post(
  '/submissions',
  requirePermission('reports:read'),
  reportController.createSubmissionHandler,
);
reportRouter.get(
  '/submissions/:id',
  requirePermission('reports:read'),
  reportController.getSubmissionHandler,
);
reportRouter.patch(
  '/submissions/:id/submit',
  requirePermission('reports:read'),
  reportController.submitDraftHandler,
);
reportRouter.post(
  '/submissions/:id/review',
  requirePermission('reports:approve'),
  reportController.reviewSubmissionHandler,
);
