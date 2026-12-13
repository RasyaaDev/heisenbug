ALTER TABLE users
  ADD COLUMN IF NOT EXISTS account_role VARCHAR(20) NOT NULL DEFAULT 'user';

ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_account_role;

ALTER TABLE users
  ADD CONSTRAINT chk_users_account_role
  CHECK (account_role IN ('user', 'psychologist'));

CREATE TABLE IF NOT EXISTS psychologist_profiles (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  display_name VARCHAR(120) NOT NULL,
  full_title VARCHAR(180) NOT NULL,
  category VARCHAR(24) NOT NULL DEFAULT 'stres_kerja'
    CHECK (category IN ('stres_kerja', 'burnout', 'akademik', 'cemas_tidur')),
  sipp_number VARCHAR(64) NOT NULL,
  education VARCHAR(200) NOT NULL DEFAULT 'Magister Psikologi Profesi Klinis',
  languages VARCHAR(120) NOT NULL DEFAULT 'Indonesia',
  formats_json JSONB NOT NULL DEFAULT '["video", "chat"]'::jsonb,
  summary VARCHAR(400) NOT NULL DEFAULT 'Mendampingi pengelolaan stres harian, batas kerja sehat, dan pemulihan energi.',
  approach TEXT NOT NULL DEFAULT 'Pendekatan kolaboratif berbasis bukti untuk membantu menyusun langkah pemulihan yang realistis.',
  suitable_for_json JSONB NOT NULL DEFAULT '["Merasa kelelahan mental berkepanjangan.", "Butuh ruang aman untuk menyusun batas diri.", "Ingin memulihkan ritme harian secara tenang."]'::jsonb,
  avatar_url VARCHAR(180) NOT NULL DEFAULT '/care/mascots/psikolog-1.png',
  availability_json JSONB NOT NULL DEFAULT '{"days":[1,2,3,4,5,6],"slots":["13:00","14:00","16:00","19:00"]}'::jsonb,
  is_accepting_bookings BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_psychologist_profiles_category
  ON psychologist_profiles (category, is_accepting_bookings);

CREATE TABLE IF NOT EXISTS care_bookings (
  id UUID PRIMARY KEY,
  ref_code VARCHAR(32) NOT NULL UNIQUE,
  client_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  psychologist_id UUID NOT NULL REFERENCES psychologist_profiles (id) ON DELETE CASCADE,
  format VARCHAR(16) NOT NULL CHECK (format IN ('video', 'chat')),
  session_date DATE NOT NULL,
  time_start CHAR(5) NOT NULL,
  time_end CHAR(5) NOT NULL,
  client_note TEXT NOT NULL DEFAULT '',
  share_weekly_load BOOLEAN NOT NULL DEFAULT FALSE,
  shared_load_snapshot_json JSONB DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'declined')),
  meeting_link VARCHAR(300) DEFAULT NULL,
  psychologist_response_note TEXT NOT NULL DEFAULT '',
  clinical_notes TEXT NOT NULL DEFAULT '',
  client_reflection TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_care_bookings_client_date
  ON care_bookings (client_user_id, session_date DESC);

CREATE INDEX IF NOT EXISTS idx_care_bookings_psychologist_status_date
  ON care_bookings (psychologist_id, status, session_date ASC);
