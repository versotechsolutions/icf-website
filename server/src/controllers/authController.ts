import type { CookieOptions, RequestHandler } from 'express';
import { env } from '../config/env.js';
import { currentAdmin, SESSION_COOKIE } from '../middleware/auth.js';
import * as auth from '../services/authService.js';
import { changePasswordInput, forgotPasswordInput, loginInput, resetPasswordInput } from '../validation/admin.js';

const cookie: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: env.NODE_ENV === 'production', path: '/api/admin' };

export const login: RequestHandler = async (req, res) => {
  const { email, password, remember } = loginInput.parse(req.body);
  const { token, maxAge, admin } = await auth.signIn(email, password, remember);
  res.cookie(SESSION_COOKIE, token, { ...cookie, maxAge }).json(admin);
};

export const logout: RequestHandler = async (req, res) => {
  await auth.signOut(req.cookies[SESSION_COOKIE]);
  res.clearCookie(SESSION_COOKIE, cookie).status(204).end();
};

/** Changing the password signs out every other device. */
export const changePassword: RequestHandler = async (req, res) => {
  const { currentPassword, newPassword } = changePasswordInput.parse(req.body);
  await auth.changePassword(currentAdmin(res), currentPassword, newPassword, req.cookies[SESSION_COOKIE]);
  res.status(204).end();
};

export const forgotPassword: RequestHandler = (req, res) => {
  auth.requestPasswordReset(forgotPasswordInput.parse(req.body).email);
  res.status(204).end();
};

export const resetPassword: RequestHandler = async (req, res) => {
  const { token, newPassword } = resetPasswordInput.parse(req.body);
  await auth.resetPassword(token, newPassword);
  res.status(204).end();
};

export const me: RequestHandler = (_req, res) => {
  res.json(currentAdmin(res));
};
