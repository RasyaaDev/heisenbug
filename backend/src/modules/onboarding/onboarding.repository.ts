import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db/pool.js';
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

type Queryable = typeof pool | PoolConnection;

interface JoinedWorkProfilePacket extends RowDataPacket, JoinedWorkProfileRow {}

export class OnboardingRepository {
  async findProfileByUserId(
    userId: string,
    conn: Queryable = pool,
  ): Promise<InternalWorkProfile | null> {
    const [rows] = await conn.execute<JoinedWorkProfilePacket[]>(
      `SELECT
         u.id AS user_id,
         u.timezone,
         u.role,
         u.nudges_enabled,
         TIME_FORMAT(p.work_start, '%H:%i') AS work_start,
         TIME_FORMAT(p.work_end, '%H:%i') AS work_end,
         p.breaks_json,
         p.factor_weights_json,
         p.duration_multiplier_json,
         p.onboarding_completed_at
       FROM users u
       LEFT JOIN user_work_profiles p ON p.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [userId],
    );

    const row = rows[0];
    return row ? hydrateWorkProfile(row) : null;
  }

  async upsertWorkProfile(
    conn: PoolConnection,
    userId: string,
    input: UpsertOnboardingInput,
  ): Promise<void> {
    const userUpdates: string[] = [];
    const userParams: Array<string | number | null> = [];

    if (input.role !== undefined) {
      userUpdates.push('role = ?');
      userParams.push(input.role);
    }
    if (input.timezone !== undefined) {
      userUpdates.push('timezone = ?');
      userParams.push(input.timezone);
    }
    if (input.nudges_enabled !== undefined) {
      userUpdates.push('nudges_enabled = ?');
      userParams.push(input.nudges_enabled ? 1 : 0);
    }

    if (userUpdates.length > 0) {
      userParams.push(userId);
      await conn.execute(
        `UPDATE users SET ${userUpdates.join(', ')} WHERE id = ?`,
        userParams,
      );
    }

    await conn.execute(
      `INSERT INTO user_work_profiles (
         user_id,
         work_start,
         work_end,
         breaks_json,
         factor_weights_json,
         duration_multiplier_json,
         onboarding_completed_at
       )
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE
         work_start = VALUES(work_start),
         work_end = VALUES(work_end),
         breaks_json = VALUES(breaks_json),
         onboarding_completed_at = COALESCE(onboarding_completed_at, UTC_TIMESTAMP(3))`,
      [
        userId,
        `${input.work_start}:00`,
        `${input.work_end}:00`,
        JSON.stringify(input.breaks),
        JSON.stringify(DEFAULT_FACTOR_WEIGHTS),
        JSON.stringify(DEFAULT_DURATION_MULTIPLIERS),
      ],
    );
  }
}

export const onboardingRepository = new OnboardingRepository();
