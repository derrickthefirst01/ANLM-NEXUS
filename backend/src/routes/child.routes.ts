import { Router } from 'express';
import * as childController from '../controllers/child.controller';
import * as eventController from '../controllers/event.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const childRouter = Router();

childRouter.use(authenticate);

childRouter.get('/', requirePermission('children:read'), childController.listChildrenHandler);
childRouter.post('/', requirePermission('children:write'), childController.createChildHandler);
childRouter.get(
  '/lookup',
  requirePermission('attendance:record'),
  eventController.lookupChildHandler,
);

childRouter.get('/:id', requirePermission('children:read'), childController.getChildHandler);
childRouter.patch('/:id', requirePermission('children:write'), childController.updateChildHandler);
childRouter.get(
  '/:id/history',
  requirePermission('children:read'),
  childController.listChildHistoryHandler,
);

childRouter.patch(
  '/:id/status',
  requirePermission('children:write'),
  childController.changeChildStatusHandler,
);
childRouter.post(
  '/:id/transfer',
  requirePermission('children:write'),
  childController.transferChildHandler,
);
childRouter.post(
  '/:id/archive',
  requirePermission('children:archive'),
  childController.archiveChildHandler,
);
childRouter.post(
  '/:id/restore',
  requirePermission('children:archive'),
  childController.restoreChildHandler,
);
childRouter.delete(
  '/:id',
  requirePermission('children:delete'),
  childController.deleteChildHandler,
);

childRouter.post(
  '/:id/guardians',
  requirePermission('guardians:write'),
  childController.addGuardianHandler,
);
childRouter.patch(
  '/:id/guardians/:guardianId',
  requirePermission('guardians:write'),
  childController.updateGuardianHandler,
);
childRouter.delete(
  '/:id/guardians/:guardianId',
  requirePermission('guardians:write'),
  childController.removeGuardianHandler,
);
