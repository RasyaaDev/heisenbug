ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IS NULL OR role IN ('worker', 'student', 'hybrid'));

ALTER TABLE user_work_profiles
  ADD COLUMN IF NOT EXISTS work_days_json JSONB NOT NULL DEFAULT '[1, 2, 3, 4, 5]'::jsonb;

ALTER TABLE user_work_profiles
  ADD COLUMN IF NOT EXISTS stretch_interval_minutes SMALLINT NOT NULL DEFAULT 60;

ALTER TABLE user_work_profiles DROP CONSTRAINT IF EXISTS chk_user_work_profiles_stretch_interval;

ALTER TABLE user_work_profiles
  ADD CONSTRAINT chk_user_work_profiles_stretch_interval
  CHECK (stretch_interval_minutes IN (45, 60, 90));
