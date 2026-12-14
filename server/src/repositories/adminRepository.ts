import type { Db } from '../db/pool.js';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
}

export async function findByEmail(db: Db, email: string) {
  const { rows } = await db.query<AdminUser & { passwordHash: string }>(
    'SELECT id, email, name, password_hash AS "passwordHash" FROM admin_users WHERE lower(email) = lower($1) AND is_active',
    [email],
  );
  return rows.at(0);
}

/** Creates the admin, or resets the password of an existing one and ends their sessions. */
export async function saveAdmin(db: Db, admin: { email: string; name: string; passwordHash: string }) {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO admin_users (email, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (lower(email)) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash
     RETURNING id`,
    [admin.email, admin.name, admin.passwordHash],
  );
  await endAccess(db, rows[0].id);
}

/** Signs the admin out everywhere, except the session to keep, and cancels unused reset links. */
async function endAccess(db: Db, adminId: string, keepSession = '') {
  await db.query('DELETE FROM admin_sessions WHERE admin_id = $1 AND token_hash <> $2', [adminId, keepSession]);
  await db.query('DELETE FROM admin_password_resets WHERE admin_id = $1', [adminId]);
}

export async function setPassword(db: Db, adminId: string, passwordHash: string, keepSession?: string) {
  await db.query('UPDATE admin_users SET password_hash = $2 WHERE id = $1', [adminId, passwordHash]);
  await endAccess(db, adminId, keepSession);
}

export async function saveReset(db: Db, adminId: string, tokenHash: string, expiresAt: Date) {
  await db.query('DELETE FROM admin_password_resets WHERE expires_at < now()');
  await db.query('INSERT INTO admin_password_resets (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, adminId, expiresAt]);
}

/** Uses up a reset link. Returns its admin, or undefined when the link is unknown, used or expired. */
export async function useReset(db: Db, tokenHash: string) {
  const { rows } = await db.query<{ adminId: string }>(
    `DELETE FROM admin_password_resets r USING admin_users a
      WHERE r.token_hash = $1 AND r.expires_at > now() AND a.id = r.admin_id AND a.is_active
      RETURNING a.id AS "adminId"`,
    [tokenHash],
  );
  return rows.at(0)?.adminId;
}

export async function startSession(db: Db, adminId: string, tokenHash: string, expiresAt: Date) {
  await db.query('DELETE FROM admin_sessions WHERE expires_at < now()');
  await db.query('INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, adminId, expiresAt]);
  await db.query('UPDATE admin_users SET last_login_at = now() WHERE id = $1', [adminId]);
}

export async function findBySession(db: Db, tokenHash: string) {
  const { rows } = await db.query<AdminUser>(
    `SELECT a.id, a.email, a.name FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND a.is_active`,
    [tokenHash],
  );
  return rows.at(0);
}

export async function endSession(db: Db, tokenHash: string) {
  await db.query('DELETE FROM admin_sessions WHERE token_hash = $1', [tokenHash]);
}
