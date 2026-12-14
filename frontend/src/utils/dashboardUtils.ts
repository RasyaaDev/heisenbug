import { useSyncExternalStore } from 'react';
import type {
  ClarifyingPrompt,
  DailyPlan,
  MentalLoadLevel,
  PlanTask,
  TaskType,
} from '../types/api';
import { getTimezoneShortLabel } from './onboardingUtils';

export interface DraftManualTask {
  id: string;
  title: string;
  task_type: TaskType;
  mental_load: MentalLoadLevel;
  estimated_minutes: number;
}

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const CURHAT_DRAFT_PREFIX = 'uwind_curhat_draft_';
const HYDRATION_PREFIX = 'uwind_hydration_';
const FIRST_DAY_SEEN_KEY = 'uwind_first_day_seen_v1';
const DEV_TODAY_OVERRIDE_KEY = 'uwind_dev_today_override_v1';
const DEV_TODAY_EVENT = 'uwind:dev-today-change';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getRealTodayIsoDate(timezone = 'Asia/Jakarta'): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) {
      return `${y}-${m}-${d}`;
    }
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export function readDevTodayOverride(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEV_TODAY_OVERRIDE_KEY);
    return raw && ISO_DATE_RE.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeDevTodayOverride(isoDate: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (isoDate && ISO_DATE_RE.test(isoDate)) {
      window.localStorage.setItem(DEV_TODAY_OVERRIDE_KEY, isoDate);
    } else {
      window.localStorage.removeItem(DEV_TODAY_OVERRIDE_KEY);
    }
    window.dispatchEvent(new CustomEvent(DEV_TODAY_EVENT));
  } catch {
    return;
  }
}

