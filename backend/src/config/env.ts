import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  PGDATA_DIR: z.string().min(1).default('data/postgres'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32)
    .default('dev-only-access-secret-change-me-before-production-1234567890'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  COOKIE_SECURE: z.enum(['auto', 'true', 'false']).default('auto'),
  COOKIE_DOMAIN: z.string().optional(),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  LOG_LEVEL: z.string().default('info'),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(15),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false'),
  SEED_ADMIN_NAME: z.string().default('System Administrator'),
  SEED_ADMIN_EMAIL: z.string().default('admin@anlmnexus.local'),
  SEED_ADMIN_PASSWORD: z.string().default('ChangeMe#2026'),
  SEED_BRANCH_ADMIN_NAME: z.string().optional(),
  SEED_BRANCH_ADMIN_EMAIL: z.string().optional(),
  SEED_BRANCH_ADMIN_PASSWORD: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

export const cookieSecure =
  env.COOKIE_SECURE === 'auto' ? isProd : env.COOKIE_SECURE === 'true';

if (isProd && env.JWT_ACCESS_SECRET.includes('dev-only')) {
  throw new Error('JWT_ACCESS_SECRET must be configured with a strong secret in production');
}

if (isProd && env.COOKIE_SECURE !== 'true' && !env.APP_URL.startsWith('https://')) {
  // Production without HTTPS will break secure session cookies and PWA features.
  // eslint-disable-next-line no-console
  console.warn(
    'WARNING: production APP_URL is not HTTPS and COOKIE_SECURE is not enabled. Deploy behind HTTPS.',
  );
}
