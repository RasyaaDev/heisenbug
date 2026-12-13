import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_DURATION_MULTIPLIERS,
  DEFAULT_FACTOR_WEIGHTS,
} from '../modules/planner/engine/mentalLoad.js';
import { hashPassword } from '../utils/crypto.js';
import { pool, withTransaction } from './pool.js';

const SUPERADMIN_EMAIL = process.env.SEED_SUPERADMIN_EMAIL || 'superadmin@uwind.id';
const SUPERADMIN_USN = process.env.SEED_SUPERADMIN_USN || 'superadmin';
const SUPERADMIN_NAME = process.env.SEED_SUPERADMIN_NAME || 'Superadmin Uwind';
const SUPERADMIN_PASSWORD = process.env.SEED_SUPERADMIN_PASSWORD || 'SuperAdmin123!';

export async function seedSuperadmin(): Promise<{
  id: string;
  email: string;
  usn: string;
  created: boolean;
}> {
  const existing = await pool.query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1 OR usn = $2 LIMIT 1',
    [SUPERADMIN_EMAIL, SUPERADMIN_USN],
  );

  if (existing.rows[0]) {
    const userId = existing.rows[0].id;
    await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE users
         SET account_role = 'superadmin',
             role = COALESCE(role, 'worker'),
             email_verified_at = COALESCE(email_verified_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [userId],
      );
      await conn.query(
        `INSERT INTO user_work_profiles (
           user_id, work_start, work_end, breaks_json, work_days_json,
           stretch_interval_minutes, factor_weights_json, duration_multiplier_json, onboarding_completed_at
         )
         VALUES ($1, '09:00', '17:00', $2::jsonb, $3::jsonb, 60, $4::jsonb, $5::jsonb, NOW())
         ON CONFLICT (user_id) DO NOTHING`,
        [
          userId,
          JSON.stringify([{ start: '12:00', end: '13:00', label: 'Istirahat Siang' }]),
          JSON.stringify([1, 2, 3, 4, 5]),
          JSON.stringify(DEFAULT_FACTOR_WEIGHTS),
          JSON.stringify(DEFAULT_DURATION_MULTIPLIERS),
        ],
      );
    });
    return { id: userId, email: SUPERADMIN_EMAIL, usn: SUPERADMIN_USN, created: false };
  }

  const userId = randomUUID();
  const passwordHash = await hashPassword(SUPERADMIN_PASSWORD);

  await withTransaction(async (conn) => {
    await conn.query(
      `INSERT INTO users (
         id, nama, usn, email, password_hash, timezone, role, account_role, email_verified_at
       )
       VALUES ($1, $2, $3, $4, $5, 'Asia/Jakarta', 'worker', 'superadmin', NOW())`,
      [userId, SUPERADMIN_NAME, SUPERADMIN_USN, SUPERADMIN_EMAIL, passwordHash],
    );

    await conn.query(
      `INSERT INTO user_work_profiles (
         user_id, work_start, work_end, breaks_json, work_days_json,
         stretch_interval_minutes, factor_weights_json, duration_multiplier_json, onboarding_completed_at
       )
       VALUES ($1, '09:00', '17:00', $2::jsonb, $3::jsonb, 60, $4::jsonb, $5::jsonb, NOW())`,
      [
        userId,
        JSON.stringify([{ start: '12:00', end: '13:00', label: 'Istirahat Siang' }]),
        JSON.stringify([1, 2, 3, 4, 5]),
        JSON.stringify(DEFAULT_FACTOR_WEIGHTS),
        JSON.stringify(DEFAULT_DURATION_MULTIPLIERS),
      ],
    );
  });

  return { id: userId, email: SUPERADMIN_EMAIL, usn: SUPERADMIN_USN, created: true };
}

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedSuperadmin()
    .then(async (res) => {
      console.log('Seed superadmin complete:', res);
      await pool.end();
    })
    .catch(async (err: unknown) => {
      console.error('Seed superadmin failed:', err);
      await pool.end();
      process.exit(1);
    });
}
