CREATE TABLE IF NOT EXISTS user_work_profiles (
  user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  work_start TIME NOT NULL,
  work_end TIME NOT NULL,
  breaks_json JSONB NOT NULL,
  factor_weights_json JSONB NOT NULL,
  duration_multiplier_json JSONB NOT NULL,
  onboarding_completed_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_plans (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_date DATE NOT NULL,
  raw_dump TEXT NOT NULL,
  ai_status VARCHAR(32) NOT NULL DEFAULT 'ok' CHECK (ai_status IN ('ok', 'needs_clarification', 'no_tasks', 'safety')),
  ai_summary TEXT DEFAULT NULL,
  clarifying_questions_json JSONB DEFAULT NULL,
  available_work_minutes SMALLINT NOT NULL CHECK (available_work_minutes >= 0),
  total_estimated_minutes SMALLINT NOT NULL DEFAULT 0 CHECK (total_estimated_minutes >= 0),
  daily_stress_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  capacity_status VARCHAR(16) NOT NULL DEFAULT 'safe' CHECK (capacity_status IN ('safe', 'tight', 'overloaded')),
  llm_provider VARCHAR(32) DEFAULT NULL,
  llm_model VARCHAR(64) DEFAULT NULL,
  prompt_version VARCHAR(32) DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_daily_plans_user_date UNIQUE (user_id, plan_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_plans_user_id ON daily_plans (user_id);

CREATE TABLE IF NOT EXISTS plan_tasks (
  id UUID PRIMARY KEY,
  plan_id UUID NOT NULL REFERENCES daily_plans (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source VARCHAR(16) NOT NULL DEFAULT 'ai' CHECK (source IN ('ai', 'manual')),
  title VARCHAR(200) NOT NULL,
  suggested_type VARCHAR(16) DEFAULT NULL CHECK (suggested_type IS NULL OR suggested_type IN ('main', 'side')),
  task_type VARCHAR(16) NOT NULL DEFAULT 'side' CHECK (task_type IN ('main', 'side')),
  priority_score NUMERIC(4,3) NOT NULL DEFAULT 0.000,
  priority_rank SMALLINT NOT NULL DEFAULT 1 CHECK (priority_rank >= 0),
  user_emphasis SMALLINT NOT NULL DEFAULT 0,
  p1_cognitive SMALLINT NOT NULL DEFAULT 0,
  p2_stakes SMALLINT NOT NULL DEFAULT 0,
  p3_time_pressure SMALLINT NOT NULL DEFAULT 0,
  p4_social SMALLINT NOT NULL DEFAULT 0,
  p5_uncertainty SMALLINT NOT NULL DEFAULT 0,
  p6_emotion SMALLINT NOT NULL DEFAULT 0,
  factors_evidence_json JSONB DEFAULT NULL,
  ai_mental_load SMALLINT DEFAULT NULL,
  ai_estimated_minutes SMALLINT DEFAULT NULL,
  mental_load SMALLINT NOT NULL,
  estimated_minutes SMALLINT NOT NULL,
  is_mental_load_overridden BOOLEAN NOT NULL DEFAULT FALSE,
  is_duration_overridden BOOLEAN NOT NULL DEFAULT FALSE,
  is_type_overridden BOOLEAN NOT NULL DEFAULT FALSE,
  hint_fixed_start TIME DEFAULT NULL,
  hint_deadline TIME DEFAULT NULL,
  outside_work_hours BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_start TIME DEFAULT NULL,
  scheduled_end TIME DEFAULT NULL,
  source_quote VARCHAR(500) DEFAULT NULL,
  ai_confidence VARCHAR(16) DEFAULT NULL CHECK (ai_confidence IS NULL OR ai_confidence IN ('low', 'medium', 'high')),
  status VARCHAR(16) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'done', 'skipped')),
  completed_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_plan_tasks_factors CHECK (
    p1_cognitive BETWEEN 0 AND 2 AND p2_stakes BETWEEN 0 AND 2 AND p3_time_pressure BETWEEN 0 AND 2 AND
    p4_social BETWEEN 0 AND 2 AND p5_uncertainty BETWEEN 0 AND 2 AND p6_emotion BETWEEN 0 AND 2 AND
    user_emphasis BETWEEN 0 AND 2
  ),
  CONSTRAINT chk_plan_tasks_mental_load CHECK (
    mental_load BETWEEN 1 AND 5 AND (ai_mental_load IS NULL OR ai_mental_load BETWEEN 1 AND 5)
  ),
  CONSTRAINT chk_plan_tasks_minutes CHECK (
    estimated_minutes BETWEEN 5 AND 480 AND (ai_estimated_minutes IS NULL OR ai_estimated_minutes BETWEEN 5 AND 480)
  )
);

CREATE INDEX IF NOT EXISTS idx_plan_tasks_plan_type_rank ON plan_tasks (plan_id, task_type, priority_rank);
CREATE INDEX IF NOT EXISTS idx_plan_tasks_user_calibration ON plan_tasks (user_id, is_mental_load_overridden, is_duration_overridden);

CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_id UUID DEFAULT NULL REFERENCES daily_plans (id) ON DELETE SET NULL,
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(64) NOT NULL,
  prompt_version VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL CHECK (status IN ('success', 'repaired', 'failed', 'safety_blocked')),
  retry_count SMALLINT NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  latency_ms INTEGER NOT NULL CHECK (latency_ms >= 0),
  input_tokens INTEGER DEFAULT NULL CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens INTEGER DEFAULT NULL CHECK (output_tokens IS NULL OR output_tokens >= 0),
  error_code VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_logs_user_created ON ai_generation_logs (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_logs_provider_model ON ai_generation_logs (provider, model);
