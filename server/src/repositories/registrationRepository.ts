import type { Db } from '../db/pool.js';
import type { RegistrationInput, RegistrationListQuery } from '../validation/registrations.js';
import { containsPattern } from './like.js';

/** Matches the rows of the admin Registrations table. */
export interface Registration {
  id: string;
  ref: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  institution: string;
  conferenceSlug: string;
  conferenceAcronym: string;
  conferenceTitle: string;
  conferenceStartDate: string;
  category: string;
  period: string;
  amount: number;
  currency: string;
  paperTitle: string | null;
  coAuthors: number;
  status: 'Awaiting payment' | 'Confirmed' | 'Cancelled';
  createdAt: Date;
}

const FROM = `
    FROM registrations r
    JOIN participants p ON p.id = r.participant_id
    JOIN countries co ON co.code = p.country_code
    JOIN conferences c ON c.id = r.conference_id
    JOIN registration_categories rc ON rc.id = r.category_id`;

const SELECT = `
  SELECT r.id, r.reference AS ref, p.full_name AS name, p.email, concat_ws(' ', p.phone_code, p.phone) AS phone, co.name AS country, p.institution,
         c.slug AS "conferenceSlug", c.acronym AS "conferenceAcronym", c.title AS "conferenceTitle", c.start_date AS "conferenceStartDate",
         rc.name AS category, r.fee_period AS period, r.amount, r.currency,
         r.paper_title AS "paperTitle", r.co_authors AS "coAuthors", r.status, r.created_at AS "createdAt"
  ${FROM}`;

export async function list(db: Db, q: RegistrationListQuery) {
  const where = `
    ($1::text IS NULL OR c.slug = $1) AND ($2::text IS NULL OR rc.name = $2) AND ($3::text IS NULL OR r.status = $3)
    AND ($4::text IS NULL OR concat_ws(' ', r.reference, p.full_name, p.email, p.institution) ILIKE $4)`;
  const params = [q.conference || null, q.category || null, q.status ?? null, containsPattern(q.keyword)];
  const count = await db.query<{ total: number }>(`SELECT count(*)::int AS total ${FROM} WHERE ${where}`, params);
  const { rows } = await db.query<Registration>(`${SELECT} WHERE ${where} ORDER BY r.created_at DESC, r.id LIMIT $5 OFFSET $6`, [...params, q.pageSize, (q.page - 1) * q.pageSize]);
  return { items: rows, total: count.rows[0].total };
}

export async function findById(db: Db, id: string, lock = false) {
  const { rows } = await db.query<Registration>(`${SELECT} WHERE r.id = $1 ${lock ? 'FOR UPDATE OF r' : ''}`, [id]);
  return rows.at(0);
}

export async function countryCodeByName(db: Db, name: string) {
  const { rows } = await db.query<{ code: string }>('SELECT code FROM countries WHERE lower(name) = lower($1)', [name]);
  return rows.at(0)?.code;
}

export async function feeFor(db: Db, conferenceId: string, category: string) {
  const { rows } = await db.query<{ categoryId: number; isPresenting: boolean; preEnrolment: number; standard: number }>(
    `SELECT rc.id AS "categoryId", rc.is_presenting AS "isPresenting", f.pre_enrolment AS "preEnrolment", f.standard
       FROM conference_fees f JOIN registration_categories rc ON rc.id = f.category_id
      WHERE f.conference_id = $1 AND rc.name = $2`,
    [conferenceId, category],
  );
  return rows.at(0);
}

/** The same person (email and name) registering again keeps one record with their latest contact details. */
export async function saveParticipant(db: Db, r: RegistrationInput, countryCode: string) {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO participants (full_name, email, phone_code, phone, country_code, institution) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (lower(email), lower(full_name)) DO UPDATE
       SET phone_code = excluded.phone_code, phone = excluded.phone, country_code = excluded.country_code, institution = excluded.institution
     RETURNING id`,
    [r.fullName, r.email, r.phoneCode, r.phone, countryCode, r.institution],
  );
  return rows[0].id;
}

export async function insert(
  db: Db,
  r: { conferenceId: string; participantId: string; categoryId: number; feePeriod: string; amount: number; paperTitle: string | null; coAuthors: number },
) {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO registrations (conference_id, participant_id, category_id, fee_period, amount, paper_title, co_authors)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [r.conferenceId, r.participantId, r.categoryId, r.feePeriod, r.amount, r.paperTitle, r.coAuthors],
  );
  return rows[0].id;
}

export async function setStatus(db: Db, id: string, status: Registration['status']) {
  await db.query('UPDATE registrations SET status = $2 WHERE id = $1', [id, status]);
}
