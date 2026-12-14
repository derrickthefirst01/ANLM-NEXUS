import { Router } from 'express';
import * as eventController from '../controllers/event.controller';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';

export const eventRouter = Router();
eventRouter.use(authenticate);

eventRouter.get('/', requirePermission('events:read'), eventController.listEventsHandler);
eventRouter.post('/', requirePermission('events:manage'), eventController.createEventHandler);
eventRouter.get('/:id', requirePermission('events:read'), eventController.getEventHandler);
eventRouter.patch('/:id', requirePermission('events:manage'), eventController.updateEventHandler);
eventRouter.get(
  '/:id/attendance',
  requirePermission('attendance:read'),
  eventController.eventAttendanceHandler,
);

export const attendanceRouter = Router();
attendanceRouter.use(authenticate);

attendanceRouter.post(
  '/',
  requirePermission('attendance:record'),
  eventController.recordAttendanceHandler,
);
attendanceRouter.post(
  '/sync',
  requirePermission('attendance:record'),
  eventController.syncAttendanceHandler,
);
attendanceRouter.get(
  '/child/:id',
  requirePermission('attendance:read'),
  eventController.childAttendanceHandler,
);
attendanceRouter.patch(
  '/:id',
  requirePermission('attendance:correct'),
  eventController.correctAttendanceHandler,
);
