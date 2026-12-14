import type { Db } from '../db/pool.js';
import type { PaymentStatus } from './paymentRepository.js';
import type { Registration } from './registrationRepository.js';

/** Totals for the admin dashboard, payment and report pages. */
export interface Summary {
  registrations: { conferenceSlug: string; conferenceAcronym: string; category: string; status: Registration['status']; total: number }[];
  payments: Record<PaymentStatus, number>;
  /** New registrations in each of the last six months (Indian time), oldest first. */
  months: { month: string; total: number }[];
}

export async function summary(db: Db): Promise<Summary> {
  const { rows } = await db.query<Summary>(`
    WITH groups AS (
      SELECT c.slug, c.acronym, rc.name AS category, r.status, count(*)::int AS total
        FROM registrations r JOIN conferences c ON c.id = r.conference_id JOIN registration_categories rc ON rc.id = r.category_id
       GROUP BY c.slug, c.acronym, rc.name, r.status),
    dated AS (SELECT to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS month FROM registrations),
    months AS (
      SELECT to_char(m, 'YYYY-MM') AS month
        FROM generate_series(date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') - interval '5 months',
                             date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata'), interval '1 month') AS m)
    SELECT coalesce((SELECT json_agg(json_build_object('conferenceSlug', slug, 'conferenceAcronym', acronym, 'category', category,
                                                       'status', status, 'total', total) ORDER BY acronym) FROM groups), '[]') AS registrations,
           (SELECT json_build_object('Pending', count(*) FILTER (WHERE status = 'Pending'), 'Successful', count(*) FILTER (WHERE status = 'Successful'),
                                     'Failed', count(*) FILTER (WHERE status = 'Failed'), 'Refunded', count(*) FILTER (WHERE status = 'Refunded'))
              FROM payments) AS payments,
           (SELECT json_agg(json_build_object('month', m.month, 'total', (SELECT count(*) FROM dated d WHERE d.month = m.month)) ORDER BY m.month)
              FROM months m) AS months`);
  return rows[0];
}
