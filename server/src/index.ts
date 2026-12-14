import { app } from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { sendQueuedEmails } from './services/emailService.js';

const server = app.listen(env.PORT, (err) => {
  if (err) throw err;
  console.log(`ICF API listening on http://localhost:${env.PORT}/api`);
  // Emails left waiting, for example while the email account was not set up.
  void sendQueuedEmails();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => void pool.end()));
}
