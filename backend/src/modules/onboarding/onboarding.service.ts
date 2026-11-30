import { withTransaction } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';
import {
  serializeOnboardingProfile,
  type OnboardingProfileDto,
} from './onboarding.mapper.js';
import { onboardingRepository } from './onboarding.repository.js';
import type { UpsertOnboardingInput } from './onboarding.schema.js';

export class OnboardingService {
  async getProfile(userId: string): Promise<{ profile: OnboardingProfileDto }> {
    const profile = await onboardingRepository.findProfileByUserId(userId);
    if (!profile) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }
    return { profile: serializeOnboardingProfile(profile) };
  }

  async upsertProfile(
    userId: string,
    input: UpsertOnboardingInput,
  ): Promise<{ profile: OnboardingProfileDto }> {
    const updated = await withTransaction(async (conn) => {
      const existing = await onboardingRepository.findProfileByUserId(userId, conn);
      if (!existing) {
        throw new NotFoundError('Akun tidak ditemukan.');
      }

      await onboardingRepository.upsertWorkProfile(conn, userId, input);
      const reloaded = await onboardingRepository.findProfileByUserId(userId, conn);
      if (!reloaded) {
        throw new Error('Failed to reload onboarding profile');
      }
      return reloaded;
    });

    return { profile: serializeOnboardingProfile(updated) };
  }
}

export const onboardingService = new OnboardingService();
