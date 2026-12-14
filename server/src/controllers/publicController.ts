import type { RequestHandler } from 'express';
import { pool } from '../db/pool.js';
import { listTopics } from '../repositories/topicRepository.js';
import * as conferences from '../services/conferenceService.js';
import { sendMessage } from '../services/messageService.js';
import * as registrations from '../services/registrationService.js';
import { publicListQuery, slugParam } from '../validation/conferences.js';
import { messageInput } from '../validation/messages.js';
import { registrationInput } from '../validation/registrations.js';

export const health: RequestHandler = async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check failed:', (err as Error).message);
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
};

export const topics: RequestHandler = async (_req, res) => {
  res.json(await listTopics(pool));
};

export const listConferences: RequestHandler = async (req, res) => {
  res.json(await conferences.listPublic(publicListQuery.parse(req.query)));
};

export const conferenceFacets: RequestHandler = async (_req, res) => {
  res.json(await conferences.facets());
};

export const getConference: RequestHandler = async (req, res) => {
  res.json(await conferences.getPublic(slugParam.parse(req.params).slug));
};

export const message: RequestHandler = async (req, res) => {
  await sendMessage(messageInput.parse(req.body));
  res.status(204).end();
};

export const register: RequestHandler = async (req, res) => {
  res.status(201).json(await registrations.register(registrationInput.parse(req.body)));
};
