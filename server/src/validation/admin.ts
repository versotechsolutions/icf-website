import { z } from 'zod';
import { email, paging, text } from './common.js';

export const loginInput = z.object({
  email,
  password: z.string('Enter your password.').min(1, 'Enter your password.').max(200),
  remember: z.boolean().default(false),
});

export const templateParam = z.object({ id: z.string().max(60) });

export const templateInput = z.object({
  subject: text('the subject'),
  body: text('the message', 10_000),
  enabled: z.boolean(),
});

export const notificationQuery = z.object(paging);
