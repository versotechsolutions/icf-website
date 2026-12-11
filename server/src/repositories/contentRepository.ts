import type { Db } from '../db/pool.js';
import type { ContentSection } from '../validation/content.js';

export interface SectionContent {
  section: ContentSection;
  content: unknown;
  status: 'Draft' | 'Published';
  updatedAt: Date;
  updatedBy: string | null;
}

export async function listSections(db: Db, conferenceId: string) {
  const { rows } = await db.query<SectionContent>(
    `SELECT cc.section, cc.content, cc.status, cc.updated_at AS "updatedAt", a.name AS "updatedBy"
       FROM conference_content cc LEFT JOIN admin_users a ON a.id = cc.updated_by
      WHERE cc.conference_id = $1 ORDER BY cc.section`,
    [conferenceId],
  );
  return rows;
}

export async function saveSection(db: Db, conferenceId: string, section: ContentSection, content: unknown, status: string, adminId: string | null) {
  await db.query(
    `INSERT INTO conference_content (conference_id, section, content, status, updated_by) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (conference_id, section) DO UPDATE SET content = excluded.content, status = excluded.status, updated_by = excluded.updated_by`,
    [conferenceId, section, JSON.stringify(content), status, adminId],
  );
}
