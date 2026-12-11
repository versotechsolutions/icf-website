/**
 * Loads starting data from the website's own data files, so nothing is typed twice:
 *   npm run db:seed               subject areas, countries, registration categories, email templates
 *   npm run db:seed -- --sample   the same, plus the Phase 1 sample conferences (marked as samples)
 * Safe to run again: existing rows, including anything edited by an admin, are left as they are.
 */
import { emailTemplates } from '../../src/data/admin.sample.js';
import { sampleConferences } from '../../src/data/conferences.sample.js';
import { agendaHighlights, conferenceHighlights, exampleVenue, icicgbAbout, registrationFees } from '../../src/data/content.js';
import { countries } from '../../src/data/countries.js';
import { topics } from '../../src/data/topics.js';
import { pool, withTransaction, type Db } from '../src/db/pool.js';
import { saveSection } from '../src/repositories/contentRepository.js';
import { createIn } from '../src/services/conferenceService.js';
import { conferenceInput } from '../src/validation/conferences.js';

const listeningOnly = ['Listener / Attendee', 'Online Listener'];

async function seedReferenceData(db: Db) {
  for (const [i, t] of topics.entries()) {
    await db.query('INSERT INTO topics (slug, name, sort_order) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [t.slug, t.name, i]);
    await db.query(
      `INSERT INTO topic_subtopics (topic_id, name, sort_order)
       SELECT t.id, s.name, s.n FROM topics t, unnest($2::text[]) WITH ORDINALITY AS s (name, n) WHERE t.slug = $1
       ON CONFLICT DO NOTHING`,
      [t.slug, t.subtopics],
    );
  }
  for (const c of countries) {
    await db.query('INSERT INTO countries (code, name, slug, continent) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [c.code, c.name, c.slug, c.continent]);
  }
  for (const [i, f] of registrationFees.entries()) {
    await db.query(
      `INSERT INTO registration_categories (name, is_presenting, default_pre_enrolment, default_standard, sort_order)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
      [f.category, !listeningOnly.includes(f.category), f.preEnrolment, f.standard, i],
    );
  }
  for (const t of emailTemplates) {
    await db.query('INSERT INTO email_templates (id, name, trigger, subject, body, is_enabled) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING', [
      t.id,
      t.name,
      t.trigger,
      t.subject,
      t.body,
      t.enabled,
    ]);
  }
}

async function seedSampleConferences(db: Db) {
  for (const c of sampleConferences) {
    const { rowCount } = await db.query('SELECT 1 FROM conferences WHERE slug = $1', [c.slug]);
    if (rowCount) continue;
    const isExample = c.slug === 'icicgb-26';
    const input = conferenceInput.parse({
      ...c,
      description: isExample
        ? icicgbAbout.join('\n\n')
        : `The ${c.title} (${c.acronym}), organized through the International Conference Forum (ICF), brings together scholars, researchers, academicians, and industry experts from around the world.`,
      venueName: isExample ? exampleVenue.name : null,
      venueAddress: isExample ? exampleVenue.lines.join('\n') : null,
      earlyDeadline: c.registrationDeadlines?.pre,
      finalDeadline: c.registrationDeadlines?.standard,
    });
    const id = await createIn(db, input, true);
    await saveSection(db, id, 'highlights', { items: conferenceHighlights }, 'Published', null);
    await saveSection(db, id, 'programme', { intro: null, highlights: agendaHighlights }, 'Published', null);
  }
}

const withSamples = process.argv.includes('--sample');
await withTransaction(async (db) => {
  await seedReferenceData(db);
  if (withSamples) await seedSampleConferences(db);
}).finally(() => pool.end());
console.log(`Starting data loaded${withSamples ? ', including sample conferences' : ''}.`);
