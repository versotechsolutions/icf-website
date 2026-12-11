import type { Db } from '../db/pool.js';
import type { PaymentListQuery, paymentStatuses } from '../validation/registrations.js';

export type PaymentStatus = (typeof paymentStatuses)[number];

/** Matches the rows of the admin Payment status table. */
export interface Payment {
  id: string;
  txn: string;
  registrationId: string;
  regRef: string;
  name: string;
  region: 'Indian' | 'International';
  method: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  bankReference: string | null;
  receivedOn: string | null;
  createdAt: Date;
}

const FROM = `
    FROM payments pay
    JOIN registrations r ON r.id = pay.registration_id
    JOIN participants p ON p.id = r.participant_id
    JOIN conferences c ON c.id = r.conference_id`;

const SELECT = `
  SELECT pay.id, pay.reference AS txn, r.id AS "registrationId", r.reference AS "regRef", p.full_name AS name,
         CASE WHEN p.country_code = 'IN' THEN 'Indian' ELSE 'International' END AS region,
         pay.method, pay.amount, pay.currency, pay.status, pay.bank_reference AS "bankReference", pay.received_on AS "receivedOn", pay.created_at AS "createdAt"
  ${FROM}`;

export async function list(db: Db, q: PaymentListQuery) {
  const where = `
    ($1::text IS NULL OR c.slug = $1) AND ($2::text IS NULL OR pay.status = $2)
    AND ($3::text IS NULL OR (p.country_code = 'IN') = ($3 = 'Indian'))`;
  const params = [q.conference || null, q.status ?? null, q.region ?? null];
  const count = await db.query<{ total: number }>(`SELECT count(*)::int AS total ${FROM} WHERE ${where}`, params);
  const { rows } = await db.query<Payment>(`${SELECT} WHERE ${where} ORDER BY pay.created_at DESC, pay.id LIMIT $4 OFFSET $5`, [...params, q.pageSize, (q.page - 1) * q.pageSize]);
  return { items: rows, total: count.rows[0].total };
}

export async function findById(db: Db, id: string) {
  const { rows } = await db.query<Payment>(`${SELECT} WHERE pay.id = $1`, [id]);
  return rows.at(0);
}

export async function findByRegistration(db: Db, registrationId: string) {
  const { rows } = await db.query<Payment>(`${SELECT} WHERE pay.registration_id = $1 ORDER BY pay.created_at`, [registrationId]);
  return rows;
}

export async function history(db: Db, paymentId: string) {
  const { rows } = await db.query<{ from: string; to: string; note: string | null; changedBy: string | null; createdAt: Date }>(
    `SELECT h.from_status AS "from", h.to_status AS "to", h.note, a.name AS "changedBy", h.created_at AS "createdAt"
       FROM payment_status_history h LEFT JOIN admin_users a ON a.id = h.changed_by
      WHERE h.payment_id = $1 ORDER BY h.id`,
    [paymentId],
  );
  return rows;
}

/** Every registration starts with one pending payment for its fee. */
export async function insertPending(db: Db, registrationId: string) {
  await db.query('INSERT INTO payments (registration_id, amount, currency) SELECT id, amount, currency FROM registrations WHERE id = $1', [registrationId]);
}

export async function setStatus(
  db: Db,
  payment: Payment,
  change: { status: PaymentStatus; bankReference?: string | null; receivedOn?: string | null; note?: string | null; adminId: string },
) {
  await db.query(
    'UPDATE payments SET status = $2, bank_reference = coalesce($3, bank_reference), received_on = coalesce($4, received_on) WHERE id = $1',
    [payment.id, change.status, change.bankReference ?? null, change.receivedOn ?? null],
  );
  await db.query('INSERT INTO payment_status_history (payment_id, from_status, to_status, note, changed_by) VALUES ($1, $2, $3, $4, $5)', [
    payment.id,
    payment.status,
    change.status,
    change.note ?? null,
    change.adminId,
  ]);
}
