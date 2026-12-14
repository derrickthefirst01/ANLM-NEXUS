import { Router } from 'express';
import { androidApkHandler, androidInfoHandler } from '../controllers/downloads.controller';

export const downloadsRouter = Router();

downloadsRouter.get('/android/info', androidInfoHandler);
downloadsRouter.get('/android', androidApkHandler);
