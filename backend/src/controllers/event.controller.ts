import type { Request, Response } from 'express';
import {
  attendanceRecordSchema,
  attendanceSyncSchema,
  eventInputSchema,
  eventUpdateSchema,
} from '@anlm/shared';
import * as attendanceService from '../services/attendance.service';
import * as eventService from '../services/event.service';
import {
  childLookupQuerySchema,
  correctAttendanceSchema,
  listEventsQuerySchema,
} from '../validators/event.validators';
import { idParamSchema } from '../validators/common';

export async function listEventsHandler(req: Request, res: Response): Promise<void> {
  const query = listEventsQuerySchema.parse(req.query);
  res.json(
    await eventService.listEvents(req.auth!, {
      ...query,
      pageSize: Math.min(query.pageSize, 100),
    }),
  );
}

export async function getEventHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ event: await eventService.getEvent(req.auth!, id) });
}

export async function createEventHandler(req: Request, res: Response): Promise<void> {
  const input = eventInputSchema.parse(req.body);
  res.status(201).json({ event: await eventService.createEvent(req.auth!, input) });
}

export async function updateEventHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = eventUpdateSchema.parse(req.body);
  res.json({ event: await eventService.updateEvent(req.auth!, id, input) });
}

export async function lookupChildHandler(req: Request, res: Response): Promise<void> {
  const { officialId } = childLookupQuerySchema.parse(req.query);
  res.json({ child: await eventService.lookupChild(req.auth!, officialId) });
}

export async function eventAttendanceHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json(await attendanceService.getEventAttendance(req.auth!, id));
}

export async function recordAttendanceHandler(req: Request, res: Response): Promise<void> {
  const input = attendanceRecordSchema.parse(req.body);
  res.status(201).json({ record: await attendanceService.recordAttendance(req.auth!, input) });
}

export async function syncAttendanceHandler(req: Request, res: Response): Promise<void> {
  const input = attendanceSyncSchema.parse(req.body);
  res.json(await attendanceService.syncAttendance(req.auth!, input));
}

export async function childAttendanceHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json(await attendanceService.getChildAttendance(req.auth!, id));
}

export async function correctAttendanceHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = correctAttendanceSchema.parse(req.body ?? {});
  res.json({ record: await attendanceService.correctAttendance(req.auth!, id, input) });
}
