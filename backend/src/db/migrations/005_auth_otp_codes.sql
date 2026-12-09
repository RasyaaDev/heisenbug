ALTER TABLE auth_tokens ADD COLUMN IF NOT EXISTS otp_code_hash CHAR(64) DEFAULT NULL;
ALTER TABLE auth_tokens ADD COLUMN IF NOT EXISTS otp_attempts SMALLINT NOT NULL DEFAULT 0 CHECK (otp_attempts >= 0);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose_active
  ON auth_tokens (user_id, purpose, created_at DESC)
  WHERE consumed_at IS NULL;
