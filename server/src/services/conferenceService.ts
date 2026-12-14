import { pool, withTransaction, type Db } from '../db/pool.js';
import * as conferences from '../repositories/conferenceRepository.js';
import * as contents from '../repositories/contentRepository.js';
import { invalid, notFound } from '../utils/errors.js';
import { paged } from '../validation/common.js';
import { conferenceInput, type AdminListQuery, type ConferenceInput, type PublicListQuery } from '../validation/conferences.js';
import { sectionSchemas, type ContentSection } from '../validation/content.js';

const slugify = (acronym: string) => acronym.toLowerCase();

async function saveFees(db: Db, id: string, fees: conferences.ConferenceFee[]) {
  const names = new Set(fees.map((f) => f.category));
  if (names.size !== fees.length) throw invalid('Each registration category can appear only once.', { fees: 'Each registration category can appear only once.' });
  if ((await conferences.saveFees(db, id, fees)) !== fees.length) throw invalid('A registration category was not recognised.', { fees: 'A registration category was not recognised.' });
}

const unknownTopic = () => invalid('Choose a subject area from the list.', { topicSlug: 'Choose a subject area from the list.' });

async function withFees(db: Db, id: string) {
  const conference = await conferences.findById(db, id);
  if (!conference) throw notFound('The conference');
  return { ...conference, fees: await conferences.fees(db, id) };
}

/* ---------------------------------------------------------------- Public website */

export async function listPublic(q: PublicListQuery) {
  const { items, total, page } = await conferences.listPublic(pool, q);
  const fees = await conferences.feesByConference(pool, items.map((c) => c.id));
  return paged(items.map((c) => ({ ...c, fees: fees.get(c.id) ?? [] })), total, page, q.pageSize);
}

export const facets = () => conferences.listingFacets(pool);

export async function getPublic(slug: string) {
  const conference = await conferences.findPublicBySlug(pool, slug);
  if (!conference) throw notFound('The conference');
  const [fees, sections] = await Promise.all([conferences.fees(pool, conference.id), contents.listSections(pool, conference.id)]);
  const published = sections.filter((s) => s.status === 'Published').map((s) => [s.section, s.content]);
  return { ...conference, fees, content: Object.fromEntries(published) };
}

/* ---------------------------------------------------------------- Admin */

export async function listAll(q: AdminListQuery) {
  const { items, total } = await conferences.listAll(pool, q);
  return paged(items, total, q.page, q.pageSize);
}

export const get = (id: string) => withFees(pool, id);

export async function createIn(db: Db, input: ConferenceInput, isSample = false) {
  const id = await conferences.insert(db, slugify(input.acronym), input, isSample);
  if (!id) throw unknownTopic();
  await conferences.insertDefaultFees(db, id);
  if (input.fees) await saveFees(db, id, input.fees);
  return id;
}

export const create = (input: ConferenceInput) => withTransaction(async (db) => withFees(db, await createIn(db, input)));

/** All or nothing: one rejected conference cancels the whole upload. */
export const createMany = (inputs: ConferenceInput[]) =>
  withTransaction(async (db) => {
    const created = [];
    for (const input of inputs) created.push(await withFees(db, await createIn(db, input)));
    return created;
  });

/** Changes only the fields sent. The web address (slug) stays the same so shared links keep working. */
export const update = (id: string, patch: Record<string, unknown>) =>
  withTransaction(async (db) => {
    const existing = await conferences.findById(db, id, true);
    if (!existing) throw notFound('The conference');
    const input = conferenceInput.parse({ ...existing, ...patch });
    if (!(await conferences.update(db, id, input))) throw unknownTopic();
    if (input.fees) await saveFees(db, id, input.fees);
    return withFees(db, id);
  });

/** Refused by the database (409) once the conference has registrations. */
export async function remove(id: string) {
  if (!(await conferences.remove(pool, id))) throw notFound('The conference');
}

export async function listContent(id: string) {
  if (!(await conferences.findById(pool, id))) throw notFound('The conference');
  return contents.listSections(pool, id);
}

export async function saveContent(id: string, section: ContentSection, content: unknown, status: string, adminId: string) {
  if (!(await conferences.findById(pool, id))) throw notFound('The conference');
  await contents.saveSection(pool, id, section, sectionSchemas[section].parse(content), status, adminId);
  return contents.listSections(pool, id);
}
