import { z } from 'zod';
import { isoDate, optionalDate, optionalText, paging, text } from './common.js';

export const eventTypes = ['Conference', 'Seminar', 'Workshop', 'Symposium'] as const;
export const modes = ['In person', 'Hybrid', 'Online'] as const;
export const conferenceStatuses = ['Draft', 'Pending', 'Published', 'Completed'] as const;

const isTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return /^[A-Za-z]/.test(value);
  } catch {
    return false;
  }
};

const fee = z.object({
  category: text('the registration category'),
  preEnrolment: z.number().min(0).max(99_999_999),
  standard: z.number().min(0).max(99_999_999),
});

/** Fields and rules follow the admin "Add conference" form and the Excel upload. */
export const conferenceInput = z
  .object({
    title: text('the conference title'),
    acronym: z
      .string('Enter the short form, for example ICICGB-26.')
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{0,18}[A-Z0-9]$/, 'Use letters, numbers and hyphens, 2 to 20 characters.'),
    topicSlug: text('the subject area'),
    eventType: z.enum(eventTypes).default('Conference'),
    mode: z.enum(modes).default('In person'),
    countryCode: z.string('Choose the country.').regex(/^[A-Z]{2}$/, 'Choose the country.'),
    city: text('the city'),
    state: optionalText(),
    venueName: optionalText(),
    venueAddress: optionalText(500),
    venueMapUrl: z
      .union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a full web address starting with https://.' })])
      .nullish()
      .transform((v) => v || null),
    venueStatus: z.enum(['Tentative', 'Confirmed']).default('Tentative'),
    startDate: isoDate('the start date'),
    endDate: isoDate('the end date'),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the 24-hour format HH:MM.')
      .default('09:00'),
    timezone: z.string().refine(isTimeZone, 'Enter a time zone such as Asia/Kolkata.').default('Asia/Kolkata'),
    aboutTitle: text('a title').default('About the conference'),
    description: text('a description', 10_000),
    earlyDeadline: optionalDate,
    finalDeadline: optionalDate,
    submissionDeadline: optionalDate,
    tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    status: z.enum(conferenceStatuses).default('Draft'),
    featured: z.boolean().default(false),
    /** When left out, a new conference gets the standard ICF fees. */
    fees: z.array(fee).min(1).optional(),
  })
  .superRefine((c, ctx) => {
    const issue = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: [field], message });
    if (c.endDate < c.startDate) issue('endDate', 'End date must be on or after the start date.');
    for (const key of ['earlyDeadline', 'finalDeadline', 'submissionDeadline'] as const) {
      if (c[key] && c[key] > c.startDate) issue(key, 'Deadline must be before the conference starts.');
    }
    if (c.earlyDeadline && c.finalDeadline && c.earlyDeadline > c.finalDeadline) {
      issue('earlyDeadline', 'Early deadline must be on or before the final deadline.');
    }
  });
export type ConferenceInput = z.output<typeof conferenceInput>;

/** A partial update is merged with the stored record and then checked against conferenceInput. */
export const conferencePatch = z.record(z.string(), z.unknown());

/** Same limit as the Excel upload screen. */
export const bulkInput = z.object({ conferences: z.array(conferenceInput).min(1).max(10) });

export const publicListQuery = z.object({
  topic: z.string().optional(),
  country: z.string().optional(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM.')
    .optional(),
  continent: z.string().optional(),
  keyword: z.string().trim().max(100).optional(),
  ...paging,
  pageSize: z.coerce.number().int().min(1).max(50).default(8),
});
export type PublicListQuery = z.output<typeof publicListQuery>;

export const adminListQuery = z.object({
  status: z.enum(conferenceStatuses).optional(),
  keyword: z.string().trim().max(100).optional(),
  ...paging,
});
export type AdminListQuery = z.output<typeof adminListQuery>;

export const slugParam = z.object({ slug: z.string().max(60) });
