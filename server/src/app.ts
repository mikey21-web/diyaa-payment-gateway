import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createHealthRouter } from './routes/health.js';
import { createPaymentsRouter } from './routes/payments.js';
import { defaultRuntime, type Runtime } from './runtime.js';
import { ApiError } from './utils/errors.js';

export interface CreateAppOptions {
  config: AppConfig;
  runtime?: Runtime;
}

/**
 * Builds the Express app. Everything side-effectful (clock, randomness,
 * delay) comes from `runtime`, which is what makes the API tests instant
 * and deterministic.
 */
export function createApp({ config, runtime = defaultRuntime }: CreateAppOptions): Express {
  const app = express();
  app.disable('x-powered-by');

  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(
    helmet({
      // JSON API only – no HTML is served, so CSP has nothing to protect.
      contentSecurityPolicy: false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        const allowed =
          !origin || config.clientOrigins.includes('*') || config.clientOrigins.includes(origin);
        if (allowed) {
          callback(null, true);
          return;
        }
        callback(new ApiError(403, 'ORIGIN_NOT_ALLOWED', `Origin ${origin} is not allowed`));
      },
    }),
  );

  app.use(express.json({ limit: '16kb' }));

  app.get('/', (_req, res) => {
    res.json({ service: 'paylane-api', health: '/api/health' });
  });

  app.use('/api', createHealthRouter());
  app.use('/api', createPaymentsRouter({ config, runtime }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
