import type { Request, Response } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type { UpsertOnboardingInput } from './onboarding.schema.js';
import { onboardingService } from './onboarding.service.js';

export class OnboardingController {
  async getProfile(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const result = await onboardingService.getProfile(userId);
    res.status(200).json(result);
  }

  async upsertProfile(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<UpsertOnboardingInput>(res);
    const result = await onboardingService.upsertProfile(userId, body);
    res.status(200).json(result);
  }
}

export const onboardingController = new OnboardingController();
