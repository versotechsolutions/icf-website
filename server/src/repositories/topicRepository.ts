import type { Db } from '../db/pool.js';

export async function listTopics(db: Db) {
  const { rows } = await db.query<{ slug: string; name: string; subtopics: string[] }>(
    `SELECT t.slug, t.name, coalesce(array_agg(s.name ORDER BY s.sort_order) FILTER (WHERE s.id IS NOT NULL), '{}') AS subtopics
       FROM topics t LEFT JOIN topic_subtopics s ON s.topic_id = t.id
      GROUP BY t.id ORDER BY t.sort_order`,
  );
  return rows;
}
