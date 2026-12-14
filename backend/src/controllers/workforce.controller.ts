import type { Request, Response } from 'express';
import {
  assignmentInputSchema,
  bulkAssignmentSchema,
  bulkRangeAssignmentSchema,
  endAssignmentSchema,
  endSponsorshipSchema,
  sponsorInputSchema,
  sponsorshipInputSchema,
  transferAssignmentSchema,
  updateSponsorSchema,
  updateWorkerSchema,
  workerAccountSchema,
  workerInputSchema,
} from '@anlm/shared';
import * as sponsorService from '../services/sponsor.service';
import * as sponsorshipService from '../services/sponsorship.service';
import * as workerService from '../services/worker.service';
import * as assignmentService from '../services/assignment.service';
import {
  listAssignmentsQuerySchema,
  listSponsorshipsQuerySchema,
  listSponsorsQuerySchema,
  listWorkersQuerySchema,
} from '../validators/workforce.validators';
import { idParamSchema } from '../validators/common';

export async function listSponsorsHandler(req: Request, res: Response): Promise<void> {
  const query = listSponsorsQuerySchema.parse(req.query);
  const result = await sponsorService.listSponsors(req.auth!, {
    ...query,
    pageSize: Math.min(query.pageSize, 100),
  });
  res.json(result);
}

export async function getSponsorHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ sponsor: await sponsorService.getSponsor(req.auth!, id) });
}

export async function createSponsorHandler(req: Request, res: Response): Promise<void> {
  const input = sponsorInputSchema.parse(req.body);
  res.status(201).json({ sponsor: await sponsorService.createSponsor(req.auth!, input) });
}

export async function updateSponsorHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = updateSponsorSchema.parse(req.body);
  res.json({ sponsor: await sponsorService.updateSponsor(req.auth!, id, input) });
}

export async function listSponsorshipsHandler(req: Request, res: Response): Promise<void> {
  const query = listSponsorshipsQuerySchema.parse(req.query);
  const result = await sponsorshipService.listSponsorships(req.auth!, {
    ...query,
    pageSize: Math.min(query.pageSize, 100),
  });
  res.json(result);
}

export async function getSponsorshipHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ sponsorship: await sponsorshipService.getSponsorship(req.auth!, id) });
}

export async function createSponsorshipHandler(req: Request, res: Response): Promise<void> {
  const input = sponsorshipInputSchema.parse(req.body);
  res
    .status(201)
    .json({ sponsorship: await sponsorshipService.createSponsorship(req.auth!, input) });
}

export async function endSponsorshipHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = endSponsorshipSchema.parse(req.body ?? {});
  res.json({ sponsorship: await sponsorshipService.endSponsorship(req.auth!, id, input) });
}

export async function listWorkersHandler(req: Request, res: Response): Promise<void> {
  const query = listWorkersQuerySchema.parse(req.query);
  const result = await workerService.listWorkers(req.auth!, {
    ...query,
    pageSize: Math.min(query.pageSize, 100),
  });
  res.json(result);
}

export async function getWorkerHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ worker: await workerService.getWorker(req.auth!, id) });
}

export async function createWorkerHandler(req: Request, res: Response): Promise<void> {
  const input = workerInputSchema.parse(req.body);
  res.status(201).json({ worker: await workerService.createWorker(req.auth!, input) });
}

export async function updateWorkerHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = updateWorkerSchema.parse(req.body);
  res.json({ worker: await workerService.updateWorker(req.auth!, id, input) });
}

export async function createWorkerAccountHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = workerAccountSchema.parse(req.body);
  res
    .status(201)
    .json({ worker: await workerService.createWorkerAccount(req.auth!, id, input) });
}

export async function listAssignmentsHandler(req: Request, res: Response): Promise<void> {
  const query = listAssignmentsQuerySchema.parse(req.query);
  const result = await assignmentService.listAssignments(req.auth!, {
    ...query,
    pageSize: Math.min(query.pageSize, 100),
  });
  res.json(result);
}

export async function createAssignmentHandler(req: Request, res: Response): Promise<void> {
  const input = assignmentInputSchema.parse(req.body);
  res
    .status(201)
    .json({ assignment: await assignmentService.createAssignment(req.auth!, input) });
}

export async function bulkAssignHandler(req: Request, res: Response): Promise<void> {
  const input = bulkAssignmentSchema.parse(req.body);
  res.status(201).json(await assignmentService.bulkAssign(req.auth!, input));
}

export async function bulkRangeAssignHandler(req: Request, res: Response): Promise<void> {
  const input = bulkRangeAssignmentSchema.parse(req.body);
  res.status(201).json(await assignmentService.bulkAssignByRange(req.auth!, input));
}

export async function transferAssignmentHandler(req: Request, res: Response): Promise<void> {
  const input = transferAssignmentSchema.parse(req.body);
  res
    .status(201)
    .json(await assignmentService.transferAssignment(req.auth!, input));
}

export async function endAssignmentHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = endAssignmentSchema.parse(req.body ?? {});
  res.json({ assignment: await assignmentService.endAssignment(req.auth!, id, input) });
}
