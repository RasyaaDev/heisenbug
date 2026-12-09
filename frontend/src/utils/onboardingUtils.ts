import type { UserRole } from '../types/api';

export type OnboardingRoleChoice = 'worker' | 'student' | 'hybrid';
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type StretchFrequency = 90 | 60 | 45;

export interface OnboardingDraft {
  roleChoice: OnboardingRoleChoice;
  workDays: DayKey[];
  workDaysPreset: 'weekdays' | 'mon_sat' | 'flexible';
  workStart: string;
  workEnd: string;
  breakStart: string;
  breakEnd: string;
  customBreakOpen: boolean;
  stretchFrequency: StretchFrequency;
  nudgesEnabled: boolean;
}

export const DAY_ITEMS: { key: DayKey; shortLabel: string; fullLabel: string }[] = [
  { key: 'mon', shortLabel: 'Sen', fullLabel: 'Senin' },
  { key: 'tue', shortLabel: 'Sel', fullLabel: 'Selasa' },
  { key: 'wed', shortLabel: 'Rab', fullLabel: 'Rabu' },
  { key: 'thu', shortLabel: 'Kam', fullLabel: 'Kamis' },
  { key: 'fri', shortLabel: 'Jum', fullLabel: 'Jumat' },
  { key: 'sat', shortLabel: 'Sab', fullLabel: 'Sabtu' },
  { key: 'sun', shortLabel: 'Min', fullLabel: 'Minggu' },
];

export const DEFAULT_ONBOARDING_DRAFT: OnboardingDraft = {
  roleChoice: 'worker',
  workDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
  workDaysPreset: 'weekdays',
  workStart: '09:00',
  workEnd: '17:00',
  breakStart: '12:00',
  breakEnd: '13:00',
  customBreakOpen: false,
  stretchFrequency: 60,
  nudgesEnabled: true,
};

const STORAGE_KEY = 'uwind_onboarding_preferences_v1';

