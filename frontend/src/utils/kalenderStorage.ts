import type { MentalLoadLevel, OnboardingProfile, PlanHistoryItem } from '../types/api';
import { getTimezoneShortLabel, normalizeHhmm, normalizeWorkDays } from './onboardingUtils';
import type { CareBooking } from './careStorage';
import { getPsychologistById } from './careStorage';

export type CalendarCategoryId = 'fokus' | 'meeting' | 'rehat' | 'care';

export interface CalendarEventItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: CalendarCategoryId;
  mentalLoad: MentalLoadLevel;
  note: string;
  source: 'custom' | 'plan' | 'break' | 'care';
  subtitleTag?: string;
  status?: 'todo' | 'done' | 'skipped';
}

export interface SlotSafetyAssessment {
  safe: boolean;
  headline: string;
  detail: string;
}

const CUSTOM_EVENTS_KEY = 'uwind_calendar_events_v1';

const SHORT_DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const FULL_DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const FULL_MONTHS_ID = [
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
const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatIsoDateUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const dt = parseIsoDateUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatIsoDateUtc(dt);
}

export function getIsoWeekday(iso: string): number {
  const dow = parseIsoDateUtc(iso).getUTCDay();
  return dow === 0 ? 7 : dow;
}

export function formatDdMmYyyy(iso: string): string {
  const dt = parseIsoDateUtc(iso);
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${dt.getUTCFullYear()}`;
}

export function formatDdMm(iso: string): string {
  const dt = parseIsoDateUtc(iso);
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

export function formatMonthYearId(year: number, monthIndex: number): string {
  return `${FULL_MONTHS_ID[monthIndex] ?? 'Januari'} ${year}`;
}

export function getShortDayNameId(iso: string): string {
  return SHORT_DAYS_ID[parseIsoDateUtc(iso).getUTCDay()] ?? 'Sen';
}

export function getFullDayNameId(iso: string): string {
  return FULL_DAYS_ID[parseIsoDateUtc(iso).getUTCDay()] ?? 'Senin';
}

export function formatShortDayDateId(iso: string): string {
  const dt = parseIsoDateUtc(iso);
  const day = SHORT_DAYS_ID[dt.getUTCDay()] ?? 'Sen';
  const month = SHORT_MONTHS_ID[dt.getUTCMonth()] ?? 'Jan';
  return `${day.toUpperCase()}, ${dt.getUTCDate()} ${month.toUpperCase()}`;
}

export function getMondayOfIso(iso: string): string {
  const dt = parseIsoDateUtc(iso);
  const dow = dt.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return formatIsoDateUtc(dt);
}

export function getWeekDates(anchorIso: string): string[] {
  const monday = getMondayOfIso(anchorIso);
  return Array.from({ length: 7 }, (_, i) => shiftIsoDate(monday, i));
}

export function buildMonthGridDates(year: number, monthIndex: number): string[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const dow = firstOfMonth.getUTCDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const gridStart = new Date(firstOfMonth.getTime());
  gridStart.setUTCDate(firstOfMonth.getUTCDate() + diffToMon);

  const dates: string[] = [];
  for (let i = 0; i < 35; i += 1) {
    const dt = new Date(gridStart.getTime());
    dt.setUTCDate(gridStart.getUTCDate() + i);
    dates.push(formatIsoDateUtc(dt));
  }
  const lastDayOfMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const lastIso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;
  const tail = dates[dates.length - 1];
  if (tail && tail < lastIso) {
    for (let i = 35; i < 42; i += 1) {
      const dt = new Date(gridStart.getTime());
      dt.setUTCDate(gridStart.getUTCDate() + i);
      dates.push(formatIsoDateUtc(dt));
    }
  }
  return dates;
}

export function hhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 540;
  return h * 60 + m;
}

export function minutesToHhmm(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function loadCustomCalendarEvents(): CalendarEventItem[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CalendarEventItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CalendarEventItem).id === 'string' &&
        typeof (item as CalendarEventItem).title === 'string' &&
        typeof (item as CalendarEventItem).date === 'string',
    );
  } catch {
    return [];
  }
}

export function saveCustomCalendarEvents(items: CalendarEventItem[]): void {
  try {
    window.localStorage.setItem(CUSTOM_EVENTS_KEY, JSON.stringify(items));
  } catch {
    return;
  }
}

export function upsertCustomCalendarEvent(
  input: Omit<CalendarEventItem, 'id' | 'source'> & { id?: string },
): CalendarEventItem[] {
  const existing = loadCustomCalendarEvents();
  const nextItem: CalendarEventItem = {
    ...input,
    id: input.id ?? `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'custom',
  };
  const found = existing.some((item) => item.id === nextItem.id);
  const nextList = found
    ? existing.map((item) => (item.id === nextItem.id ? nextItem : item))
    : [...existing, nextItem];
  saveCustomCalendarEvents(nextList);
  return nextList;
}

