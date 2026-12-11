import { z } from 'zod';
import { email, isoDate, optionalText, paging, text } from './common.js';

export const feePeriods = ['Pre-enrolment', 'Standard'] as const;
export const registrationStatuses = ['Awaiting payment', 'Confirmed', 'Cancelled'] as const;
export const paymentStatuses = ['Pending', 'Successful', 'Failed', 'Refunded'] as const;

/** Public registration form. The fee is never accepted from the browser: it is looked up in the database. */
export const registrationInput = z.object({
  fullName: text('your full name'),
  email,
  phoneCode: optionalText(8),
  phone: z
    .string('Enter your phone number.')
    .trim()
    .regex(/^[+()\d\s-]{7,20}$/, 'Enter a phone number using digits, spaces, + or -.'),
  country: text('your country'),
  institution: text('your organisation or institution'),
  conferenceSlug: text('a conference'),
  category: text('a registration category'),
  feePeriod: z.enum(feePeriods, 'Choose a fee period.'),
  paperTitle: optionalText(500),
  coAuthors: z.coerce.number().int().min(0).max(4).default(0),
  consent: z.literal(true, 'Confirm that you have read the registration notes to continue.'),
});
export type RegistrationInput = z.output<typeof registrationInput>;

export const registrationListQuery = z.object({
  conference: z.string().optional(),
  category: z.string().optional(),
  status: z.enum(registrationStatuses).optional(),
  keyword: z.string().trim().max(100).optional(),
  ...paging,
});
export type RegistrationListQuery = z.output<typeof registrationListQuery>;

export const paymentListQuery = z.object({
  conference: z.string().optional(),
  status: z.enum(paymentStatuses).optional(),
  region: z.enum(['Indian', 'International']).optional(),
  ...paging,
});
export type PaymentListQuery = z.output<typeof paymentListQuery>;

export const paymentStatusInput = z.object({
  status: z.enum(paymentStatuses),
  bankReference: optionalText(100),
  receivedOn: isoDate('the date received').nullish(),
  note: optionalText(500),
});
export type PaymentStatusInput = z.output<typeof paymentStatusInput>;
