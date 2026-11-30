import { fromMysqlDateTime, fromMysqlTimeOnly } from '../../utils/dates.js';
import { parseJsonColumn } from '../../utils/json.js';
import { computeAvailableWorkMinutes, type WorkBreak } from '../planner/engine/capacity.js';
import {
  DEFAULT_DURATION_MULTIPLIERS,
  DEFAULT_FACTOR_WEIGHTS,
  type DurationMultipliers,
  type FactorWeights,
} from '../planner/engine/mentalLoad.js';

export interface JoinedWorkProfileRow {
  user_id: string;
  timezone: string;
  role: 'worker' | 'student' | null;
  nudges_enabled: number | boolean;
  work_start: string | null;
  work_end: string | null;
  breaks_json: unknown;
  factor_weights_json: unknown;
  duration_multiplier_json: unknown;
  onboarding_completed_at: Date | string | null;
}

export interface InternalWorkProfile {
  user_id: string;
  timezone: string;
  role: 'worker' | 'student' | null;
  nudges_enabled: boolean;
  work_start: string | null;
  work_end: string | null;
  breaks: WorkBreak[];
  available_work_minutes: number | null;
  factor_weights: FactorWeights;
  duration_multiplier: DurationMultipliers;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
}

export interface OnboardingProfileDto {
  work_start: string | null;
  work_end: string | null;
  breaks: WorkBreak[];
  available_work_minutes: number | null;
  role: 'worker' | 'student' | null;
  timezone: string;
  nudges_enabled: boolean;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
}

export function hydrateWorkProfile(row: JoinedWorkProfileRow): InternalWorkProfile {
  const workStart = fromMysqlTimeOnly(row.work_start);
  const workEnd = fromMysqlTimeOnly(row.work_end);
  const breaks = parseJsonColumn<WorkBreak[]>(row.breaks_json, []);
  const factorWeights = parseJsonColumn<FactorWeights>(row.factor_weights_json, DEFAULT_FACTOR_WEIGHTS);
  const durationMultiplier = parseJsonColumn<DurationMultipliers>(
    row.duration_multiplier_json,
    DEFAULT_DURATION_MULTIPLIERS,
  );
  const completedAt = fromMysqlDateTime(row.onboarding_completed_at);

  const availableMinutes =
    workStart && workEnd ? computeAvailableWorkMinutes(workStart, workEnd, breaks) : null;

  return {
    user_id: row.user_id,
    timezone: row.timezone,
    role: row.role,
    nudges_enabled: Boolean(row.nudges_enabled),
    work_start: workStart,
    work_end: workEnd,
    breaks,
    available_work_minutes: availableMinutes,
    factor_weights: factorWeights,
    duration_multiplier: durationMultiplier,
    onboarding_completed: Boolean(completedAt && workStart && workEnd),
    onboarding_completed_at: completedAt,
  };
}

export function serializeOnboardingProfile(profile: InternalWorkProfile): OnboardingProfileDto {
  return {
    work_start: profile.work_start,
    work_end: profile.work_end,
    breaks: profile.breaks,
    available_work_minutes: profile.available_work_minutes,
    role: profile.role,
    timezone: profile.timezone,
    nudges_enabled: profile.nudges_enabled,
    onboarding_completed: profile.onboarding_completed,
    onboarding_completed_at: profile.onboarding_completed_at,
  };
}