export function shiftIsoByDays(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoByMonths(isoDate: string, deltaMonths: number): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const targetFirst = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  const targetYear = targetFirst.getUTCFullYear();
  const targetMonthZero = targetFirst.getUTCMonth();
  const maxDay = new Date(Date.UTC(targetYear, targetMonthZero + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);
  return `${targetYear}-${String(targetMonthZero + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function subscribeDevTodayChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key === DEV_TODAY_OVERRIDE_KEY) {
      listener();
    }
  };
  window.addEventListener(DEV_TODAY_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(DEV_TODAY_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function getTodayIsoDate(timezone = 'Asia/Jakarta'): string {
  return readDevTodayOverride() ?? getRealTodayIsoDate(timezone);
}

export function useTodayIsoDate(timezone = 'Asia/Jakarta'): string {
  const override = useSyncExternalStore(
    subscribeDevTodayChange,
    readDevTodayOverride,
    () => null,
  );
  return override ?? getRealTodayIsoDate(timezone);
}

function parseIsoParts(isoDate: string): { year: number; month: number; day: number; weekday: number } {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 1;
  const day = Number(dStr) || 1;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return { year, month, day, weekday: utc.getUTCDay() };
}

export function formatFullIndonesianDate(isoDate: string): string {
  const { year, month, day, weekday } = parseIsoParts(isoDate);
  return `${DAY_NAMES_ID[weekday]}, ${day} ${MONTH_NAMES_ID[month - 1]} ${year}`;
}

export function formatShortDate(isoDate: string): string {
  const { year, month, day } = parseIsoParts(isoDate);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatDayAndShortDate(isoDate: string): string {
  const { weekday } = parseIsoParts(isoDate);
  return `${DAY_NAMES_ID[weekday]}, ${formatShortDate(isoDate)}`;
}

export function getTimeGreeting(timezone = 'Asia/Jakarta'): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      hour12: false,
    }).format(new Date());
    const hour = Number(hourStr);
    if (hour >= 4 && hour < 11) return 'Selamat pagi';
    if (hour >= 11 && hour < 15) return 'Selamat siang';
    if (hour >= 15 && hour < 19) return 'Selamat sore';
    return 'Selamat malam';
  } catch {
    return 'Selamat pagi';
  }
}

export function getFirstName(fullName: string | null | undefined): string {
  const trimmed = (fullName ?? '').trim();
  if (!trimmed) return 'Teman';
  return trimmed.split(/\s+/)[0] || 'Teman';
}

export function getInitials(fullName: string | null | undefined): string {
  const words = (fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = words[0];
  const second = words[1];
  if (!first) return 'UW';
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

export function estimateFinishTimeLabel(
  totalMinutes: number,
  taskCount: number,
  timezone = 'Asia/Jakarta',
): string {
  const breakMinutes = taskCount > 1 ? (taskCount - 1) * 5 : 0;
  const finishDate = new Date(Date.now() + (totalMinutes + breakMinutes) * 60 * 1000);
  const tz = getTimezoneShortLabel(timezone);
  try {
    const hhmm = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(finishDate);
    return `~${hhmm} ${tz}`;
  } catch {
    return `~${totalMinutes} mnt`;
  }
}

export function getNextStretchTimeLabel(
  intervalMinutes: number,
  timezone = 'Asia/Jakarta',
): string {
  const tz = getTimezoneShortLabel(timezone);
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '14');
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const totalNow = h * 60 + m;
    const step = intervalMinutes > 0 ? intervalMinutes : 60;
    const nextMin = Math.ceil((totalNow + 1) / step) * step;
    const wrapped = nextMin % (24 * 60);
    const nh = String(Math.floor(wrapped / 60)).padStart(2, '0');
    const nm = String(wrapped % 60).padStart(2, '0');
    return `${nh}:${nm} ${tz}`;
  } catch {
    return `15:00 ${tz}`;
  }
}

export function formatCompactDuration(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  if (safe < 60) {
    return `${safe}M`;
  }
  const hours = Math.floor(safe / 60);
  const remMinutes = safe % 60;
  if (remMinutes === 0) {
    return `${hours}J`;
  }
  return `${hours}J ${remMinutes}M`;
}

export function describeTaskSessions(minutes: number): {
  headerEstimate: string;
  subDuration: string;
} {
  const safeMinutes = Math.max(5, Math.round(minutes));
  if (safeMinutes < 45) {
    return {
      headerEstimate: `Est. ${safeMinutes} mnt`,
      subDuration: '1 sesi fokus',
    };
  }
  const sessions = Math.max(2, Math.min(4, Math.round(safeMinutes / 25)));
  const chunks: number[] = [];
  let remaining = safeMinutes;
  for (let i = 0; i < sessions; i += 1) {
    const slotsLeft = sessions - i;
    if (slotsLeft === 1) {
      chunks.push(remaining);
    } else {
      let part = Math.ceil(remaining / slotsLeft);
      if (safeMinutes % 5 === 0) {
        const snapped = Math.ceil(remaining / slotsLeft / 5) * 5;
        if (remaining - snapped >= (slotsLeft - 1) * 15) {
          part = snapped;
        }
      }
      chunks.push(part);
      remaining -= part;
    }
  }
  const parts = chunks.map((chunk) => `${chunk}m`).join(' + ');
  return {
    headerEstimate: `Est. ${sessions} sesi (${safeMinutes}m)`,
    subDuration: `${sessions} sesi fokus (${parts})`,
  };
}

export function getTaskDescriptionLine(task: PlanTask, rankIndex: number): string {
  if (task.factors) {
    const entries = [
      task.factors.time_pressure,
      task.factors.stakes,
      task.factors.cognitive,
      task.factors.emotion,
      task.factors.social,
      task.factors.uncertainty,
    ];
    const best = entries.find((item) => item.score > 0 && item.evidence.trim().length > 0);
    if (best) {
      return best.evidence.trim();
    }
  }
  if (task.source_quote && task.source_quote.trim().length > 0) {
    return task.source_quote.trim();
  }
  if (rankIndex === 0) {
    return 'Prioritas awal saat energi masih penuh · berjalan pertama dalam antrean';
  }
  if (rankIndex === 1) {
    return 'Cocok dikerjakan saat ritme kerja sudah stabil';
  }
  return 'Tugas ringan untuk penutup sebelum jeda atau Tutup Hari';
}

export function computeDraftMentalSummary(tasks: DraftManualTask[]): {
  totalMinutes: number;
  avgLevel: MentalLoadLevel;
  label: string;
  note: string;
} {
  if (tasks.length === 0) {
    return {
      totalMinutes: 0,
      avgLevel: 1,
      label: 'Kosong',
      note: 'Tambahkan 1 sampai 3 Tugas Utama dulu supaya antrean Fokus siap dijalankan.',
    };
  }
  const totalMinutes = tasks.reduce((sum, t) => sum + t.estimated_minutes, 0);
  const rawAvg = tasks.reduce((sum, t) => sum + t.mental_load, 0) / tasks.length;
  const clamped = Math.max(1, Math.min(5, Math.round(rawAvg))) as MentalLoadLevel;
  const label =
    clamped <= 2 ? 'Ringan' : clamped === 3 ? 'Seimbang' : clamped === 4 ? 'Padat' : 'Berat';

  const firstTask = tasks[0];
  const lastTask = tasks[tasks.length - 1];
  const firstHeavy = (firstTask?.mental_load ?? 0) >= 4;
  const lastLight = (lastTask?.mental_load ?? 5) <= 2;
  let note = 'Urutan sudah aman. Setiap sesi otomatis diselingi jeda rehat singkat.';
  if (firstHeavy && lastLight && tasks.length >= 2) {
    note = 'Urutan sudah pas. Tugas berat di awal saat energi pagi penuh, lalu otomatis lanjut ke tugas ringan.';
  } else if (clamped >= 4) {
    note = 'Beban hari ini cukup tinggi. Pastikan jeda minum dan stretch di antara sesi tidak terlewat.';
  }

  return { totalMinutes, avgLevel: clamped, label, note };
}

export function getMentalLoadBadgeStyle(level: MentalLoadLevel): {
  label: string;
  bg: string;
  color: string;
} {
  if (level >= 4) {
    return { label: level === 5 ? 'Sangat Berat' : 'Beban Berat', bg: '#FBECE8', color: '#7D3022' };
  }
  if (level === 3) {
    return { label: 'Sedang', bg: '#FBF2E0', color: '#6B4812' };
  }
  return { label: 'Ringan', bg: '#E5F2EC', color: '#234A42' };
}

export function loadCurhatDraft(planDate: string): string {
  try {
    return window.localStorage.getItem(`${CURHAT_DRAFT_PREFIX}${planDate}`) ?? '';
  } catch {
    return '';
  }
}

export function saveCurhatDraft(planDate: string, text: string): void {
  try {
    if (text.trim().length === 0) {
      window.localStorage.removeItem(`${CURHAT_DRAFT_PREFIX}${planDate}`);
    } else {
      window.localStorage.setItem(`${CURHAT_DRAFT_PREFIX}${planDate}`, text);
    }
  } catch {
    return;
  }
}

export function loadHydrationCount(planDate: string): number {
  try {
    const raw = window.localStorage.getItem(`${HYDRATION_PREFIX}${planDate}`);
    if (raw === null) return 2;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 6) return 2;
    return parsed;
  } catch {
    return 2;
  }
}

export function saveHydrationCount(planDate: string, count: number): void {
  try {
    window.localStorage.setItem(`${HYDRATION_PREFIX}${planDate}`, String(Math.max(0, Math.min(6, count))));
  } catch {
    return;
  }
}

export function hasSeenFirstDayWelcome(): boolean {
  try {
    return window.localStorage.getItem(FIRST_DAY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markFirstDayWelcomeSeen(): void {
  try {
    window.localStorage.setItem(FIRST_DAY_SEEN_KEY, '1');
  } catch {
    return;
  }
}

export interface ClarificationAnswerEntry {
  question: string;
  answer: string;
}

export function isTimeRelatedQuestion(question: string): boolean {
  return /(jam|pukul|waktu|deadline|jadwal|kapan)/i.test(question);
}

export function appendChipToAnswer(current: string, chip: string): string {
  const cleanedChip = chip.trim();
  if (!cleanedChip) return current;
  const trimmed = current.trim();
  if (!trimmed) return cleanedChip;
  const normalizedCurrent = trimmed.toLowerCase();
  if (normalizedCurrent.includes(cleanedChip.toLowerCase())) {
    return trimmed;
  }
  const separator = /[;,.\n]$/.test(trimmed) ? ' ' : '; ';
  return `${trimmed}${separator}${cleanedChip}`;
}

export function buildClarificationFollowUpDump(
  baseCurhat: string,
  answers: readonly ClarificationAnswerEntry[],
): string {
  const validAnswers = answers
    .map((entry) => ({
      question: entry.question.trim(),
      answer: entry.answer.trim(),
    }))
    .filter((entry) => entry.answer.length > 0);

  const cleanedBase = baseCurhat.trim();
  if (validAnswers.length === 0) {
    return cleanedBase.slice(0, 4000);
  }

  const lines = validAnswers.map((entry) =>
    entry.question.length > 0
      ? `- Terkait (${entry.question}): ${entry.answer}`
      : `- ${entry.answer}`,
  );

  const hasHeader = /\bJawaban tambahan:/i.test(cleanedBase);
  const combined = cleanedBase
    ? hasHeader
      ? `${cleanedBase}\n${lines.join('\n')}`
      : `${cleanedBase}\n\nJawaban tambahan:\n${lines.join('\n')}`
    : `Jawaban tambahan:\n${lines.join('\n')}`;

  if (combined.length <= 4000) {
    return combined;
  }

  const suffix = `\n\nJawaban tambahan:\n${lines.join('\n')}`;
  if (suffix.length >= 4000) {
    return suffix.slice(0, 4000);
  }
  const allowedBaseLength = Math.max(0, 4000 - suffix.length);
  return `${cleanedBase.slice(0, allowedBaseLength).trim()}${suffix}`.slice(0, 4000);
}

export function planHasTasks(plan: { main_tasks: unknown[]; side_tasks: unknown[] } | null): boolean {
  if (!plan) return false;
  return plan.main_tasks.length + plan.side_tasks.length > 0;
}

export function planNeedsBlockingClarification(
  plan: { ai_status: string; main_tasks: unknown[]; side_tasks: unknown[] } | null,
): boolean {
  if (!plan) return false;
  if (planHasTasks(plan)) return false;
  return (
    plan.ai_status === 'needs_clarification' ||
    plan.ai_status === 'no_tasks' ||
    plan.ai_status === 'safety'
  );
}

export function normalizeClarifyingPrompts(
  plan: Pick<DailyPlan, 'clarifying_questions' | 'clarifying_prompts'>,
): ClarifyingPrompt[] {
  if (Array.isArray(plan.clarifying_prompts) && plan.clarifying_prompts.length > 0) {
    return plan.clarifying_prompts
      .map((item) => ({
        question: item.question.trim(),
        placeholder: (item.placeholder ?? '').trim(),
        options: Array.isArray(item.options)
          ? item.options.map((opt) => opt.trim()).filter((opt) => opt.length > 0).slice(0, 5)
          : [],
      }))
      .filter((item) => item.question.length > 0);
  }
  return plan.clarifying_questions
    .map((q) => q.trim())
    .filter((q) => q.length > 0)
    .map((question) => ({
      question,
      placeholder: '',
      options: [],
    }));
}
