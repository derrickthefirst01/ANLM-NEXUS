import type { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';

export async function workerDashboardHandler(req: Request, res: Response): Promise<void> {
  res.json({ dashboard: await dashboardService.getWorkerDashboard(req.auth!) });
}