export function hhmmToMinutes(value: string): number {
  const parts = value.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

export function minutesToHhmm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 30, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function shiftHhmm(value: string, deltaMinutes: number, minMinutes: number, maxMinutes: number): string {
  const next = Math.max(minMinutes, Math.min(maxMinutes, hhmmToMinutes(value) + deltaMinutes));
  return minutesToHhmm(next);
}

export function getTimePeriodBadge(hhmm: string): { label: string; bg: string; ink: string } {
  const minutes = hhmmToMinutes(hhmm);
  if (minutes < 11 * 60) {
    return { label: 'Pagi', bg: '#FBF2E0', ink: '#6B4812' };
  }
  if (minutes < 15 * 60) {
    return { label: 'Siang', bg: '#E4F3F7', ink: '#1B4F61' };
  }
  if (minutes < 19 * 60) {
    return { label: 'Sore', bg: '#EEECF9', ink: '#433878' };
  }
  return { label: 'Malam', bg: '#E6EEF2', ink: '#253D4B' };
}

export function formatActiveHoursLabel(workStart: string, workEnd: string): string {
  const diff = Math.max(0, hhmmToMinutes(workEnd) - hhmmToMinutes(workStart));
  const hours = diff / 60;
  if (Number.isInteger(hours)) {
    return `Total ${hours} jam aktif`;
  }
  return `Total ${hours.toFixed(1).replace('.', ',')} jam aktif`;
}

export function computeBreakDurationMinutes(breakStart: string, breakEnd: string): number {
  return Math.max(0, hhmmToMinutes(breakEnd) - hhmmToMinutes(breakStart));
}

export function formatFirstNudgeTime(workStart: string, intervalMinutes: number): string {
  const target = Math.min(23 * 60 + 30, hhmmToMinutes(workStart) + intervalMinutes);
  return minutesToHhmm(target);
}

export function getTimezoneShortLabel(ianaTimezone: string): string {
  if (ianaTimezone === 'Asia/Makassar') return 'WITA';
  if (ianaTimezone === 'Asia/Jayapura') return 'WIT';
  return 'WIB';
}

export function formatWorkDaysSummary(workDays: DayKey[]): { left: string; right: string } {
  const count = workDays.length;
  const offCount = Math.max(0, 7 - count);
  const right = offCount === 0 ? 'Semua hari aktif' : `${offCount} hari libur penuh`;

  if (count === 0) {
    return { left: 'Belum ada hari aktif', right: '7 hari libur penuh' };
  }

  const ordered = DAY_ITEMS.filter((item) => workDays.includes(item.key));
  const indices = ordered.map((item) => DAY_ITEMS.findIndex((d) => d.key === item.key));
  const isContiguous = indices.every((val, idx) => idx === 0 || val === (indices[idx - 1] ?? 0) + 1);

  if (count === 1) {
    return { left: `1 hari aktif (${ordered[0]?.fullLabel ?? ''})`, right };
  }
  if (isContiguous) {
    const first = ordered[0]?.fullLabel ?? '';
    const last = ordered[ordered.length - 1]?.fullLabel ?? '';
    return { left: `${count} hari aktif (${first} \u2013 ${last})`, right };
  }
  const shortList = ordered.map((item) => item.shortLabel).join(', ');
  return { left: `${count} hari aktif (${shortList})`, right };
}

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function normalizeHhmm(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().slice(0, 5);
  return HHMM_RE.test(trimmed) ? trimmed : fallback;
}

export function normalizeRoleChoice(value: unknown): OnboardingRoleChoice {
  if (value === 'worker' || value === 'student' || value === 'hybrid') {
    return value;
  }
  if (value === 'both') {
    return 'hybrid';
  }
  return 'worker';
}

export function normalizeStretchFrequency(value: unknown): StretchFrequency {
  const num = Number(value);
  if (num === 45 || num === 60 || num === 90) {
    return num;
  }
  return 60;
}

export function mapRoleChoiceToApi(choice: OnboardingRoleChoice): UserRole {
  return normalizeRoleChoice(choice);
}

const DAY_TO_ISO: Record<DayKey, number> = {
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
  sun: 7,
};

const ISO_TO_DAY: Record<number, DayKey> = {
  1: 'mon',
  2: 'tue',
  3: 'wed',
  4: 'thu',
  5: 'fri',
  6: 'sat',
  7: 'sun',
};

export function dayKeysToIsoNumbers(days: DayKey[]): number[] {
  const nums = Array.from(new Set(days.map((d) => DAY_TO_ISO[d]))).sort((a, b) => a - b);
  return nums.length > 0 ? nums : [1, 2, 3, 4, 5];
}

export function isoNumbersToDayKeys(nums: number[]): DayKey[] {
  const keys = Array.from(new Set(nums))
    .sort((a, b) => a - b)
    .map((n) => ISO_TO_DAY[n])
    .filter((k): k is DayKey => k !== undefined);
  return keys.length > 0 ? keys : ['mon', 'tue', 'wed', 'thu', 'fri'];
}

export function inferWorkDaysPreset(days: DayKey[]): OnboardingDraft['workDaysPreset'] {
  if (days.length === 5 && !days.includes('sat') && !days.includes('sun')) {
    return 'weekdays';
  }
  if (days.length === 6 && !days.includes('sun')) {
    return 'mon_sat';
  }
  return 'flexible';
}

export function clampBreakWithinWorkHours(
  workStart: string,
  workEnd: string,
  breakStart: string,
  breakEnd: string,
): { start: string; end: string } | null {
  const ws = hhmmToMinutes(workStart);
  const we = hhmmToMinutes(workEnd);
  const bs = hhmmToMinutes(breakStart);
  const be = hhmmToMinutes(breakEnd);
  if (we - ws < 90) return null;
  if (bs >= ws && be <= we && be > bs && we - ws - (be - bs) >= 60) {
    return { start: breakStart, end: breakEnd };
  }
  const duration = Math.min(60, Math.max(15, we - ws - 60));
  const mid = Math.floor((ws + we) / 2 / 30) * 30;
  const clampedStart = Math.max(ws + 30, Math.min(we - duration - 30, mid - Math.floor(duration / 2)));
  const clampedEnd = clampedStart + duration;
  if (clampedEnd <= clampedStart || clampedStart < ws || clampedEnd > we) return null;
  return { start: minutesToHhmm(clampedStart), end: minutesToHhmm(clampedEnd) };
}

export function loadOnboardingDraft(): OnboardingDraft {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ONBOARDING_DRAFT;
    const parsed = JSON.parse(raw) as Partial<Record<keyof OnboardingDraft, unknown>>;
    const validDayKeys = new Set<DayKey>(DAY_ITEMS.map((d) => d.key));
    const parsedDays = Array.isArray(parsed.workDays)
      ? parsed.workDays.filter((d): d is DayKey => typeof d === 'string' && validDayKeys.has(d as DayKey))
      : [];
    const workDays = parsedDays.length > 0 ? parsedDays : DEFAULT_ONBOARDING_DRAFT.workDays;
    return {
      roleChoice: normalizeRoleChoice(parsed.roleChoice),
      workDays,
      workDaysPreset:
        parsed.workDaysPreset === 'weekdays' ||
        parsed.workDaysPreset === 'mon_sat' ||
        parsed.workDaysPreset === 'flexible'
          ? parsed.workDaysPreset
          : inferWorkDaysPreset(workDays),
      workStart: normalizeHhmm(parsed.workStart, DEFAULT_ONBOARDING_DRAFT.workStart),
      workEnd: normalizeHhmm(parsed.workEnd, DEFAULT_ONBOARDING_DRAFT.workEnd),
      breakStart: normalizeHhmm(parsed.breakStart, DEFAULT_ONBOARDING_DRAFT.breakStart),
      breakEnd: normalizeHhmm(parsed.breakEnd, DEFAULT_ONBOARDING_DRAFT.breakEnd),
      customBreakOpen: Boolean(parsed.customBreakOpen),
      stretchFrequency: normalizeStretchFrequency(parsed.stretchFrequency),
      nudgesEnabled:
        typeof parsed.nudgesEnabled === 'boolean'
          ? parsed.nudgesEnabled
          : DEFAULT_ONBOARDING_DRAFT.nudgesEnabled,
    };
  } catch {
    return DEFAULT_ONBOARDING_DRAFT;
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    return;
  }
}

export function normalizeWorkDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [1, 2, 3, 4, 5];
  const unique = Array.from(
    new Set(
      value
        .map((item) => Number(item))
        .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7),
    ),
  ).sort((a, b) => a - b);
  return unique.length > 0 ? unique : [1, 2, 3, 4, 5];
}
