import type { RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import * as authService from '../services/authService.js';
import type { AdminUser } from '../repositories/adminRepository.js';
import { AppError, unauthorized } from '../utils/errors.js';

export const SESSION_COOKIE = 'icf_admin';

/** The signed-in admin. Only call this in routes behind requireAdmin. */
export const currentAdmin = (res: Response) => res.locals.admin as AdminUser;

export const requireAdmin: RequestHandler = async (req, res, next) => {
  const admin = await authService.adminForToken(req.cookies[SESSION_COOKIE]);
  if (!admin) throw unauthorized();
  res.locals.admin = admin;
  next();
};

/** Refuses changes sent by pages on other websites (cross-site request forgery). */
export const sameSiteOnly: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !env.WEB_ORIGINS.includes(origin)) {
    throw new AppError(403, 'forbidden_origin', 'This website is not allowed to make changes.');
  }
  next();
};
