import { Router } from 'express';
import * as controller from '../controllers/adminController.js';
import * as auth from '../controllers/authController.js';
import { requireAdmin } from '../middleware/auth.js';
import { forgotPasswordLimit, loginLimit, passwordLimit } from '../middleware/rateLimits.js';

export const adminRoutes = Router();

adminRoutes.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

adminRoutes.post('/login', loginLimit, auth.login);
adminRoutes.post('/logout', auth.logout);
adminRoutes.post('/password/forgot', forgotPasswordLimit, auth.forgotPassword);
adminRoutes.post('/password/reset', passwordLimit, auth.resetPassword);

// Everything below needs a signed-in admin.
adminRoutes.use(requireAdmin);

adminRoutes.get('/me', auth.me);
adminRoutes.put('/password', passwordLimit, auth.changePassword);
adminRoutes.get('/summary', controller.getSummary);

adminRoutes.get('/conferences', controller.listConferences);
adminRoutes.post('/conferences', controller.createConference);
adminRoutes.post('/conferences/bulk', controller.createConferences);
adminRoutes.get('/conferences/:id', controller.getConference);
adminRoutes.patch('/conferences/:id', controller.updateConference);
adminRoutes.delete('/conferences/:id', controller.deleteConference);
adminRoutes.get('/conferences/:id/content', controller.listContent);
adminRoutes.put('/conferences/:id/content/:section', controller.saveContent);

adminRoutes.get('/registrations', controller.listRegistrations);
adminRoutes.get('/registrations/:id', controller.getRegistration);
adminRoutes.post('/registrations/:id/cancel', controller.cancelRegistration);

adminRoutes.get('/payments', controller.listPayments);
adminRoutes.get('/payments/:id', controller.getPayment);
adminRoutes.patch('/payments/:id/status', controller.changePaymentStatus);

adminRoutes.get('/email-templates', controller.listTemplates);
adminRoutes.put('/email-templates/:id', controller.updateTemplate);
adminRoutes.post('/email-templates/:id/test', controller.sendTestEmail);
adminRoutes.get('/email-notifications', controller.listNotifications);
