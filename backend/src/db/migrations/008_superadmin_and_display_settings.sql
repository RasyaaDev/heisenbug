ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_account_role;

ALTER TABLE users
  ADD CONSTRAINT chk_users_account_role
  CHECK (account_role IN ('user', 'psychologist', 'superadmin'));

CREATE TABLE IF NOT EXISTS app_display_settings (
  id VARCHAR(32) PRIMARY KEY,
  display_preset VARCHAR(24) NOT NULL DEFAULT '1440x900'
    CHECK (display_preset IN ('1440x900', '1440x1024')),
  updated_by UUID DEFAULT NULL REFERENCES users (id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_display_settings (id, display_preset)
VALUES ('global', '1440x900')
ON CONFLICT (id) DO NOTHING;
