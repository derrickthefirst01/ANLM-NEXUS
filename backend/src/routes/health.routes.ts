import { Router } from 'express';
import type { HealthDto } from '@anlm/shared';
import { dbState } from '../config/db';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const database = dbState();
  const body: HealthDto = {
    status: database === 'connected' ? 'ok' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    database,
    timestamp: new Date().toISOString(),
  };
  res.status(body.status === 'ok' ? 200 : 503).json(body);
});
