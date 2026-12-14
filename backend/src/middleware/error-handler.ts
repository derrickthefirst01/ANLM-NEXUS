import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { isProd } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../utils/app-error';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error({ err }, 'Request failed');
    }
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Please check the submitted information',
        details: err.flatten(),
      },
    });
    return;
  }

  const maybeDbError = err as { code?: string | number; name?: string; message?: string };
  if (maybeDbError.code === '23505') {
    res.status(409).json({
      error: {
        code: 'DUPLICATE_RECORD',
        message: 'A record with these unique values already exists',
      },
    });
    return;
  }

  if (maybeDbError.code === '23503') {
    res.status(409).json({
      error: {
        code: 'RECORD_IN_USE',
        message: 'This record is still referenced by other data and cannot be changed',
      },
    });
    return;
  }

  if (maybeDbError.code === '22P02') {
    res.status(400).json({
      error: { code: 'INVALID_IDENTIFIER', message: 'Invalid record identifier' },
    });
    return;
  }

  if (maybeDbError.name === 'MulterError') {
    res.status(400).json({
      error: { code: 'UPLOAD_REJECTED', message: maybeDbError.message ?? 'Upload rejected' },
    });
    return;
  }

  logger.error(
    { err, method: req.method, url: req.originalUrl },
    'Unhandled request error',
  );

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: isProd
        ? 'An unexpected error occurred. Please try again.'
        : (maybeDbError.message ?? 'Unexpected error'),
    },
  });
};
