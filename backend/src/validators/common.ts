import { z } from 'zod';

export const idParamSchema = z.object({ id: z.string().trim().min(1).max(64) });

export const guardianParamsSchema = z.object({
  id: z.string().trim().min(1).max(64),
  guardianId: z.string().trim().min(1).max(64),
});
