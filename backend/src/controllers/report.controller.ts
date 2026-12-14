import type { Request, Response } from 'express';
import {
  reportRequestSchema,
  reportReviewSchema,
  reportSubmitSchema,
} from '@anlm/shared';
import * as reportService from '../services/report.service';
import * as submissionService from '../services/report-submission.service';
import {
  listSubmissionsQuerySchema,
  reportExportSchema,
} from '../validators/report.validators';
import { idParamSchema } from '../validators/common';

export async function previewReportHandler(req: Request, res: Response): Promise<void> {
  const input = reportRequestSchema.parse(req.body);
  res.json({ report: await reportService.buildReport(req.auth!, input) });
}

export async function exportReportHandler(req: Request, res: Response): Promise<void> {
  const { format, ...request } = reportExportSchema.parse(req.body);
  const file = await reportService.exportReport(req.auth!, request, format);
  res.setHeader('Content-Type', file.contentType);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(file.buffer);
}

export async function listSubmissionsHandler(req: Request, res: Response): Promise<void> {
  const query = listSubmissionsQuerySchema.parse(req.query);
  res.json(
    await submissionService.listSubmissions(req.auth!, {
      ...query,
      pageSize: Math.min(query.pageSize, 100),
    }),
  );
}

export async function createSubmissionHandler(req: Request, res: Response): Promise<void> {
  const input = reportSubmitSchema.parse(req.body);
  res
    .status(201)
    .json({ submission: await submissionService.createSubmission(req.auth!, input) });
}

export async function getSubmissionHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ submission: await submissionService.getSubmission(req.auth!, id) });
}

export async function submitDraftHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ submission: await submissionService.submitDraft(req.auth!, id) });
}

export async function reviewSubmissionHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = reportReviewSchema.parse(req.body);
  res.json({ submission: await submissionService.reviewSubmission(req.auth!, id, input) });
}
