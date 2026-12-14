import { afterAll, beforeAll } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789-0123456789-0123456789';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.APP_URL = 'http://localhost:5173';
process.env.LOG_LEVEL = 'silent';

beforeAll(async () => {
  const { connectDb } = await import('../src/config/db');
  await connectDb();
});

afterAll(async () => {
  const { disconnectDb } = await import('../src/config/db');
  await disconnectDb();
});
