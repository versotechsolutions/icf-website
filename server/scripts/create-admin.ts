/**
 * Creates the admin account, or resets its password:
 *   npm run admin:create -- name@example.com "Full name"
 * Uses ADMIN_PASSWORD when it is set; otherwise generates a password and prints it once.
 */
import { randomBytes } from 'node:crypto';
import { pool, withTransaction } from '../src/db/pool.js';
import { saveAdmin } from '../src/repositories/adminRepository.js';
import { hashPassword } from '../src/utils/password.js';
import { email as emailRule } from '../src/validation/common.js';

const [emailArg, name = 'ICF Administrator'] = process.argv.slice(2);
const email = emailRule.safeParse(emailArg);
const password = process.env.ADMIN_PASSWORD ?? randomBytes(12).toString('base64url');

if (!email.success) {
  console.error('Usage: npm run admin:create -- name@example.com "Full name"');
  process.exitCode = 1;
} else if (password.length < 12) {
  console.error('ADMIN_PASSWORD must have at least 12 characters.');
  process.exitCode = 1;
} else {
  const passwordHash = await hashPassword(password);
  await withTransaction((db) => saveAdmin(db, { email: email.data, name, passwordHash })).finally(() => pool.end());
  console.log(`Admin account saved for ${email.data}.`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Password (shown once, store it safely): ${password}`);
}
