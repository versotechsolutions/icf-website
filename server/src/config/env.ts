import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
// Variables that are already set (for example by the hosting provider) win over the file.
if (existsSync(envFile)) process.loadEnvFile(envFile);

const isLocalHost = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host);

const databaseUrl = z.string('is required').superRefine((value, ctx) => {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !/^postgres(ql)?:$/.test(url.protocol)) {
    ctx.addIssue('must be a postgresql:// connection string');
  } else if (!isLocalHost(url.hostname) && !['require', 'verify-full'].includes(url.searchParams.get('sslmode') ?? '')) {
    ctx.addIssue('must include sslmode=verify-full (or require) for a remote database');
  }
});

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).default(4000),
  DATABASE_URL: databaseUrl,
  DB_POOL_MAX: z.coerce.number().int().min(1).default(10),
  WEB_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:4173')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Names and reasons only: values may be secrets.
  const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')} ${i.message}`).join('\n');
  console.error(`Invalid configuration. Check server/.env (see .env.example):\n${problems}`);
  process.exit(1);
}

export const env = parsed.data;
