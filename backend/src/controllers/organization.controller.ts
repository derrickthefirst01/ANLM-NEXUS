import type { Request, Response } from 'express';
import { createBranchSchema, updateBranchSchema, updateOrganizationSchema } from '@anlm/shared';
import * as organizationService from '../services/organization.service';
import { idParamSchema } from '../validators/common';

export async function getOrganizationHandler(req: Request, res: Response): Promise<void> {
  const organization = await organizationService.getOrganization(req.auth!);
  res.json({ organization });
}

export async function updateOrganizationHandler(req: Request, res: Response): Promise<void> {
  const input = updateOrganizationSchema.parse(req.body);
  const organization = await organizationService.updateOrganization(req.auth!, input);
  res.json({ organization });
}

export async function listBranchesHandler(req: Request, res: Response): Promise<void> {
  const branches = await organizationService.listBranches(req.auth!);
  res.json({ branches });
}

export async function createBranchHandler(req: Request, res: Response): Promise<void> {
  const input = createBranchSchema.parse(req.body);
  const branch = await organizationService.createBranch(req.auth!, input);
  res.status(201).json({ branch });
}

export async function updateBranchHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = updateBranchSchema.parse(req.body);
  const branch = await organizationService.updateBranch(req.auth!, id, input);
  res.json({ branch });
}
