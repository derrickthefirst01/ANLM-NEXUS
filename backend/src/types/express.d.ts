import type { AuthContext } from '../middleware/authenticate';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export {};
