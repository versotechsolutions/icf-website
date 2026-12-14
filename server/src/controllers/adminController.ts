import type { RequestHandler } from 'express';
import { pool } from '../db/pool.js';
import { currentAdmin } from '../middleware/auth.js';
import { summary } from '../repositories/summaryRepository.js';
import * as conferences from '../services/conferenceService.js';
import * as emails from '../services/emailService.js';
import * as payments from '../services/paymentService.js';
import * as registrations from '../services/registrationService.js';
import { notificationQuery, templateInput, templateParam } from '../validation/admin.js';
import { uuidParam } from '../validation/common.js';
import { adminListQuery, bulkInput, conferenceInput, conferencePatch } from '../validation/conferences.js';
import { contentInput, sectionParam } from '../validation/content.js';
import { paymentListQuery, paymentStatusInput, registrationListQuery } from '../validation/registrations.js';

export const getSummary: RequestHandler = async (_req, res) => {
  res.json(await summary(pool));
};

/* Conferences */

export const listConferences: RequestHandler = async (req, res) => {
  res.json(await conferences.listAll(adminListQuery.parse(req.query)));
};

export const getConference: RequestHandler = async (req, res) => {
  res.json(await conferences.get(uuidParam.parse(req.params).id));
};

export const createConference: RequestHandler = async (req, res) => {
  res.status(201).json(await conferences.create(conferenceInput.parse(req.body)));
};

export const createConferences: RequestHandler = async (req, res) => {
  res.status(201).json(await conferences.createMany(bulkInput.parse(req.body).conferences));
};

export const updateConference: RequestHandler = async (req, res) => {
  res.json(await conferences.update(uuidParam.parse(req.params).id, conferencePatch.parse(req.body)));
};

export const deleteConference: RequestHandler = async (req, res) => {
  await conferences.remove(uuidParam.parse(req.params).id);
  res.status(204).end();
};

export const listContent: RequestHandler = async (req, res) => {
  res.json(await conferences.listContent(uuidParam.parse(req.params).id));
};

export const saveContent: RequestHandler = async (req, res) => {
  const { id, section } = sectionParam.parse(req.params);
  const { content, status } = contentInput.parse(req.body);
  res.json(await conferences.saveContent(id, section, content, status, currentAdmin(res).id));
};

/* Registrations and payments */

export const listRegistrations: RequestHandler = async (req, res) => {
  res.json(await registrations.list(registrationListQuery.parse(req.query)));
};

export const getRegistration: RequestHandler = async (req, res) => {
  res.json(await registrations.get(uuidParam.parse(req.params).id));
};

export const cancelRegistration: RequestHandler = async (req, res) => {
  res.json(await registrations.cancel(uuidParam.parse(req.params).id, currentAdmin(res).id));
};

export const listPayments: RequestHandler = async (req, res) => {
  res.json(await payments.list(paymentListQuery.parse(req.query)));
};

export const getPayment: RequestHandler = async (req, res) => {
  res.json(await payments.get(uuidParam.parse(req.params).id));
};

export const changePaymentStatus: RequestHandler = async (req, res) => {
  res.json(await payments.changeStatus(uuidParam.parse(req.params).id, paymentStatusInput.parse(req.body), currentAdmin(res).id));
};

/* Email notifications */

export const listTemplates: RequestHandler = async (_req, res) => {
  res.json(await emails.listTemplates());
};

export const updateTemplate: RequestHandler = async (req, res) => {
  res.json(await emails.updateTemplate(templateParam.parse(req.params).id, templateInput.parse(req.body)));
};

export const sendTestEmail: RequestHandler = async (req, res) => {
  await emails.sendTest(templateParam.parse(req.params).id, templateInput.parse(req.body), currentAdmin(res).email);
  res.status(204).end();
};

export const listNotifications: RequestHandler = async (req, res) => {
  const { page, pageSize } = notificationQuery.parse(req.query);
  res.json(await emails.listNotifications(page, pageSize));
};
