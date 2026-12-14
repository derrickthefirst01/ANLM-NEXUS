import type { Request, Response } from 'express';
import {
  adminSetPasswordSchema,
  createUserSchema,
  updateUserSchema,
} from '@anlm/shared';
import * as userService from '../services/user.service';
import { idParamSchema } from '../validators/common';
import { listUsersQuerySchema } from '../validators/user.validators';

export async function listUsersHandler(req: Request, res: Response): Promise<void> {
  const query = listUsersQuerySchema.parse(req.query);
  const result = await userService.listUsers(req.auth!, query);
  res.json(result);
}

export async function createUserHandler(req: Request, res: Response): Promise<void> {
  const input = createUserSchema.parse(req.body);
  const user = await userService.createUser(req.auth!, input);
  res.status(201).json({ user });
}

export async function updateUserHandler(req: Request, res: Response): Promise<void> {
  const input = updateUserSchema.parse(req.body);
  const { id } = idParamSchema.parse(req.params);
  const user = await userService.updateUser(req.auth!, id, input);
  res.json({ user });
}

export async function resetPasswordHandler(req: Request, res: Response): Promise<void> {
  const input = adminSetPasswordSchema.parse(req.body);
  const { id } = idParamSchema.parse(req.params);
  await userService.adminSetPassword(req.auth!, id, input);
  res.json({ success: true });
}

export async function deleteUserHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  await userService.deleteUser(req.auth!, id);
  res.status(204).end();
}

export async function listRolesHandler(req: Request, res: Response): Promise<void> {
  const roles = await userService.listRoles(req.auth!);
  res.json({ roles });
}
