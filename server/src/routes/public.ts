import { Router } from 'express';
import * as controller from '../controllers/publicController.js';
import { messageLimit, registrationLimit } from '../middleware/rateLimits.js';

export const publicRoutes = Router()
  .get('/health', controller.health)
  .get('/topics', controller.topics)
  .get('/conferences', controller.listConferences)
  .get('/conference-facets', controller.conferenceFacets)
  .get('/conferences/:slug', controller.getConference)
  .post('/registrations', registrationLimit, controller.register)
  .post('/messages', messageLimit, controller.message);
