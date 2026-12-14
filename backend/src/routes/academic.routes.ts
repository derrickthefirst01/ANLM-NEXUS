import { Router } from 'express';
import * as academicController from '../controllers/academic.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const schoolRouter = Router();
schoolRouter.use(authenticate);

schoolRouter.get(
  '/',
  requirePermission('children:read'),
  academicController.listSchoolsHandler,
);
schoolRouter.get(
  '/options',
  requirePermission('academics:read'),
  academicController.schoolOptionsHandler,
);
schoolRouter.post(
  '/',
  requirePermission('academics:write'),
  academicController.createSchoolHandler,
);
schoolRouter.get(
  '/:id',
  requirePermission('children:read'),
  academicController.getSchoolHandler,
);
schoolRouter.patch(
  '/:id',
  requirePermission('academics:write'),
  academicController.updateSchoolHandler,
);

export const academicRouter = Router();
academicRouter.use(authenticate);

academicRouter.get(
  '/',
  requirePermission('academics:read'),
  academicController.listAcademicsHandler,
);
academicRouter.get(
  '/missing',
  requirePermission('academics:read'),
  academicController.missingAcademicsHandler,
);
academicRouter.get(
  '/grading-scale',
  requirePermission('academics:read'),
  academicController.gradingScaleHandler,
);
academicRouter.get(
  '/child/:id',
  requirePermission('academics:read'),
  academicController.childAcademicsHandler,
);
academicRouter.post(
  '/',
  requirePermission('academics:write'),
  academicController.createAcademicRecordHandler,
);
academicRouter.patch(
  '/:id',
  requirePermission('academics:write'),
  academicController.updateAcademicRecordHandler,
);
