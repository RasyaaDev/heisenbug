import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { verifyCookieOrigin } from '../../middleware/csrf.js';
import {
  forgotPasswordLimiter,
  googleAuthLimiter,
  loginLimiter,
  refreshLimiter,
  registerLimiter,
  resetPasswordLimiter,
  verifyEmailLimiter,
} from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { authController } from './auth.controller.js';
import {
  changePasswordBodySchema,
  deleteAccountBodySchema,
  forgotPasswordBodySchema,
  googleCallbackQuerySchema,
  googleStartQuerySchema,
  loginBodySchema,
  registerBodySchema,
  resendVerificationBodySchema,
  resetPasswordBodySchema,
  updateProfileBodySchema,
  validateResetTokenBodySchema,
  verifyEmailBodySchema,
} from './auth.schema.js';

export const authRouter = Router();

authRouter.get('/providers', (req, res) => authController.providers(req, res));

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
  '/verify-email',
  verifyEmailLimiter,
  validate({ body: verifyEmailBodySchema }),
  (req, res) => authController.verifyEmail(req, res),
);

authRouter.post(
  '/resend-verification',
  verifyEmailLimiter,
  validate({ body: resendVerificationBodySchema }),
  (req, res) => authController.resendVerification(req, res),
);

authRouter.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validate({ body: forgotPasswordBodySchema }),
  (req, res) => authController.forgotPassword(req, res),
);

authRouter.post(
  '/reset-password/validate',
  resetPasswordLimiter,
  validate({ body: validateResetTokenBodySchema }),
  (req, res) => authController.validateResetToken(req, res),
);

authRouter.post(
  '/reset-password',
  resetPasswordLimiter,
  validate({ body: resetPasswordBodySchema }),
  (req, res) => authController.resetPassword(req, res),
);

authRouter.get(
  '/google',
  googleAuthLimiter,
  validate({ query: googleStartQuerySchema }),
  (req, res) => authController.googleStart(req, res),
);

authRouter.get(
  '/google/callback',
  googleAuthLimiter,
  validate({ query: googleCallbackQuerySchema }),
  (req, res) => authController.googleCallback(req, res),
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

authRouter.post(
  '/change-password',
  requireAuth,
  resetPasswordLimiter,
  validate({ body: changePasswordBodySchema }),
  (req, res) => authController.changePassword(req, res),
);

authRouter.get(
  '/me',
  requireAuth,
  (req, res) => authController.getMe(req, res),
);

authRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileBodySchema }),
  (req, res) => authController.updateMe(req, res),
);

authRouter.delete(
  '/me',
  requireAuth,
  validate({ body: deleteAccountBodySchema }),
  (req, res) => authController.deleteMe(req, res),
);
