import pg, { type Pool, type PoolClient, type QueryResultRow } from 'pg';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const { Pool: PgPool } = pg;

export type DbClient = PoolClient;
export type Queryable = Pool | PoolClient;
export type { QueryResultRow };

export const pool: Pool = new PgPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  max: env.DB_POOL_LIMIT,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
});

pool.on('error', (err: Error) => {
  logger.error({ err: err.message }, 'Unexpected idle PostgreSQL client error');
});

export async function withTransaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDbHealth(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
