/** Confirms that the API can reach the database. Prints no credentials. */
import { pool } from '../src/db/pool.js';

try {
  const { rows } = await pool.query<{ database: string; version: string; tables: number }>(`
    SELECT current_database() AS database, current_setting('server_version') AS version,
           (SELECT count(*)::int FROM information_schema.tables WHERE table_schema = 'public') AS tables`);
  console.log(`Connected to "${rows[0].database}" (PostgreSQL ${rows[0].version}, ${rows[0].tables} tables).`);
} catch (err) {
  console.error(`Could not connect: ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
