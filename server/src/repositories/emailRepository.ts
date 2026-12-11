import type { Db } from '../db/pool.js';

export interface EmailTemplate {
  id: string;
  name: string;
  trigger: string;
  subject: string;
  body: string;
  enabled: boolean;
}

const SELECT = 'SELECT id, name, trigger, subject, body, is_enabled AS enabled FROM email_templates';

export async function listTemplates(db: Db) {
  const { rows } = await db.query<EmailTemplate>(`${SELECT} ORDER BY name`);
  return rows;
}

export async function findTemplate(db: Db, id: string) {
  const { rows } = await db.query<EmailTemplate>(`${SELECT} WHERE id = $1`, [id]);
  return rows.at(0);
}

export async function updateTemplate(db: Db, id: string, t: { subject: string; body: string; enabled: boolean }) {
  const { rowCount } = await db.query('UPDATE email_templates SET subject = $2, body = $3, is_enabled = $4 WHERE id = $1', [id, t.subject, t.body, t.enabled]);
  return rowCount === 1;
}

export async function queue(db: Db, n: { templateId: string; registrationId: string; recipient: string; subject: string; body: string }) {
  await db.query('INSERT INTO email_notifications (template_id, registration_id, recipient, subject, body) VALUES ($1, $2, $3, $4, $5)', [
    n.templateId,
    n.registrationId,
    n.recipient,
    n.subject,
    n.body,
  ]);
}

export async function listNotifications(db: Db, page: number, pageSize: number) {
  const count = await db.query<{ total: number }>('SELECT count(*)::int AS total FROM email_notifications');
  const { rows } = await db.query(
    `SELECT n.id, t.name AS template, n.recipient AS "to", n.subject, n.status, n.created_at AS "createdAt"
       FROM email_notifications n LEFT JOIN email_templates t ON t.id = n.template_id
      ORDER BY n.created_at DESC, n.id DESC LIMIT $1 OFFSET $2`,
    [pageSize, (page - 1) * pageSize],
  );
  return { items: rows, total: count.rows[0].total };
}
