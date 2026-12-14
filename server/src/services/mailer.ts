import nodemailer from 'nodemailer';
import type { Attachment } from 'nodemailer/lib/mailer/index.js';
import { env } from '../config/env.js';

const isLocal = env.SMTP_HOST === '127.0.0.1' || env.SMTP_HOST === 'localhost';

const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      // Never send the password or a reset link over an unencrypted connection.
      requireTLS: !isLocal,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    })
  : null;

/** True when an email account is set up in .env. */
export const hasEmailAccount = Boolean(transport);

/** Without an email account, development prints emails in the terminal; a live server cannot send any. */
export const canSendEmail = hasEmailAccount || env.NODE_ENV !== 'production';

interface Message {
  to: string;
  subject: string;
  text: string;
  /** Where "Reply" in the mail program goes. */
  replyTo?: string;
  attachments?: Attachment[];
}

export async function sendEmail(message: Message) {
  if (transport) await transport.sendMail({ from: env.EMAIL_FROM, ...message });
  else {
    const files = message.attachments?.map((a) => `\nAttachment: ${a.filename}`).join('') ?? '';
    console.log(`\n--- Email not sent (no email account in server/.env) ---\nTo: ${message.to}\nReply-To: ${message.replyTo ?? '-'}\nSubject: ${message.subject}${files}\n\n${message.text}\n---`);
  }
}

/** Sends to the ICF support inbox (SUPPORT_EMAIL). */
export const sendToSupport = (message: Omit<Message, 'to'>) => sendEmail({ to: env.SUPPORT_EMAIL ?? 'SUPPORT_EMAIL (not set)', ...message });

/** Lines of "Label: value", leaving out empty values. */
export const details = (fields: Record<string, string | number | null | undefined>) =>
  Object.entries(fields)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