export function deleteCustomCalendarEvent(eventId: string): CalendarEventItem[] {
  const nextList = loadCustomCalendarEvents().filter((item) => item.id !== eventId);
  saveCustomCalendarEvents(nextList);
  return nextList;
}

export function getMentalLoadText(level: MentalLoadLevel): string {
  if (level >= 5) return 'Sangat Berat';
  if (level === 4) return 'Berat';
  if (level === 3) return 'Sedang';
  if (level === 2) return 'Ringan';
  return 'Santai';
}

export function getEventVisualStyle(event: CalendarEventItem): {
  bg: string;
  border: string;
  metaColor: string;
  accent: string;
} {
  if (event.category === 'rehat') {
    return { bg: '#E4F2F7', border: '#D1E7F0', metaColor: '#1B576C', accent: '#2B85A4' };
  }
  if (event.category === 'care') {
    return { bg: '#E5F2EE', border: '#CBE2DB', metaColor: '#234A42', accent: '#356059' };
  }
  if (event.mentalLoad >= 4) {
    return { bg: '#FBECE8', border: '#F2D6CE', metaColor: '#8E3522', accent: '#C44332' };
  }
  if (event.category === 'meeting' || event.mentalLoad === 3) {
    return { bg: '#FBF2DE', border: '#F1E2BE', metaColor: '#7A5216', accent: '#D59C43' };
  }
  return { bg: '#E8F3EE', border: '#D2E7DD', metaColor: '#234A42', accent: '#356059' };
}

export function checkSlotRhythmSafety(
  startTime: string,
  endTime: string,
  profile: OnboardingProfile | null,
  timezone: string,
): SlotSafetyAssessment {
  const tz = getTimezoneShortLabel(timezone);
  const startM = hhmmToMinutes(startTime);
  const endM = hhmmToMinutes(endTime);
  if (endM <= startM) {
    return {
      safe: false,
      headline: 'Jam selesai harus lebih lambat.',
      detail: 'Sesuaikan jam selesai agar lebih akhir dari jam mulai acara.',
    };
  }

  const workEnd = normalizeHhmm(profile?.work_end, '17:00');
  const workEndM = hhmmToMinutes(workEnd);
  const breaks =
    profile?.breaks && profile.breaks.length > 0
      ? profile.breaks
      : [{ start: '12:00', end: '13:00', label: 'Istirahat Siang' }];

  for (const br of breaks) {
    const bStart = hhmmToMinutes(br.start);
    const bEnd = hhmmToMinutes(br.end);
    if (startM < bEnd && endM > bStart) {
      return {
        safe: false,
        headline: `Bentrok dengan ${br.label || 'istirahat'}.`,
        detail: `Jadwal ${startTime}-${endTime} tumpang tindih dengan jam rehat ${br.start}-${br.end} ${tz}.`,
      };
    }
  }

  if (endM > workEndM) {
    return {
      safe: false,
      headline: `Melewati batas tutup hari ${workEnd}.`,
      detail: `Acara selesai di ${endTime} ${tz}, lebih malam dari batas ritme kerjamu (${workEnd} ${tz}).`,
    };
  }

  const firstBreak = breaks[0];
  const breakLabel = firstBreak ? `${firstBreak.start}-${firstBreak.end}` : '12:00-13:00';
  return {
    safe: true,
    headline: `Slot ${startTime}-${endTime} masih aman.`,
    detail: `Tidak bentrok dengan istirahat ${breakLabel} dan masih selesai sebelum batas ${workEnd} ${tz}.`,
  };
}

