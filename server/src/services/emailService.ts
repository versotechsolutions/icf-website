import { pool, type Db } from '../db/pool.js';
import * as emails from '../repositories/emailRepository.js';
import type { Registration } from '../repositories/registrationRepository.js';
import { notFound } from '../utils/errors.js';
import { paged } from '../validation/common.js';

const longDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

const fill = (template: string, values: Record<string, string>) => template.replace(/\{\{(\w+)\}\}/g, (field, key) => values[key] ?? field);

/**
 * Records the email a participant should receive, using the admin's template.
 * Nothing is delivered yet: records stay "Queued" until an email provider is connected.
 */
export async function queueForRegistration(db: Db, templateId: 'reg-confirmation' | 'payment-received', r: Registration) {
  const template = await emails.findTemplate(db, templateId);
  if (!template?.enabled) return;
  const values = {
    participant_name: r.name,
    conference_title: r.conferenceTitle,
    conference_acronym: r.conferenceAcronym,
    conference_date: longDate(r.conferenceStartDate),
    registration_ref: r.ref,
    amount: `${r.currency} ${r.amount.toFixed(2)}`,
  };
  await emails.queue(db, {
    templateId,
    registrationId: r.id,
    recipient: r.email,
    subject: fill(template.subject, values).replace(/\s+/g, ' '),
    body: fill(template.body, values),
  });
}

export const listTemplates = () => emails.listTemplates(pool);

export async function updateTemplate(id: string, t: { subject: string; body: string; enabled: boolean }) {
  if (!(await emails.updateTemplate(pool, id, t))) throw notFound('The email template');
  return emails.findTemplate(pool, id);
}

export async function listNotifications(page: number, pageSize: number) {
  const { items, total } = await emails.listNotifications(pool, page, pageSize);
  return paged(items, total, page, pageSize);
}
