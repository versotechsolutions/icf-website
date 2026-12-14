import { pool, type Db } from '../db/pool.js';
import * as emails from '../repositories/emailRepository.js';
import type { Registration } from '../repositories/registrationRepository.js';
import { AppError, notFound } from '../utils/errors.js';
import { paged } from '../validation/common.js';
import { canSendEmail, hasEmailAccount, sendEmail } from './mailer.js';

const longDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

const fill = (template: string, values: Record<string, string>) => template.replace(/\{\{(\w+)\}\}/g, (field, key) => values[key] ?? field);

/** Records the email a participant should receive, using the admin's template. sendQueuedEmails delivers it. */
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

let sending = false;

/**
 * Delivers the queued participant emails and marks each one Sent or Failed. Called after a registration or payment
 * is saved, and when the API starts. Without an email account in .env the emails stay "Queued".
 */
export async function sendQueuedEmails() {
  if (!hasEmailAccount || sending) return;
  sending = true;
  try {
    for (let batch = await emails.nextQueued(pool, 20); batch.length; batch = await emails.nextQueued(pool, 20)) {
      for (const n of batch) {
        try {
          await sendEmail({ to: n.recipient, subject: n.subject, text: n.body });
          await emails.markSent(pool, n.id);
        } catch (err) {
          console.error(`Email ${n.id} to a participant failed:`, (err as Error).message);
          await emails.markFailed(pool, n.id, (err as Error).message);
        }
      }
    }
  } catch (err) {
    console.error('Sending queued emails stopped:', (err as Error).message);
  } finally {
    sending = false;
  }
}

/** Values used for the merge fields in a test email. */
const exampleValues = {
  participant_name: 'Example Participant',
  conference_title: 'Example International Conference',
  conference_acronym: 'EXC-27',
  conference_date: longDate('2027-01-18'),
  registration_ref: 'ICF-R-1001',
  amount: 'USD 200.00',
};

/** Sends a template, as currently typed in the editor, to the signed-in admin with example values. */
export async function sendTest(id: string, t: { subject: string; body: string }, to: string) {
  if (!(await emails.findTemplate(pool, id))) throw notFound('The email template');
  if (!canSendEmail) throw new AppError(503, 'email_unavailable', 'Email is not set up on this server yet.');
  try {
    await sendEmail({ to, subject: `[Test] ${fill(t.subject, exampleValues)}`, text: fill(t.body, exampleValues) });
  } catch (err) {
    console.error('Test email failed:', (err as Error).message);
    throw new AppError(502, 'email_failed', 'The test email could not be sent. Check the email settings of the server.');
  }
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
