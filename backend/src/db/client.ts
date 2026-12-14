import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleLite } from 'drizzle-orm/pglite';
import { drizzle as drizzleNode, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { env, isTest } from '../config/env';
import { logger } from '../config/logger';
import * as schema from './schema';
import { SCHEMA_SQL } from './schema-sql';

export type Database = NodePgDatabase<typeof schema>;

let db: Database | null = null;
let pool: Pool | null = null;
let lite: PGlite | null = null;
let connected = false;

export function newId(): string {
  return randomUUID();
}

export async function connectDb(): Promise<Database> {
  if (db) return db;

  const useServer = Boolean(env.DATABASE_URL && !env.DATABASE_URL.startsWith('pglite://'));

  if (useServer) {
    pool = new Pool({ connectionString: env.DATABASE_URL, max: 10 });
    pool.on('error', (err) => logger.error({ err }, 'PostgreSQL pool error'));
    db = drizzleNode(pool, { schema });
    await pool.query(SCHEMA_SQL);
    logger.info({ db: 'postgres' }, 'PostgreSQL connected');
  } else {
    // No server configured: run the real PostgreSQL engine embedded (PGlite),
    // persisted on disk. Set DATABASE_URL to point at a full PostgreSQL server.
    const dataDir = isTest ? undefined : path.resolve(process.cwd(), env.PGDATA_DIR);
    lite = await PGlite.create(dataDir);
    await lite.exec(SCHEMA_SQL);
    db = drizzleLite(lite, { schema }) as unknown as Database;
    logger.info({ dir: dataDir ?? ':memory:' }, 'Embedded PostgreSQL ready');
  }

  connected = true;
  return db;
}

export function getDb(): Database {
  if (!db) throw new Error('Database is not initialised. Call connectDb() first.');
  return db;
}

export async function disconnectDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (lite) {
    await lite.close();
    lite = null;
  }
  db = null;
  connected = false;
}

export function dbState(): 'connected' | 'disconnected' {
  return connected ? 'connected' : 'disconnected';
}

export async function pingDb(): Promise<boolean> {
  if (!db) return false;
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    return false;
  }
}

export { schema };
