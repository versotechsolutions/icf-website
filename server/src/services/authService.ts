import { createHash, randomBytes } from 'node:crypto';
import { pool } from '../db/pool.js';
import * as admins from '../repositories/adminRepository.js';
import { unauthorized } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const HOUR = 60 * 60 * 1000;
const SESSION = 12 * HOUR;
const REMEMBERED_SESSION = 14 * 24 * HOUR;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Checked when the email is unknown, so the response time does not reveal which emails exist.
const decoyHash = hashPassword(randomBytes(16).toString('hex'));

export async function signIn(email: string, password: string, remember: boolean) {
  const found = await admins.findByEmail(pool, email);
  const ok = await verifyPassword(password, found?.passwordHash ?? (await decoyHash));
  if (!found || !ok) throw unauthorized('The email or password is not correct.');

  const token = randomBytes(32).toString('base64url');
  const maxAge = remember ? REMEMBERED_SESSION : SESSION;
  await admins.startSession(pool, found.id, hashToken(token), new Date(Date.now() + maxAge));
  return { token, maxAge: remember ? maxAge : undefined, admin: { id: found.id, email: found.email, name: found.name } };
}

export const adminForToken = async (token: unknown) => (typeof token === 'string' && token ? admins.findBySession(pool, hashToken(token)) : undefined);

export async function signOut(token: unknown) {
  if (typeof token === 'string') await admins.endSession(pool, hashToken(token));
}
