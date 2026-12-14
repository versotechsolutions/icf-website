/**
 * Runs the API on a temporary in-memory database with the sample conferences, for the website's
 * smoke tests, and the admin account admin@example.org / test-password-123. It never connects to
 * Neon, and everything saved is lost when it stops.
 */
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const DB_PORT = 54330;

// Set before the configuration is loaded, so these win over server/.env.
Object.assign(process.env, {
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
  DB_POOL_MAX: '1',
  ADMIN_PASSWORD: 'test-password-123',
  SMTP_HOST: '',
});

await new PGLiteSocketServer({ db: new PGlite(), port: DB_PORT, host: '127.0.0.1' }).start();

const cwd = fileURLToPath(new URL('..', import.meta.url));
const run = (...args: string[]) => promisify(execFile)(process.execPath, ['--import', 'tsx', ...args], { cwd });
await run('scripts/migrate.ts');
await run('scripts/seed.ts', '--sample');
await run('scripts/create-admin.ts', 'admin@example.org');

await import('../src/index.js');
