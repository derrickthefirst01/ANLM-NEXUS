import type { Request, Response } from 'express';
import {
  archiveChildSchema,
  childStatusChangeSchema,
  createChildSchema,
  deleteChildSchema,
  guardianInputSchema,
  guardianUpdateSchema,
  paginationQuerySchema,
  restoreChildSchema,
  transferChildSchema,
  updateChildSchema,
} from '@anlm/shared';
import * as childService from '../services/child.service';
import { listChildrenQuerySchema } from '../validators/child.validators';
import { guardianParamsSchema, idParamSchema } from '../validators/common';

export async function listChildrenHandler(req: Request, res: Response): Promise<void> {
  const query = listChildrenQuerySchema.parse(req.query);
  const result = await childService.listChildren(req.auth!, query);
  res.json(result);
}

export async function getChildHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const child = await childService.getChild(req.auth!, id);
  res.json({ child });
}

export async function createChildHandler(req: Request, res: Response): Promise<void> {
  const input = createChildSchema.parse(req.body);
  const child = await childService.createChild(req.auth!, input);
  res.status(201).json({ child });
}

export async function updateChildHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = updateChildSchema.parse(req.body);
  const child = await childService.updateChild(req.auth!, id, input);
  res.json({ child });
}

export async function changeChildStatusHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = childStatusChangeSchema.parse(req.body);
  const child = await childService.changeChildStatus(req.auth!, id, input);
  res.json({ child });
}

export async function transferChildHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = transferChildSchema.parse(req.body);
  const child = await childService.transferChild(req.auth!, id, input);
  res.json({ child });
}

export async function archiveChildHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = archiveChildSchema.parse(req.body);
  const child = await childService.archiveChild(req.auth!, id, input);
  res.json({ child });
}

export async function restoreChildHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = restoreChildSchema.parse(req.body ?? {});
  const child = await childService.restoreChild(req.auth!, id, input);
  res.json({ child });
}

export async function deleteChildHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = deleteChildSchema.parse(req.body);
  await childService.deleteChild(req.auth!, id, input);
  res.status(204).end();
}

export async function listChildHistoryHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const { page, pageSize } = paginationQuerySchema.parse(req.query);
  const result = await childService.listChildHistory(req.auth!, id, page, Math.min(pageSize, 100));
  res.json(result);
}

export async function addGuardianHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = guardianInputSchema.parse(req.body);
  const child = await childService.addGuardian(req.auth!, id, input);
  res.status(201).json({ child });
}

export async function updateGuardianHandler(req: Request, res: Response): Promise<void> {
  const { id, guardianId } = guardianParamsSchema.parse(req.params);
  const input = guardianUpdateSchema.parse(req.body);
  const child = await childService.updateGuardian(req.auth!, id, guardianId, input);
  res.json({ child });
}

export async function removeGuardianHandler(req: Request, res: Response): Promise<void> {
  const { id, guardianId } = guardianParamsSchema.parse(req.params);
  const child = await childService.removeGuardian(req.auth!, id, guardianId);
  res.json({ child });
}
