import { loadHydrationCount, saveHydrationCount } from './dashboardUtils';

export type RehatActivityType = 'stretch' | 'breath' | 'eye' | 'water';

export interface WaterGlassLog {
  index: number;
  timeLabel: string;
}

export interface RehatSessionLog {
  id: string;
  date: string;
  type: RehatActivityType;
  completedAt: string;
}

const WATER_LOGS_PREFIX = 'uwind_water_logs_v1_';
const REHAT_SESSIONS_KEY = 'uwind_rehat_sessions_v1';

export function formatCurrentClock(timezone: string): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
    return formatted;
  } catch {
    return '12:00';
  }
}

export function loadWaterLogs(isoDate: string): WaterGlassLog[] {
  const count = loadHydrationCount(isoDate);
  try {
    const raw = window.localStorage.getItem(`${WATER_LOGS_PREFIX}${isoDate}`);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (item): item is WaterGlassLog =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as WaterGlassLog).index === 'number' &&
            typeof (item as WaterGlassLog).timeLabel === 'string',
        );
        if (valid.length === count) {
          return valid;
        }
      }
    }
  } catch {
    return buildDefaultWaterLogs(count);
  }
  return buildDefaultWaterLogs(count);
}

function buildDefaultWaterLogs(count: number): WaterGlassLog[] {
  const defaults = ['09:15', '11:30', '13:45', '14:45', '15:45', '16:45'];
  return Array.from({ length: Math.max(0, Math.min(6, count)) }, (_, idx) => ({
    index: idx + 1,
    timeLabel: defaults[idx] ?? '16:00',
  }));
}

export function saveWaterLogs(isoDate: string, logs: WaterGlassLog[]): void {
  const clamped = logs.slice(0, 6);
  saveHydrationCount(isoDate, clamped.length);
  try {
    window.localStorage.setItem(`${WATER_LOGS_PREFIX}${isoDate}`, JSON.stringify(clamped));
  } catch {
    return;
  }
}

export function loadRehatSessions(): RehatSessionLog[] {
  try {
    const raw = window.localStorage.getItem(REHAT_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RehatSessionLog =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as RehatSessionLog).id === 'string' &&
        typeof (item as RehatSessionLog).date === 'string' &&
        typeof (item as RehatSessionLog).type === 'string',
    );
  } catch {
    return [];
  }
}

export function recordRehatSession(isoDate: string, type: RehatActivityType): RehatSessionLog[] {
  const existing = loadRehatSessions();
  const next: RehatSessionLog[] = [
    {
      id: `rehat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: isoDate,
      type,
      completedAt: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 120);

  try {
    window.localStorage.setItem(REHAT_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}
