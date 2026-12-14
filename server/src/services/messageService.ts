import { env } from '../config/env.js';
import { AppError, invalid } from '../utils/errors.js';
import type { MessageInput } from '../validation/messages.js';
import { canSendEmail, details, sendToSupport } from './mailer.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** A real Word file starts with these bytes: .docx is a zip archive, .doc an older Office file. */
const isWordFile = (file: Buffer) =>
  file.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) || file.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]));

function paperFile(name: string, data: string) {
  const file = Buffer.from(data, 'base64');
  const fileError = (message: string) => invalid(message, { paperFile: message });
  if (file.length > MAX_FILE_BYTES) throw fileError('The file must be 10 MB or smaller.');
  if (!isWordFile(file)) throw fileError('The file must be a Word document (.doc or .docx).');
  return { filename: name.replace(/[^\w .()-]/g, '_'), content: file };
}

function compose(m: MessageInput) {
  switch (m.kind) {
    case 'contact':
      return {
        subject: `Website enquiry (${m.enquiryType}): ${m.subject}`,
        text: `${details({ Name: m.fullName, Email: m.email, Phone: m.phone, Country: m.country, Organisation: m.organisation, 'Enquiry type': m.enquiryType, Subject: m.subject })}\n\n${m.message}`,
      };
    case 'enquiry':
      return {
        subject: `Enquiry from ${m.name}`,
        text: `${details({ Name: m.name, Mobile: m.mobile, Email: m.email })}\n\n${m.message}`,
      };
    case 'brochure':
      return {
        subject: `Brochure request from ${m.name}`,
        text: `Please send the conference brochure to this person.\n\n${details({ Name: m.name, Email: m.email, Phone: m.phone, Institution: m.institution, Conference: m.conference })}`,
      };
    case 'paper':
      return {
        subject: `Paper submission: ${m.paperTitle}`,
        text: `A paper was submitted on the website. The Word file is attached.\n\n${details({
          'Paper title': m.paperTitle,
          Name: m.fullName,
          Email: m.email,
          Phone: [m.phoneCode, m.phone].filter(Boolean).join(' '),
          'College / University': m.institution,
          Conference: m.conferenceName,
          'Conference date': m.conferenceDate,
          'Conference city': m.conferenceCity,
          'Conference country': m.conferenceCountry,
          'Presentation mode': m.presentationMode,
        })}`,
        attachments: [paperFile(m.fileName, m.fileData)],
      };
    case 'subscribe':
      return {
        subject: `Subscription to ${m.conference}`,
        text: `Please send updates about this conference to this person.\n\n${details({ Name: m.name, Email: m.email, Mobile: m.mobile, Conference: m.conference, 'Event page': m.eventUrl })}`,
      };
  }
}

/** Emails a website form to the support inbox, with "Reply" going to the visitor. */
export async function sendMessage(input: MessageInput) {
  if (!canSendEmail) throw new AppError(503, 'email_unavailable', `This form is not available yet. Please email ${env.SUPPORT_EMAIL ?? 'ICF'} directly.`);
  const message = compose(input);
  try {
    await sendToSupport({ ...message, replyTo: input.email });
  } catch (err) {
    console.error(`Website ${input.kind} email failed:`, (err as Error).message);
    throw new AppError(502, 'email_failed', 'Your message could not be sent. Please try again in a few minutes.');
  }
}
