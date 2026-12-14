import type { Db } from '../db/pool.js';
import type { AdminListQuery, ConferenceInput, PublicListQuery } from '../validation/conferences.js';
import { containsPattern } from './like.js';

/** Includes every field of the website's Conference type, so pages can use it unchanged. */
export interface Conference extends Omit<ConferenceInput, 'fees'> {
  id: string;
  slug: string;
  isSample: boolean;
  registrationDeadlines: { pre: string; standard: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConferenceFee {
  category: string;
  preEnrolment: number;
  standard: number;
}

/** API field → table column, for every field an admin can write directly. */
const writable = {
  title: 'title',
  acronym: 'acronym',
  eventType: 'event_type',
  mode: 'mode',
  countryCode: 'country_code',
  city: 'city',
  state: 'state',
  venueName: 'venue_name',
  venueAddress: 'venue_address',
  venueMapUrl: 'venue_map_url',
  venueStatus: 'venue_status',
  startDate: 'start_date',
  endDate: 'end_date',
  startTime: 'start_time',
  timezone: 'timezone',
  aboutTitle: 'about_title',
  description: 'description',
  earlyDeadline: 'early_deadline',
  finalDeadline: 'final_deadline',
  submissionDeadline: 'submission_deadline',
  tags: 'tags',
  status: 'status',
  featured: 'is_featured',
} as const satisfies Partial<Record<keyof ConferenceInput, string>>;

const fields = Object.keys(writable) as (keyof typeof writable)[];
const columns = Object.values(writable);

const SELECT = `
  SELECT c.id, c.slug, t.slug AS "topicSlug", ${fields.map((f) => `c.${writable[f]} AS "${f}"`).join(', ')},
         c.is_sample AS "isSample", c.created_at AS "createdAt", c.updated_at AS "updatedAt",
         CASE WHEN c.early_deadline IS NOT NULL AND c.final_deadline IS NOT NULL
              THEN json_build_object('pre', c.early_deadline, 'standard', c.final_deadline) END AS "registrationDeadlines"
    FROM conferences c
    JOIN topics t ON t.id = c.topic_id
    JOIN countries co ON co.code = c.country_code`;

/** Today in the conference's own time zone. */
const TODAY = '(now() AT TIME ZONE c.timezone)::date';
const LISTED = `c.status = 'Published' AND c.end_date >= ${TODAY}`;

export async function listPublic(db: Db, q: PublicListQuery) {
  const where = `
    ${LISTED}
    AND ($1::text IS NULL OR t.slug = $1)
    AND ($2::text IS NULL OR co.slug = lower($2) OR co.code = upper($2))
    AND ($3::text IS NULL OR to_char(c.start_date, 'YYYY-MM') = $3)
    AND ($4::text IS NULL OR co.continent = $4)
    AND ($5::text IS NULL OR concat_ws(' ', c.title, c.acronym, c.city, co.name) ILIKE $5)`;
  const params = [q.topic || null, q.country || null, q.month || null, q.continent || null, containsPattern(q.keyword)];

  const count = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total FROM conferences c JOIN topics t ON t.id = c.topic_id JOIN countries co ON co.code = c.country_code WHERE ${where}`,
    params,
  );
  const { total } = count.rows[0];
  // An out-of-range page shows the last one, as the website does.
  const page = Math.min(q.page, Math.max(1, Math.ceil(total / q.pageSize)));
  const { rows } = await db.query<Conference>(`${SELECT} WHERE ${where} ORDER BY c.start_date, c.slug LIMIT $6 OFFSET $7`, [...params, q.pageSize, (page - 1) * q.pageSize]);
  return { items: rows, total, page };
}

/** Options and counts for the search filters, based on the conferences currently listed. */
export async function listingFacets(db: Db) {
  const { rows } = await db.query<{ months: string[]; countries: string[]; topics: Record<string, number> }>(`
    WITH listed AS (
      SELECT to_char(c.start_date, 'YYYY-MM') AS month, c.country_code, t.slug AS topic
        FROM conferences c JOIN topics t ON t.id = c.topic_id WHERE ${LISTED})
    SELECT coalesce((SELECT json_agg(DISTINCT month) FROM listed), '[]') AS months,
           coalesce((SELECT json_agg(DISTINCT country_code) FROM listed), '[]') AS countries,
           coalesce((SELECT json_object_agg(topic, n) FROM (SELECT topic, count(*) AS n FROM listed GROUP BY topic) s), '{}') AS topics`);
  return rows[0];
}

export async function listAll(db: Db, q: AdminListQuery) {
  const where = `($1::text IS NULL OR c.status = $1) AND ($2::text IS NULL OR concat_ws(' ', c.title, c.acronym, c.city) ILIKE $2)`;
  const params = [q.status ?? null, containsPattern(q.keyword)];
  const count = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM conferences c WHERE ${where}`, params);
  const { rows } = await db.query<Conference>(`${SELECT} WHERE ${where} ORDER BY c.start_date, c.slug LIMIT $3 OFFSET $4`, [...params, q.pageSize, (q.page - 1) * q.pageSize]);
  return { items: rows, total: count.rows[0].total };
}

export async function findById(db: Db, id: string, lock = false) {
  const { rows } = await db.query<Conference>(`${SELECT} WHERE c.id = $1 ${lock ? 'FOR UPDATE OF c' : ''}`, [id]);
  return rows.at(0);
}

/** Only published and completed conferences have a public page. */
export async function findPublicBySlug(db: Db, slug: string) {
  const { rows } = await db.query<Conference>(`${SELECT} WHERE c.slug = $1 AND c.status IN ('Published', 'Completed')`, [slug]);
  return rows.at(0);
}

/** A conference that still accepts registrations, with the fee periods that are open today. */
export async function findForRegistration(db: Db, slug: string) {
  const { rows } = await db.query<{ id: string; acronym: string; title: string; preOpen: boolean; standardOpen: boolean }>(
    `SELECT c.id, c.acronym, c.title,
            ${TODAY} <= coalesce(c.early_deadline, c.final_deadline, c.start_date) AS "preOpen",
            ${TODAY} <= coalesce(c.final_deadline, c.start_date) AS "standardOpen"
       FROM conferences c WHERE c.slug = $1 AND ${LISTED}`,
    [slug],
  );
  return rows.at(0);
}

const valuesOf = (c: ConferenceInput) => fields.map((f) => c[f]);

/** Returns the new id, or undefined when the subject area does not exist. */
export async function insert(db: Db, slug: string, c: ConferenceInput, isSample = false) {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO conferences (slug, is_sample, topic_id, ${columns.join(', ')})
     SELECT $1, $2, t.id, ${columns.map((_, i) => `$${i + 4}`).join(', ')} FROM topics t WHERE t.slug = $3
     RETURNING id`,
    [slug, isSample, c.topicSlug, ...valuesOf(c)],
  );
  return rows.at(0)?.id;
}

/** False when the conference or its subject area does not exist. */
export async function update(db: Db, id: string, c: ConferenceInput) {
  const { rowCount } = await db.query(
    `UPDATE conferences SET topic_id = t.id, ${columns.map((col, i) => `${col} = $${i + 3}`).join(', ')}
       FROM topics t WHERE conferences.id = $1 AND t.slug = $2`,
    [id, c.topicSlug, ...valuesOf(c)],
  );
  return rowCount === 1;
}

export async function remove(db: Db, id: string) {
  const { rowCount } = await db.query('DELETE FROM conferences WHERE id = $1', [id]);
  return rowCount === 1;
}

export async function fees(db: Db, conferenceId: string) {
  const { rows } = await db.query<ConferenceFee>(
    `SELECT rc.name AS category, f.pre_enrolment AS "preEnrolment", f.standard
       FROM conference_fees f JOIN registration_categories rc ON rc.id = f.category_id
      WHERE f.conference_id = $1 ORDER BY rc.sort_order`,
    [conferenceId],
  );
  return rows;
}

/** Fees of several conferences at once, grouped by conference id. */
export async function feesByConference(db: Db, ids: string[]) {
  const { rows } = await db.query<{ id: string; fees: ConferenceFee[] }>(
    `SELECT f.conference_id AS id,
            json_agg(json_build_object('category', rc.name, 'preEnrolment', f.pre_enrolment, 'standard', f.standard) ORDER BY rc.sort_order) AS fees
       FROM conference_fees f JOIN registration_categories rc ON rc.id = f.category_id
      WHERE f.conference_id = ANY($1::uuid[]) GROUP BY f.conference_id`,
    [ids],
  );
  return new Map(rows.map((r) => [r.id, r.fees]));
}

export async function insertDefaultFees(db: Db, conferenceId: string) {
  await db.query(
    `INSERT INTO conference_fees (conference_id, category_id, pre_enrolment, standard)
     SELECT $1, id, default_pre_enrolment, default_standard FROM registration_categories`,
    [conferenceId],
  );
}

/** Adds or changes the given fees. Returns how many categories were recognised. */
export async function saveFees(db: Db, conferenceId: string, list: ConferenceFee[]) {
  const { rowCount } = await db.query(
    `INSERT INTO conference_fees (conference_id, category_id, pre_enrolment, standard)
     SELECT $1, rc.id, f.pre, f.std
       FROM unnest($2::text[], $3::numeric[], $4::numeric[]) AS f (category, pre, std)
       JOIN registration_categories rc ON rc.name = f.category
     ON CONFLICT (conference_id, category_id) DO UPDATE SET pre_enrolment = excluded.pre_enrolment, standard = excluded.standard`,
    [conferenceId, list.map((f) => f.category), list.map((f) => f.preEnrolment), list.map((f) => f.standard)],
  );
  return rowCount ?? 0;
}
