import { pool, withTransaction } from '../db/pool.js';
import * as conferences from '../repositories/conferenceRepository.js';
import * as payments from '../repositories/paymentRepository.js';
import * as registrations from '../repositories/registrationRepository.js';
import type { Registration } from '../repositories/registrationRepository.js';
import { conflict, invalid, notFound } from '../utils/errors.js';
import { paged } from '../validation/common.js';
import type { RegistrationInput, RegistrationListQuery } from '../validation/registrations.js';
import { queueForRegistration, sendQueuedEmails } from './emailService.js';
import { canSendEmail, details, sendToSupport } from './mailer.js';

const fieldError = (field: string, message: string) => invalid(message, { [field]: message });

/** Saves a public registration with a pending payment for the fee held in the database. */
export async function register(input: RegistrationInput) {
  const saved = await withTransaction(async (db) => {
    const conference = await conferences.findForRegistration(db, input.conferenceSlug);
    if (!conference) throw fieldError('conferenceSlug', 'This conference is not open for registration.');
    if (!conference.preOpen && !conference.standardOpen) throw fieldError('conferenceSlug', `Registration for ${conference.acronym} has closed.`);

    const isPre = input.feePeriod === 'Pre-enrolment';
    if (!(isPre ? conference.preOpen : conference.standardOpen)) throw fieldError('feePeriod', 'This fee period has closed for the chosen conference.');

    const fee = await registrations.feeFor(db, conference.id, input.category);
    if (!fee) throw fieldError('category', 'Choose a registration category from the list.');
    if (fee.isPresenting && !input.paperTitle) throw fieldError('paperTitle', 'Enter the title of the paper you will present.');

    const countryCode = await registrations.countryCodeByName(db, input.country);
    if (!countryCode) throw fieldError('country', 'Choose a country from the list.');

    const id = await registrations.insert(db, {
      conferenceId: conference.id,
      participantId: await registrations.saveParticipant(db, input, countryCode),
      categoryId: fee.categoryId,
      feePeriod: input.feePeriod,
      amount: isPre ? fee.preEnrolment : fee.standard,
      paperTitle: fee.isPresenting ? input.paperTitle : null,
      coAuthors: fee.isPresenting ? input.coAuthors : 0,
    });
    await payments.insertPending(db, id);

    const registration = (await registrations.findById(db, id))!;
    await queueForRegistration(db, 'reg-confirmation', registration);
    return registration;
  });

  void sendQueuedEmails();
  alertSupport(saved);
  const { ref, status, amount, currency, category, period, conferenceAcronym } = saved;
  return { reference: ref, status, amount, currency, category, period, conferenceAcronym };
}

/** Tells the support inbox about a new registration. The registration is saved even if this email fails. */
function alertSupport(r: Registration) {
  if (!canSendEmail) return;
  const summary = details({
    Reference: r.ref,
    Conference: `${r.conferenceAcronym}: ${r.conferenceTitle}`,
    Name: r.name,
    Email: r.email,
    Phone: r.phone,
    Country: r.country,
    Institution: r.institution,
    Category: r.category,
    'Fee period': r.period,
    Amount: `${r.currency} ${r.amount.toFixed(2)}`,
    'Paper title': r.paperTitle,
    'Co-authors': r.coAuthors || null,
  });
  sendToSupport({
    subject: `New registration ${r.ref}: ${r.name}, ${r.conferenceAcronym}`,
    replyTo: r.email,
    text: `A new registration was received on the website.\n\n${summary}\n\nPayment status: ${r.status}. Mark the payment as received in ICF Admin once the bank transfer arrives.`,
  }).catch((err: Error) => console.error(`Registration email for ${r.ref} failed:`, err.message));
}

export async function list(q: RegistrationListQuery) {
  const { items, total } = await registrations.list(pool, q);
  return paged(items, total, q.page, q.pageSize);
}

export async function get(id: string) {
  const registration = await registrations.findById(pool, id);
  if (!registration) throw notFound('The registration');
  return { ...registration, payments: await payments.findByRegistration(pool, id) };
}

/** Cancels an unpaid registration. A paid one is cancelled by refunding its payment. */
export async function cancel(id: string, adminId: string) {
  await withTransaction(async (db) => {
    const registration = await registrations.findById(db, id, true);
    if (!registration) throw notFound('The registration');
    if (registration.status === 'Cancelled') throw conflict('This registration is already cancelled.');
    const list = await payments.findByRegistration(db, id);
    if (list.some((p) => p.status === 'Successful')) throw conflict('This registration is paid. Mark the payment as refunded to cancel it.');
    for (const p of list.filter((x) => x.status === 'Pending')) {
      await payments.setStatus(db, p, { status: 'Failed', note: 'Registration cancelled', adminId });
    }
    await registrations.setStatus(db, id, 'Cancelled');
  });
  return get(id);
}
