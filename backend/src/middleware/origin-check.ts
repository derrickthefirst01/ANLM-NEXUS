import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function normalize(value: string): string {
  return value.replace(/\/$/, '').toLowerCase();
}

const allowedOrigins = new Set(
  [env.CLIENT_ORIGIN, env.APP_URL].map((origin) => normalize(origin)),
);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated mutations.
 * Combined with SameSite=Lax cookies, state-changing requests must originate
 * from the configured application origin (or the same host).
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Non-browser clients (curl, server-to-server) omit Origin. Cookie-authenticated
    // browser mutations always include it in modern browsers.
    next();
    return;
  }

  if (allowedOrigins.has(normalize(origin))) {
    next();
    return;
  }

  const host = req.headers.host;
  if (host) {
    try {
      if (new URL(origin).host.toLowerCase() === host.toLowerCase()) {
        next();
        return;
      }
    } catch {
      // fall through to rejection
    }
  }

  next(new AppError(403, 'INVALID_ORIGIN', 'Request origin is not allowed'));
};
