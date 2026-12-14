import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { sameSiteOnly } from './middleware/auth.js';
import { errorHandler, unknownRoute } from './middleware/errorHandler.js';
import { adminRoutes } from './routes/admin.js';
import { publicRoutes } from './routes/public.js';

export const app = express();

app.set('trust proxy', env.TRUST_PROXY);
app.use(helmet());
app.use(cors({ origin: env.WEB_ORIGINS, credentials: true }));
app.use(sameSiteOnly);
// Paper submissions carry a Word file; every other request is small.
const smallJson = express.json({ limit: '300kb' });
const messageJson = express.json({ limit: '15mb' });
app.use((req, res, next) => (req.path === '/api/messages' ? messageJson : smallJson)(req, res, next));
app.use(cookieParser());

app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

app.use(unknownRoute);
app.use(errorHandler);
