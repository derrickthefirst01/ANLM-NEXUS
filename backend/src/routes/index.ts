import { Router } from 'express';
import { authRouter } from './auth.routes';
import { academicRouter, schoolRouter } from './academic.routes';
import { childRouter } from './child.routes';
import { dashboardRouter } from './dashboard.routes';
import { developerRouter, publicRouter } from './developer.routes';
import { downloadsRouter } from './downloads.routes';
import { documentRouter } from './document.routes';
import { attendanceRouter, eventRouter } from './event.routes';
import { healthRouter } from './health.routes';
import { branchRouter, organizationRouter } from './organization.routes';
import { reportRouter } from './report.routes';
import { roleRouter } from './role.routes';
import { userRouter } from './user.routes';
import {
  assignmentRouter,
  sponsorRouter,
  sponsorshipRouter,
  workerRouter,
} from './workforce.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/public', publicRouter);
apiRouter.use('/public/downloads', downloadsRouter);
apiRouter.use('/developer', developerRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/roles', roleRouter);
apiRouter.use('/organization', organizationRouter);
apiRouter.use('/branches', branchRouter);
apiRouter.use('/children', childRouter);
apiRouter.use('/sponsors', sponsorRouter);
apiRouter.use('/sponsorships', sponsorshipRouter);
apiRouter.use('/workers', workerRouter);
apiRouter.use('/assignments', assignmentRouter);
apiRouter.use('/schools', schoolRouter);
apiRouter.use('/academics', academicRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use('/attendance', attendanceRouter);
apiRouter.use('/documents', documentRouter);
apiRouter.use('/reports', reportRouter);
apiRouter.use('/dashboard', dashboardRouter);
