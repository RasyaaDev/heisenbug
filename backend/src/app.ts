import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkDbHealth } from './db/pool.js';
import { docsRouter } from './docs/docs.routes.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { requestLogger } from './middleware/requestLogger.js';
import { validate } from './middleware/validate.js';
import { authController } from './modules/auth/auth.controller.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { deleteAccountBodySchema, updateProfileBodySchema } from './modules/auth/auth.schema.js';
import { careRouter } from './modules/care/care.routes.js';
import { displayConfigRouter } from './modules/display-config/displayConfig.routes.js';
import { onboardingRouter } from './modules/onboarding/onboarding.routes.js';
import { plannerController } from './modules/planner/planner.controller.js';
import { plansRouter, tasksRouter } from './modules/planner/planner.routes.js';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts: env.NODE_ENV === 'production'
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.CORS_ORIGIN_LIST.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      maxAge: 600,
    }),
  );

  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '32kb' }));
  app.use(requestLogger);
  app.use(globalLimiter);

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'heisenbug-backend',
      app: env.APP_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/health/ready', async (_req, res) => {
    const dbOk = await checkDbHealth();
    if (!dbOk) {
      res.status(503).json({
        status: 'degraded',
        db: 'disconnected',
      });
      return;
    }
    res.status(200).json({
      status: 'ready',
      db: 'connected',
    });
  });

  if (env.DOCS_ENABLED) {
    app.use('/docs', docsRouter);
  }

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/onboarding', onboardingRouter);
  app.use('/api/v1/plans', plansRouter);
  app.use('/api/v1/tasks', tasksRouter);
  app.use('/api/v1/care', careRouter);
  app.use('/api/v1/display-config', displayConfigRouter);

  app.get('/api/v1/me', requireAuth, (req, res) => authController.getMe(req, res));
  app.patch(
    '/api/v1/me',
    requireAuth,
    validate({ body: updateProfileBodySchema }),
    (req, res) => authController.updateMe(req, res),
  );
  app.get('/api/v1/me/export', requireAuth, (req, res) => plannerController.exportUserData(req, res));
  app.delete(
    '/api/v1/me',
    requireAuth,
    validate({ body: deleteAccountBodySchema }),
    (req, res) => authController.deleteMe(req, res),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
