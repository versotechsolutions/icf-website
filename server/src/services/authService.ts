import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { pool, withTransaction } from '../db/pool.js';
import * as admins from '../repositories/adminRepository.js';
import { AppError, invalid, unauthorized } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { canSendEmail, sendEmail } from './mailer.js';

const HOUR = 60 * 60 * 1000;
const SESSION = 12 * HOUR;
const REMEMBERED_SESSION = 14 * 24 * HOUR;

const RESET_MINUTES = 30;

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

/** The session making the change stays signed in. */
export async function changePassword(admin: admins.AdminUser, current: string, next: string, token: string) {
  const found = await admins.findByEmail(pool, admin.email);
  if (!found || !(await verifyPassword(current, found.passwordHash))) {
    throw invalid('The current password is not correct.', { currentPassword: 'The current password is not correct.' });
  }
  const passwordHash = await hashPassword(next);
  await withTransaction((db) => admins.setPassword(db, admin.id, passwordHash, hashToken(token)));
}

async function sendResetLink(email: string) {
  const admin = await admins.findByEmail(pool, email);
  if (!admin) return;
  const token = randomBytes(32).toString('base64url');
  await admins.saveReset(pool, admin.id, hashToken(token), new Date(Date.now() + RESET_MINUTES * 60 * 1000));
  await sendEmail({
    to: admin.email,
    subject: 'Reset your ICF Admin password',
    text: `Dear ${admin.name},

Open this link to choose a new password for ICF Admin:
${env.WEB_ORIGINS[0]}/admin/reset-password#token=${token}

The link works once, for ${RESET_MINUTES} minutes. If you did not ask for it, you can ignore this email: your password has not changed.

International Conference Forum (ICF)`,
  });
}

/** Replies before the work is done, so neither the answer nor its timing shows whether the account exists. */
export function requestPasswordReset(email: string) {
  if (!canSendEmail) throw new AppError(503, 'email_unavailable', 'Password reset by email is not available yet. Contact your website administrator.');
  sendResetLink(email).catch((err: Error) => console.error('Password reset email failed:', err.message));
}

export async function resetPassword(token: string, next: string) {
  const passwordHash = await hashPassword(next);
  await withTransaction(async (db) => {
    const adminId = await admins.useReset(db, hashToken(token));
    if (!adminId) throw invalid('This link has expired or was already used. Ask for a new one.');
    await admins.setPassword(db, adminId, passwordHash);
  });
}
