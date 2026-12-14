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

/** An empty line in .env counts as "not set". */
const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(0).default(4000),
    DATABASE_URL: databaseUrl,
    DB_POOL_MAX: z.coerce.number().int().min(1).default(10),
    WEB_ORIGINS: z
      .string()
      .default('http://localhost:5173,http://localhost:4173')
      .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    SMTP_HOST: optional,
    SMTP_PORT: z.coerce.number().int().min(1).default(465),
    SMTP_USER: optional,
    SMTP_PASSWORD: optional,
    EMAIL_FROM: optional,
    SUPPORT_EMAIL: optional.pipe(z.email('must be an email address').optional()),
  })
  .superRefine((v, ctx) => {
    if (v.SMTP_HOST && !v.EMAIL_FROM) ctx.addIssue({ code: 'custom', path: ['EMAIL_FROM'], message: 'is required when SMTP_HOST is set' });
    if (v.SMTP_HOST && !v.SUPPORT_EMAIL) ctx.addIssue({ code: 'custom', path: ['SUPPORT_EMAIL'], message: 'is required when SMTP_HOST is set' });
    if (v.SMTP_USER && !v.SMTP_PASSWORD) ctx.addIssue({ code: 'custom', path: ['SMTP_PASSWORD'], message: 'is required when SMTP_USER is set' });
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Names and reasons only: values may be secrets.
  const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')} ${i.message}`).join('\n');
  console.error(`Invalid configuration. Check server/.env (see .env.example):\n${problems}`);
  process.exit(1);
}

export const env = parsed.data;
