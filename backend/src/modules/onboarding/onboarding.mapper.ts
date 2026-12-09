import { fromMysqlDateTime, fromMysqlTimeOnly } from '../../utils/dates.js';
import { parseJsonColumn } from '../../utils/json.js';
import { computeAvailableWorkMinutes, type WorkBreak } from '../planner/engine/capacity.js';
import {
  DEFAULT_DURATION_MULTIPLIERS,
  DEFAULT_FACTOR_WEIGHTS,
  type DurationMultipliers,
  type FactorWeights,
} from '../planner/engine/mentalLoad.js';

export type UserRole = 'worker' | 'student' | 'hybrid' | null;
export type StretchIntervalMinutes = 45 | 60 | 90;

const DEFAULT_WORK_DAYS: number[] = [1, 2, 3, 4, 5];

function normalizeWorkDays(raw: unknown): number[] {
  const parsed = parseJsonColumn<unknown[]>(raw, DEFAULT_WORK_DAYS);
  if (!Array.isArray(parsed)) return DEFAULT_WORK_DAYS;
  const cleaned = Array.from(
    new Set(
      parsed
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7),
    ),
  ).sort((a, b) => a - b);
  return cleaned.length > 0 ? cleaned : DEFAULT_WORK_DAYS;
}

function normalizeStretchInterval(raw: unknown): StretchIntervalMinutes {
  const num = Number(raw);
  if (num === 45 || num === 60 || num === 90) return num;
  return 60;
}

export interface JoinedWorkProfileRow {
  user_id: string;
  timezone: string;
  role: UserRole;
  nudges_enabled: number | boolean;
  work_start: string | null;
  work_end: string | null;
  breaks_json: unknown;
  work_days_json: unknown;
  stretch_interval_minutes: number | null;
  factor_weights_json: unknown;
  duration_multiplier_json: unknown;
  onboarding_completed_at: Date | string | null;
}

export interface InternalWorkProfile {
  user_id: string;
  timezone: string;
  role: UserRole;
  nudges_enabled: boolean;
  work_start: string | null;
  work_end: string | null;
  breaks: WorkBreak[];
  work_days: number[];
  stretch_interval_minutes: StretchIntervalMinutes;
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
  work_days: number[];
  stretch_interval_minutes: StretchIntervalMinutes;
  available_work_minutes: number | null;
  role: UserRole;
  timezone: string;
  nudges_enabled: boolean;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
}

export function hydrateWorkProfile(row: JoinedWorkProfileRow): InternalWorkProfile {
  const workStart = fromMysqlTimeOnly(row.work_start);
  const workEnd = fromMysqlTimeOnly(row.work_end);
  const breaks = parseJsonColumn<WorkBreak[]>(row.breaks_json, []);
  const workDays = normalizeWorkDays(row.work_days_json);
  const stretchInterval = normalizeStretchInterval(row.stretch_interval_minutes);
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
    work_days: workDays,
    stretch_interval_minutes: stretchInterval,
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
    work_days: profile.work_days,
    stretch_interval_minutes: profile.stretch_interval_minutes,
    available_work_minutes: profile.available_work_minutes,
    role: profile.role,
    timezone: profile.timezone,
    nudges_enabled: profile.nudges_enabled,
    onboarding_completed: profile.onboarding_completed,
    onboarding_completed_at: profile.onboarding_completed_at,
  };
}
