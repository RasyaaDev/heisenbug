CREATE TABLE IF NOT EXISTS user_work_profiles (
  user_id CHAR(36) NOT NULL,
  work_start TIME NOT NULL,
  work_end TIME NOT NULL,
  breaks_json JSON NOT NULL,
  factor_weights_json JSON NOT NULL,
  duration_multiplier_json JSON NOT NULL,
  onboarding_completed_at DATETIME(3) DEFAULT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_user_work_profiles_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS daily_plans (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  plan_date DATE NOT NULL,
  raw_dump TEXT NOT NULL,
  ai_status ENUM('ok', 'needs_clarification', 'no_tasks', 'safety') NOT NULL DEFAULT 'ok',
  ai_summary TEXT DEFAULT NULL,
  clarifying_questions_json JSON DEFAULT NULL,
  available_work_minutes SMALLINT UNSIGNED NOT NULL,
  total_estimated_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  daily_stress_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  capacity_status ENUM('safe', 'tight', 'overloaded') NOT NULL DEFAULT 'safe',
  llm_provider VARCHAR(32) DEFAULT NULL,
  llm_model VARCHAR(64) DEFAULT NULL,
  prompt_version VARCHAR(32) DEFAULT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_daily_plans_user_date (user_id, plan_date),
  KEY idx_daily_plans_user_id (user_id),
  CONSTRAINT fk_daily_plans_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS plan_tasks (
  id CHAR(36) NOT NULL,
  plan_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  source ENUM('ai', 'manual') NOT NULL DEFAULT 'ai',
  title VARCHAR(200) NOT NULL,

  suggested_type ENUM('main', 'side') DEFAULT NULL,
  task_type ENUM('main', 'side') NOT NULL DEFAULT 'side',
  priority_score DECIMAL(4,3) NOT NULL DEFAULT 0.000,
  priority_rank SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  user_emphasis TINYINT UNSIGNED NOT NULL DEFAULT 0,

  p1_cognitive TINYINT UNSIGNED NOT NULL DEFAULT 0,
  p2_stakes TINYINT UNSIGNED NOT NULL DEFAULT 0,
  p3_time_pressure TINYINT UNSIGNED NOT NULL DEFAULT 0,
  p4_social TINYINT UNSIGNED NOT NULL DEFAULT 0,
  p5_uncertainty TINYINT UNSIGNED NOT NULL DEFAULT 0,
  p6_emotion TINYINT UNSIGNED NOT NULL DEFAULT 0,
  factors_evidence_json JSON DEFAULT NULL,

  ai_mental_load TINYINT UNSIGNED DEFAULT NULL,
  ai_estimated_minutes SMALLINT UNSIGNED DEFAULT NULL,
  mental_load TINYINT UNSIGNED NOT NULL,
  estimated_minutes SMALLINT UNSIGNED NOT NULL,
  is_mental_load_overridden TINYINT(1) NOT NULL DEFAULT 0,
  is_duration_overridden TINYINT(1) NOT NULL DEFAULT 0,
  is_type_overridden TINYINT(1) NOT NULL DEFAULT 0,

  hint_fixed_start TIME DEFAULT NULL,
  hint_deadline TIME DEFAULT NULL,
  outside_work_hours TINYINT(1) NOT NULL DEFAULT 0,
  scheduled_start TIME DEFAULT NULL,
  scheduled_end TIME DEFAULT NULL,

  source_quote VARCHAR(500) DEFAULT NULL,
  ai_confidence ENUM('low', 'medium', 'high') DEFAULT NULL,
  status ENUM('todo', 'done', 'skipped') NOT NULL DEFAULT 'todo',
  completed_at DATETIME(3) DEFAULT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  KEY idx_plan_tasks_plan_type_rank (plan_id, task_type, priority_rank),
  KEY idx_plan_tasks_user_calibration (user_id, is_mental_load_overridden, is_duration_overridden),
  CONSTRAINT fk_plan_tasks_plan
    FOREIGN KEY (plan_id) REFERENCES daily_plans (id) ON DELETE CASCADE,
  CONSTRAINT fk_plan_tasks_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_plan_tasks_factors CHECK (
    p1_cognitive <= 2 AND p2_stakes <= 2 AND p3_time_pressure <= 2 AND
    p4_social <= 2 AND p5_uncertainty <= 2 AND p6_emotion <= 2 AND user_emphasis <= 2
  ),
  CONSTRAINT chk_plan_tasks_mental_load CHECK (
    mental_load BETWEEN 1 AND 5 AND (ai_mental_load IS NULL OR ai_mental_load BETWEEN 1 AND 5)
  ),
  CONSTRAINT chk_plan_tasks_minutes CHECK (
    estimated_minutes BETWEEN 5 AND 480 AND (ai_estimated_minutes IS NULL OR ai_estimated_minutes BETWEEN 5 AND 480)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  plan_id CHAR(36) DEFAULT NULL,
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(64) NOT NULL,
  prompt_version VARCHAR(32) NOT NULL,
  status ENUM('success', 'repaired', 'failed', 'safety_blocked') NOT NULL,
  retry_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  latency_ms INT UNSIGNED NOT NULL,
  input_tokens INT UNSIGNED DEFAULT NULL,
  output_tokens INT UNSIGNED DEFAULT NULL,
  error_code VARCHAR(64) DEFAULT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_ai_logs_user_created (user_id, created_at),
  KEY idx_ai_logs_provider_model (provider, model),
  CONSTRAINT fk_ai_logs_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_ai_logs_plan
    FOREIGN KEY (plan_id) REFERENCES daily_plans (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
