import { z } from 'zod';
import { email, paging, text } from './common.js';

export const loginInput = z.object({
  email,
  password: z.string('Enter your password.').min(1, 'Enter your password.').max(200),
  remember: z.boolean().default(false),
});

const newPassword = z.string('Enter a new password.').min(8, 'The password must be at least 8 characters.').max(200, 'Use 200 characters or fewer.');

export const changePasswordInput = z.object({
  currentPassword: z.string('Enter your current password.').min(1, 'Enter your current password.').max(200),
  newPassword,
});
export const forgotPasswordInput = z.object({ email });
export const resetPasswordInput = z.object({ token: z.string().max(100), newPassword });

export const templateParam = z.object({ id: z.string().max(60) });

export const templateInput = z.object({
  subject: text('the subject'),
  body: text('the message', 10_000),
  enabled: z.boolean(),
});

export const notificationQuery = z.object(paging);
