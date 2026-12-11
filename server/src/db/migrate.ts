import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { withTransaction } from './pool.js';

const folder = new URL('../../migrations/', import.meta.url);
/** Any fixed number: it makes two migration runs at the same time wait for each other. */
const LOCK_ID = 724_001;

/**
 * Applies every migrations/*.sql file that has not run yet, in name order, in one transaction:
 * either all of them succeed or the database is left as it was. Safe to run again at any time.
 */
export const migrate = () =>
  withTransaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    const { rows } = await db.query<{ name: string; checksum: string }>('SELECT name, checksum FROM schema_migrations');
    const done = new Map(rows.map((r) => [r.name, r.checksum]));

    const applied: string[] = [];
    for (const name of (await readdir(folder)).filter((f) => f.endsWith('.sql')).sort()) {
      const sql = (await readFile(new URL(name, folder), 'utf8')).replace(/\r\n/g, '\n');
      const checksum = createHash('sha256').update(sql).digest('hex');
      if (done.has(name)) {
        if (done.get(name) !== checksum) throw new Error(`${name} was changed after it was applied. Add a new migration file instead.`);
        continue;
      }
      await db.query(sql);
      await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [name, checksum]);
      applied.push(name);
    }
    return applied;
  });
