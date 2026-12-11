import pg from 'pg';
import { env } from '../config/env.js';

// Keep dates as 'yyyy-mm-dd' text (a JS Date would shift with the time zone) and money as a number.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  // Neon may need a few seconds to wake up after a quiet period.
  connectionTimeoutMillis: 15_000,
});

// Neon closes idle connections when it suspends. Without a listener that would stop the process.
pool.on('error', (err) => console.error('Idle database connection closed:', err.message));

/** Either the pool or a client inside a transaction. */
export type Db = pg.Pool | pg.PoolClient;

export async function withTransaction<T>(work: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch((e: Error) => (broken = e));
    throw err;
  } finally {
    client.release(broken);
  }
}
