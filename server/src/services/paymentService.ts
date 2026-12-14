import { pool, withTransaction } from '../db/pool.js';
import * as payments from '../repositories/paymentRepository.js';
import * as registrations from '../repositories/registrationRepository.js';
import { conflict, notFound } from '../utils/errors.js';
import { paged } from '../validation/common.js';
import type { PaymentListQuery, PaymentStatusInput } from '../validation/registrations.js';
import { queueForRegistration, sendQueuedEmails } from './emailService.js';

/** Status changes an admin may make. "Pending" again undoes a mistake. */
const allowed: Record<payments.PaymentStatus, payments.PaymentStatus[]> = {
  Pending: ['Successful', 'Failed'],
  Successful: ['Refunded', 'Pending'],
  Failed: ['Pending'],
  Refunded: [],
};

/** The registration always follows its payment. */
const registrationStatus: Record<payments.PaymentStatus, registrations.Registration['status']> = {
  Pending: 'Awaiting payment',
  Successful: 'Confirmed',
  Failed: 'Awaiting payment',
  Refunded: 'Cancelled',
};

export async function list(q: PaymentListQuery) {
  const { items, total } = await payments.list(pool, q);
  return paged(items, total, q.page, q.pageSize);
}

export async function get(id: string) {
  const payment = await payments.findById(pool, id);
  if (!payment) throw notFound('The payment');
  return { ...payment, history: await payments.history(pool, id) };
}

export async function changeStatus(id: string, input: PaymentStatusInput, adminId: string) {
  await withTransaction(async (db) => {
    const found = await payments.findById(db, id);
    if (!found) throw notFound('The payment');
    // Locking the registration makes two admins changing the same payment wait for each other.
    const registration = (await registrations.findById(db, found.registrationId, true))!;
    const payment = (await payments.findById(db, id))!;

    if (!allowed[payment.status].includes(input.status)) throw conflict(`A ${payment.status.toLowerCase()} payment cannot be changed to ${input.status.toLowerCase()}.`);
    await payments.setStatus(db, payment, { ...input, adminId });
    await registrations.setStatus(db, registration.id, registrationStatus[input.status]);
    if (input.status === 'Successful') await queueForRegistration(db, 'payment-received', registration);
  });
  void sendQueuedEmails();
  return get(id);
}
