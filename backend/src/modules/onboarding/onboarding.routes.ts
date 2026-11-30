import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { onboardingController } from './onboarding.controller.js';
import { upsertOnboardingBodySchema } from './onboarding.schema.js';

export const onboardingRouter = Router();

onboardingRouter.use(requireAuth);

onboardingRouter.get('/', (req, res) => onboardingController.getProfile(req, res));

onboardingRouter.put(
  '/',
  validate({ body: upsertOnboardingBodySchema }),
  (req, res) => onboardingController.upsertProfile(req, res),
);
