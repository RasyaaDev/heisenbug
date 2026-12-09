import { pool, type DbClient, type Queryable } from '../../db/pool.js';
import {
  DEFAULT_DURATION_MULTIPLIERS,
  DEFAULT_FACTOR_WEIGHTS,
} from '../planner/engine/mentalLoad.js';
import {
  hydrateWorkProfile,
  type InternalWorkProfile,
  type JoinedWorkProfileRow,
} from './onboarding.mapper.js';
import type { UpsertOnboardingInput } from './onboarding.schema.js';

export class OnboardingRepository {
  async findProfileByUserId(
    userId: string,
    conn: Queryable = pool,
  ): Promise<InternalWorkProfile | null> {
    const { rows } = await conn.query<JoinedWorkProfileRow>(
      `SELECT
         u.id AS user_id,
         u.timezone,
         u.role,
         u.nudges_enabled,
         TO_CHAR(p.work_start, 'HH24:MI') AS work_start,
         TO_CHAR(p.work_end, 'HH24:MI') AS work_end,
         p.breaks_json,
         p.work_days_json,
         p.stretch_interval_minutes,
         p.factor_weights_json,
         p.duration_multiplier_json,
         p.onboarding_completed_at
       FROM users u
       LEFT JOIN user_work_profiles p ON p.user_id = u.id
       WHERE u.id = $1
       LIMIT 1`,
      [userId],
    );

    const row = rows[0];
    return row ? hydrateWorkProfile(row) : null;
  }

  async upsertWorkProfile(
    conn: DbClient,
    userId: string,
    input: UpsertOnboardingInput,
  ): Promise<void> {
    const userUpdates: string[] = [];
    const userParams: Array<string | boolean | null> = [];

    if (input.role !== undefined) {
      userParams.push(input.role);
      userUpdates.push(`role = $${userParams.length}`);
    }
    if (input.timezone !== undefined) {
      userParams.push(input.timezone);
      userUpdates.push(`timezone = $${userParams.length}`);
    }
    if (input.nudges_enabled !== undefined) {
      userParams.push(input.nudges_enabled);
      userUpdates.push(`nudges_enabled = $${userParams.length}`);
    }

    if (userUpdates.length > 0) {
      userUpdates.push('updated_at = NOW()');
      userParams.push(userId);
      await conn.query(
        `UPDATE users SET ${userUpdates.join(', ')} WHERE id = $${userParams.length}`,
        userParams,
      );
    }

    const workDaysParam =
      input.work_days !== undefined ? JSON.stringify(input.work_days) : null;
    const stretchParam =
      input.stretch_interval_minutes !== undefined ? input.stretch_interval_minutes : null;

    await conn.query(
      `INSERT INTO user_work_profiles (
         user_id,
         work_start,
         work_end,
         breaks_json,
         work_days_json,
         stretch_interval_minutes,
         factor_weights_json,
         duration_multiplier_json,
         onboarding_completed_at
       )
       VALUES (
         $1,
         $2,
         $3,
         $4::jsonb,
         COALESCE($5::jsonb, '[1, 2, 3, 4, 5]'::jsonb),
         COALESCE($6::smallint, 60),
         $7::jsonb,
         $8::jsonb,
         NOW()
       )
       ON CONFLICT (user_id) DO UPDATE SET
         work_start = EXCLUDED.work_start,
         work_end = EXCLUDED.work_end,
         breaks_json = EXCLUDED.breaks_json,
         work_days_json = COALESCE($5::jsonb, user_work_profiles.work_days_json),
         stretch_interval_minutes = COALESCE($6::smallint, user_work_profiles.stretch_interval_minutes),
         onboarding_completed_at = COALESCE(user_work_profiles.onboarding_completed_at, NOW()),
         updated_at = NOW()`,
      [
        userId,
        `${input.work_start}:00`,
        `${input.work_end}:00`,
        JSON.stringify(input.breaks),
        workDaysParam,
        stretchParam,
        JSON.stringify(DEFAULT_FACTOR_WEIGHTS),
        JSON.stringify(DEFAULT_DURATION_MULTIPLIERS),
      ],
    );
  }
}

export const onboardingRepository = new OnboardingRepository();