export function buildMergedCalendarEvents(
  dates: string[],
  plans: PlanHistoryItem[],
  customEvents: CalendarEventItem[],
  careBookings: CareBooking[],
  profile: OnboardingProfile | null,
): CalendarEventItem[] {
  const dateSet = new Set(dates);
  const result: CalendarEventItem[] = [];
  const workDays = new Set(normalizeWorkDays(profile?.work_days));
  const workStartM = hhmmToMinutes(normalizeHhmm(profile?.work_start, '09:00'));
  const breaks =
    profile?.breaks && profile.breaks.length > 0
      ? profile.breaks
      : [{ start: '12:00', end: '13:00', label: 'Istirahat Utama & Makan Siang' }];

  for (const iso of dates) {
    if (workDays.has(getIsoWeekday(iso))) {
      breaks.forEach((br, idx) => {
        result.push({
          id: `break-${iso}-${idx}`,
          title: br.label || 'Istirahat Utama & Makan Siang',
          date: iso,
          startTime: br.start,
          endTime: br.end,
          category: 'rehat',
          mentalLoad: 1,
          note: 'Jadwal rehat rutin dari pengaturan ritme kerjamu.',
          source: 'break',
          subtitleTag: 'Rehat Fisik',
        });
      });
    }
  }

  for (const plan of plans) {
    if (!dateSet.has(plan.plan_date)) continue;
    let cursor = workStartM;
    const allTasks = [...plan.main_tasks, ...plan.side_tasks];
    allTasks.forEach((task, idx) => {
      let startM = task.scheduled_start
        ? hhmmToMinutes(task.scheduled_start)
        : task.time_hint.fixed_start
          ? hhmmToMinutes(task.time_hint.fixed_start)
          : cursor;
      const duration = Math.max(20, Math.min(120, task.estimated_minutes));

      for (const br of breaks) {
        const bStart = hhmmToMinutes(br.start);
        const bEnd = hhmmToMinutes(br.end);
        if (startM < bEnd && startM + duration > bStart) {
          startM = bEnd + 15;
        }
      }

      const endM = Math.min(22 * 60, startM + duration);
      cursor = endM + 15;

      result.push({
        id: `plan-task-${task.id}`,
        title: task.title,
        date: plan.plan_date,
        startTime: minutesToHhmm(startM),
        endTime: minutesToHhmm(endM),
        category: 'fokus',
        mentalLoad: task.mental_load,
        note: plan.ai_summary || '',
        source: 'plan',
        subtitleTag: task.task_type === 'main' ? `Utama #${idx + 1}` : 'Sampingan',
        status: task.status,
      });
    });
  }

  for (const booking of careBookings) {
    if (booking.status === 'cancelled' || !dateSet.has(booking.dateIso)) continue;
    const psy = getPsychologistById(booking.psychologistId);
    result.push({
      id: `care-${booking.id}`,
      title: `Sesi Psikolog Care (${booking.format === 'video' ? 'Online' : 'Chat'})`,
      date: booking.dateIso,
      startTime: booking.timeStart,
      endTime: booking.timeEnd,
      category: 'care',
      mentalLoad: 2,
      note: psy ? `${psy.name} · Ref ${booking.refCode}` : `Ref ${booking.refCode}`,
      source: 'care',
      subtitleTag: 'Sesi Care · Privat',
    });
  }

  for (const evt of customEvents) {
    if (!dateSet.has(evt.date)) continue;
    result.push(evt);
  }

  return result.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return hhmmToMinutes(a.startTime) - hhmmToMinutes(b.startTime);
  });
}
