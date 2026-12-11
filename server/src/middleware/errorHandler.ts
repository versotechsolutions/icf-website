import type { ErrorRequestHandler, RequestHandler } from 'express';
import pg from 'pg';
import { z } from 'zod';
import { AppError, conflict, invalid, notFound } from '../utils/errors.js';

/** Friendly messages for the unique rules in the database, by constraint name. */
const uniqueMessages: Record<string, () => AppError> = {
  conferences_acronym_key: () => conflict('Another conference already uses this short form.', { acronym: 'Another conference already uses this short form.' }),
  conferences_slug_key: () => conflict('Another conference already uses this web address.', { acronym: 'Another conference already uses this short form.' }),
  conferences_title_start_key: () => conflict('A conference with this title and start date already exists.', { title: 'A conference with this title and start date already exists.' }),
  registrations_active_key: () => conflict('This participant is already registered for this conference in the same category.'),
};

function toAppError(err: unknown): AppError | null {
  if (err instanceof AppError) return err;
  if (err instanceof z.ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) fields[issue.path.join('.') || 'request'] ??= issue.message;
    return invalid('Some details need attention.', fields);
  }
  if (err instanceof pg.DatabaseError) {
    if (err.code === '23505') return uniqueMessages[err.constraint ?? '']?.() ?? conflict('This record already exists.');
    if (err.code === '23503' || err.code === '23001') return conflict('This record is linked to other records, so the change was not made.');
    if (err.code === '23514') return invalid('Some details are not allowed.');
  }
  // Errors raised by express itself, such as malformed JSON or a body that is too large.
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) return new AppError(status, 'invalid_request', 'The request could not be read.');
  return null;
}

export const unknownRoute: RequestHandler = () => {
  throw notFound('This address');
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const known = toAppError(err);
  if (!known) console.error(`${req.method} ${req.path} failed:`, err);
  const { status, code, message, fields } = known ?? new AppError(500, 'server_error', 'Something went wrong. Please try again.');
  res.status(status).json({ error: { code, message, fields } });
};
