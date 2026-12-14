import type { Request, Response } from 'express';
import {
  academicRecordInputSchema,
  academicRecordUpdateSchema,
  schoolCreateSchema,
  schoolUpdateSchema,
} from '@anlm/shared';
import * as academicService from '../services/academic.service';
import * as schoolService from '../services/school.service';
import {
  listAcademicsQuerySchema,
  listSchoolsQuerySchema,
  missingAcademicsQuerySchema,
} from '../validators/academic.validators';
import { idParamSchema } from '../validators/common';

export async function listSchoolsHandler(req: Request, res: Response): Promise<void> {
  const query = listSchoolsQuerySchema.parse(req.query);
  res.json(
    await schoolService.listSchools(req.auth!, {
      ...query,
      pageSize: Math.min(query.pageSize, 100),
    }),
  );
}

export async function schoolOptionsHandler(req: Request, res: Response): Promise<void> {
  res.json({ schools: await schoolService.listSchoolOptions(req.auth!) });
}

export async function getSchoolHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ school: await schoolService.getSchool(req.auth!, id) });
}

export async function createSchoolHandler(req: Request, res: Response): Promise<void> {
  const input = schoolCreateSchema.parse(req.body);
  res.status(201).json({ school: await schoolService.createSchool(req.auth!, input) });
}

export async function updateSchoolHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = schoolUpdateSchema.parse(req.body);
  res.json({ school: await schoolService.updateSchool(req.auth!, id, input) });
}

export async function listAcademicsHandler(req: Request, res: Response): Promise<void> {
  const query = listAcademicsQuerySchema.parse(req.query);
  res.json(
    await academicService.listAcademicRecords(req.auth!, {
      ...query,
      pageSize: Math.min(query.pageSize, 100),
    }),
  );
}

export async function childAcademicsHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  res.json({ records: await academicService.listChildAcademicRecords(req.auth!, id) });
}

export async function createAcademicRecordHandler(req: Request, res: Response): Promise<void> {
  const input = academicRecordInputSchema.parse(req.body);
  res.status(201).json({ record: await academicService.createAcademicRecord(req.auth!, input) });
}

export async function updateAcademicRecordHandler(req: Request, res: Response): Promise<void> {
  const { id } = idParamSchema.parse(req.params);
  const input = academicRecordUpdateSchema.parse(req.body);
  res.json({ record: await academicService.updateAcademicRecord(req.auth!, id, input) });
}

export async function missingAcademicsHandler(req: Request, res: Response): Promise<void> {
  const query = missingAcademicsQuerySchema.parse(req.query);
  res.json({ items: await academicService.listMissingAcademicRecords(req.auth!, query) });
}

export async function gradingScaleHandler(req: Request, res: Response): Promise<void> {
  res.json({ scale: await academicService.getGradingScale(req.auth!.organizationId) });
}
