import { z } from 'zod';
import { email, optionalText, text } from './common.js';

/** Must match the choices on the Contact page and the Paper submission form. */
export const enquiryTypes = [
  'Conference Registration',
  'Paper Submission',
  'Upcoming Conferences',
  'Speaker / Committee Opportunities',
  'Partnership / Collaboration',
  'General Enquiry',
] as const;
export const presentationModes = ['In-person presentation', 'Online presentation', 'Pre-recorded video presentation'] as const;

const phonePattern = /^[+()\d\s-]{7,20}$/;
const phoneMessage = 'Enter a phone number using digits, spaces, + or -.';
const phone = z.string('Enter your phone number.').trim().regex(phonePattern, phoneMessage);
const optionalPhone = z.union([z.literal(''), phone]).nullish().transform((v) => v || null);
const message = (min: number, max: number) =>
  z.string('Enter your message.').trim().min(min, `Your message must be at least ${min} characters.`).max(max, `Your message must be ${max} characters or fewer.`);

/** The website forms that are emailed to the ICF support inbox, told apart by "kind". */
export const messageInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('contact'),
    fullName: text('your full name'),
    email,
    phone: optionalPhone,
    country: text('your country'),
    organisation: optionalText(),
    subject: text('a subject', 150),
    enquiryType: z.enum(enquiryTypes, 'Choose an enquiry type.'),
    message: message(20, 2000),
    consent: z.literal(true, 'Agree to the Privacy Policy so we can respond to your enquiry.'),
  }),
  z.object({
    kind: z.literal('enquiry'),
    name: text('your name'),
    mobile: phone,
    email,
    message: message(10, 1000),
  }),
  z.object({
    kind: z.literal('brochure'),
    name: text('your full name'),
    email,
    phone: optionalPhone,
    institution: optionalText(),
    conference: optionalText(300),
  }),
  z.object({
    kind: z.literal('paper'),
    fullName: text('your full name'),
    email,
    phoneCode: optionalText(8),
    phone: optionalPhone,
    paperTitle: text('the paper title', 500),
    institution: text('your college or university'),
    conferenceName: text('the conference name', 300),
    conferenceDate: z.iso.date('Enter the conference date.'),
    conferenceCity: text('the conference city'),
    conferenceCountry: text('the conference country'),
    presentationMode: z.enum(presentationModes, 'Choose a mode of presentation.'),
    fileName: z.string().trim().max(200).regex(/\.docx?$/i, 'The file must be a Word document (.doc or .docx).'),
    /** The file's contents, base64 encoded. */
    fileData: z.base64('The file could not be read. Choose it again.').max(14_000_000, 'The file must be 10 MB or smaller.'),
  }),
  z.object({
    kind: z.literal('subscribe'),
    name: text('your name'),
    email,
    mobile: phone,
    conference: text('the conference', 300),
    eventUrl: z.url().max(500),
  }),
]);
export type MessageInput = z.output<typeof messageInput>;
