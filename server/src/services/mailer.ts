import nodemailer from 'nodemailer';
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

/** Without an email account, development prints emails in the terminal; a live server cannot send any. */
export const canSendEmail = Boolean(transport) || env.NODE_ENV !== 'production';

export async function sendEmail(message: { to: string; subject: string; text: string }) {
  if (transport) await transport.sendMail({ from: env.EMAIL_FROM, ...message });
  else console.log(`\n--- Email not sent (no email account in server/.env) ---\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n---`);
}
