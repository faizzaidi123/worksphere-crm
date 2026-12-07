import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { resolveUploadDirectory } from './controllers/taskController.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import {
  csrfProtectionMiddleware,
  sanitizeRequestMiddleware,
  securityHeadersAndRequestId,
} from './middleware/security.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import v1Routes from './routes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: { action: 'deny' },
    })
  );

  app.use(securityHeadersAndRequestId);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          env.corsOriginsList.includes(origin) ||
          origin.endsWith('.vercel.app') ||
          env.NODE_ENV !== 'production'
        ) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not permitted by CORS allowlist`));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Requested-With',
        'X-CSRF-Token',
        'X-API-Key',
        'X-Request-Id',
      ],
      exposedHeaders: ['X-CSRF-Token', 'X-Request-Id'],
    })
  );

  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '70mb' }));
  app.use(express.urlencoded({ extended: true, limit: '70mb' }));

  app.use(sanitizeRequestMiddleware);
  app.use(csrfProtectionMiddleware);

  const uploadPath = resolveUploadDirectory();
  app.use('/uploads', express.static(uploadPath));

  app.use('/api/v1', apiRateLimiter, v1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
