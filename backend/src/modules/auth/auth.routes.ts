import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { verifyCookieOrigin } from '../../middleware/csrf.js';
import { loginLimiter, refreshLimiter, registerLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { authController } from './auth.controller.js';
import { deleteAccountBodySchema, loginBodySchema, registerBodySchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  registerLimiter,
  validate({ body: registerBodySchema }),
  (req, res) => authController.register(req, res),
);

authRouter.post(
  '/login',
  loginLimiter,
  validate({ body: loginBodySchema }),
  (req, res) => authController.login(req, res),
);

authRouter.post(
  '/refresh',
  refreshLimiter,
  verifyCookieOrigin,
  (req, res) => authController.refresh(req, res),
);

authRouter.post(
  '/logout',
  verifyCookieOrigin,
  (req, res) => authController.logout(req, res),
);

authRouter.post(
  '/logout-all',
  requireAuth,
  (req, res) => authController.logoutAll(req, res),
);

authRouter.get(
  '/me',
  requireAuth,
  (req, res) => authController.getMe(req, res),
);

authRouter.delete(
  '/me',
  requireAuth,
  validate({ body: deleteAccountBodySchema }),
  (req, res) => authController.deleteMe(req, res),
);
