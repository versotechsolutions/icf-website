import { rateLimit } from 'express-rate-limit';

const tooMany = (message: string) => ({ error: { code: 'too_many_requests', message } });

/** Slows down password guessing: only failed sign-ins count. */
export const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany('Too many sign-in attempts. Try again in 15 minutes.'),
});

/** Generous enough for a university where many people share one address. */
export const registrationLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany('Too many registrations from this network. Try again later.'),
});
