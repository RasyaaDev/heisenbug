import type { AmbientSoundId } from './ambientAudio';

export type BrainDumpTag = 'Ide' | 'Kerja' | 'Pribadi';
export type StudioTheme = 'dark' | 'light';
export type TimerPhase = 'focus' | 'short_break' | 'long_break';

export interface BrainDumpNote {
  id: string;
  text: string;
  tag: BrainDumpTag;
  timeLabel: string;
  promoted?: boolean;
}

export interface StudioAudioPrefs {
  preset: AmbientSoundId;
  ambientVolume: number;
  bellVolume: number;
  autoPauseOnBreak: boolean;
}

export interface AudioPillPosition {
  x: number;
  y: number;
}

export interface PomodoroConfig {
  enabled: boolean;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartBreak: boolean;
  autoStartNextFocus: boolean;
}

export interface PomodoroSegment {
  phase: TimerPhase;
  minutes: number;
}

export interface TimerSessionState {
  phase: TimerPhase;
  targetDurationMinutes: number;
  pomodoroEnabled: boolean;
  schedule: PomodoroSegment[];
  segmentIndex: number;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  targetEndAt: number | null;
  focusMinutesSinceStretch: number;
  activeTaskId: string | null;
  pendingOverlay: boolean;
}

export interface FocusSessionLog {
  id: string;
  date: string;
  phase: TimerPhase;
  durationMinutes: number;
  taskId: string | null;
  taskTitle: string | null;
  completedAt: string;
}

export interface ActiveFocusSessionSummary {
  active: boolean;
  running: boolean;
  phase: TimerPhase;
  remainingSeconds: number;
}

const DUMP_PREFIX = 'uwind_brain_dump_v1_';
const THEME_KEY = 'uwind_studio_theme_v1';
const SOUND_KEY = 'uwind_studio_sound_v1';
const AUDIO_POS_KEY = 'uwind_audio_pill_pos_v1';
const POMODORO_CONFIG_KEY = 'uwind_pomodoro_config_v2';
const TIMER_SESSION_PREFIX = 'uwind_timer_session_v2_';
const FOCUS_SESSIONS_KEY = 'uwind_focus_sessions_v1';
const FOCUS_FLOW_PREFIX = 'uwind_focus_flow_v1_';
const INCOMPLETE_COUNT_PREFIX = 'uwind_plan_incomplete_v1_';

export const FOCUS_SESSION_CHANGE_EVENT = 'uwind:focus-session-changed';

export function dispatchFocusSessionChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(FOCUS_SESSION_CHANGE_EVENT));
}

export const DEFAULT_POMODORO_CONFIG: PomodoroConfig = {
  enabled: true,
  focusMinutes: 20,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 3,
  autoStartBreak: false,
  autoStartNextFocus: false,
};

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Splits a user-selected focus duration (e.g. 60m) into Pomodoro segments
 * (e.g. 20m focus -> 5m break -> 20m focus -> 5m break -> 20m focus -> 15m long break).
 */
export function buildPomodoroSchedule(
  totalTargetMinutes: number,
  config: PomodoroConfig,
): PomodoroSegment[] {
  const safeTotal = Math.max(5, Math.min(60, Math.round(totalTargetMinutes)));
  const blockMin = Math.max(5, Math.min(60, config.focusMinutes));
  const shortMin = Math.max(1, Math.min(15, config.shortBreakMinutes));
  const longMin = Math.max(5, Math.min(30, config.longBreakMinutes));
  const longEvery = Math.max(2, Math.min(6, config.sessionsBeforeLongBreak));

  const focusBlocks: number[] = [];
  if (safeTotal <= blockMin + 5) {
    focusBlocks.push(safeTotal);
  } else {
    let remaining = safeTotal;
    while (remaining > 0) {
      if (remaining <= blockMin + 5) {
        focusBlocks.push(remaining);
        break;
      }
      focusBlocks.push(blockMin);
      remaining -= blockMin;
    }
  }

  const segments: PomodoroSegment[] = [];
  focusBlocks.forEach((mins, idx) => {
    segments.push({ phase: 'focus', minutes: mins });
    const completedBlocks = idx + 1;
    const isLastBlock = idx === focusBlocks.length - 1;
    const hitsLongBreakCycle = completedBlocks % longEvery === 0;
    const shouldUseLongBreak = hitsLongBreakCycle || (isLastBlock && focusBlocks.length >= 2);
    segments.push({
      phase: shouldUseLongBreak ? 'long_break' : 'short_break',
      minutes: shouldUseLongBreak ? longMin : shortMin,
    });
  });

  return segments;
}

export function loadBrainDumpNotes(isoDate: string): BrainDumpNote[] {
  try {
    const raw = window.localStorage.getItem(`${DUMP_PREFIX}${isoDate}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is BrainDumpNote =>
        Boolean(n) &&
        typeof n === 'object' &&
        typeof (n as BrainDumpNote).id === 'string' &&
        typeof (n as BrainDumpNote).text === 'string',
    );
  } catch {
    return [];
  }
}

export function saveBrainDumpNotes(isoDate: string, notes: BrainDumpNote[]): void {
  try {
    window.localStorage.setItem(`${DUMP_PREFIX}${isoDate}`, JSON.stringify(notes));
  } catch {
    return;
  }
}

export function loadStudioTheme(): StudioTheme {
  try {
    const val = window.localStorage.getItem(THEME_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveStudioTheme(theme: StudioTheme): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    return;
  }
}

const DEFAULT_AUDIO_PREFS: StudioAudioPrefs = {
  preset: 'lofi_chill',
  ambientVolume: 65,
  bellVolume: 80,
  autoPauseOnBreak: true,
};

function normalizeAmbientPreset(raw: unknown): AmbientSoundId {
  if (raw === 'lofi_chill' || raw === 'soft_piano' || raw === 'acoustic_guitar' || raw === 'cafe_jazz' || raw === 'silent') {
    return raw;
  }
  if (raw === 'lofi_rain') return 'lofi_chill';
  if (raw === 'forest') return 'acoustic_guitar';
  if (raw === 'cafe') return 'cafe_jazz';
  return DEFAULT_AUDIO_PREFS.preset;
}

export function loadStudioAudioPrefs(): StudioAudioPrefs {
  try {
    const raw = window.localStorage.getItem(SOUND_KEY);
    if (!raw) return DEFAULT_AUDIO_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioAudioPrefs> & { preset?: unknown };
    return {
      preset: normalizeAmbientPreset(parsed.preset),
      ambientVolume: clampInt(parsed.ambientVolume, 0, 100, DEFAULT_AUDIO_PREFS.ambientVolume),
      bellVolume: clampInt(parsed.bellVolume, 0, 100, DEFAULT_AUDIO_PREFS.bellVolume),
      autoPauseOnBreak:
        typeof parsed.autoPauseOnBreak === 'boolean'
          ? parsed.autoPauseOnBreak
          : DEFAULT_AUDIO_PREFS.autoPauseOnBreak,
    };
  } catch {
    return DEFAULT_AUDIO_PREFS;
  }
}

export function saveStudioAudioPrefs(prefs: StudioAudioPrefs): void {
  try {
    window.localStorage.setItem(SOUND_KEY, JSON.stringify(prefs));
  } catch {
    return;
  }
}

export function loadAudioPillPosition(): AudioPillPosition | null {
  try {
    const raw = window.localStorage.getItem(AUDIO_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AudioPillPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAudioPillPosition(pos: AudioPillPosition | null): void {
  try {
    if (!pos) {
      window.localStorage.removeItem(AUDIO_POS_KEY);
    } else {
      window.localStorage.setItem(AUDIO_POS_KEY, JSON.stringify(pos));
    }
  } catch {
    return;
  }
}

export function loadPomodoroConfig(): PomodoroConfig {
  try {
    const raw = window.localStorage.getItem(POMODORO_CONFIG_KEY);
    if (!raw) return DEFAULT_POMODORO_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PomodoroConfig>;
    return {
      enabled:
        typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_POMODORO_CONFIG.enabled,
      focusMinutes: clampInt(parsed.focusMinutes, 5, 60, DEFAULT_POMODORO_CONFIG.focusMinutes),
      shortBreakMinutes: clampInt(
        parsed.shortBreakMinutes,
        1,
        15,
        DEFAULT_POMODORO_CONFIG.shortBreakMinutes,
      ),
      longBreakMinutes: clampInt(
        parsed.longBreakMinutes,
        5,
        30,
        DEFAULT_POMODORO_CONFIG.longBreakMinutes,
      ),
      sessionsBeforeLongBreak: clampInt(
        parsed.sessionsBeforeLongBreak,
        2,
        6,
        DEFAULT_POMODORO_CONFIG.sessionsBeforeLongBreak,
      ),
      autoStartBreak:
        typeof parsed.autoStartBreak === 'boolean'
          ? parsed.autoStartBreak
          : DEFAULT_POMODORO_CONFIG.autoStartBreak,
      autoStartNextFocus:
        typeof parsed.autoStartNextFocus === 'boolean'
          ? parsed.autoStartNextFocus
          : DEFAULT_POMODORO_CONFIG.autoStartNextFocus,
    };
  } catch {
    return DEFAULT_POMODORO_CONFIG;
  }
}

export function savePomodoroConfig(config: PomodoroConfig): void {
  try {
    window.localStorage.setItem(POMODORO_CONFIG_KEY, JSON.stringify(config));
  } catch {
    return;
  }
}

export function loadTimerSession(isoDate: string): TimerSessionState | null {
  try {
    const raw = window.localStorage.getItem(`${TIMER_SESSION_PREFIX}${isoDate}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TimerSessionState>;
    const phase: TimerPhase =
      parsed.phase === 'short_break' || parsed.phase === 'long_break' ? parsed.phase : 'focus';
    if (
      typeof parsed.totalSeconds !== 'number' ||
      !Number.isFinite(parsed.totalSeconds) ||
      parsed.totalSeconds <= 0
    ) {
      return null;
    }
    const totalSeconds = Math.max(60, Math.min(3600, Math.round(parsed.totalSeconds)));
    const remainingSeconds =
      typeof parsed.remainingSeconds === 'number' && Number.isFinite(parsed.remainingSeconds)
        ? Math.max(0, Math.min(totalSeconds, Math.round(parsed.remainingSeconds)))
        : totalSeconds;

    const schedule: PomodoroSegment[] = Array.isArray(parsed.schedule)
      ? parsed.schedule.filter(
          (seg): seg is PomodoroSegment =>
            Boolean(seg) &&
            typeof seg === 'object' &&
            ((seg as PomodoroSegment).phase === 'focus' ||
              (seg as PomodoroSegment).phase === 'short_break' ||
              (seg as PomodoroSegment).phase === 'long_break') &&
            typeof (seg as PomodoroSegment).minutes === 'number' &&
            (seg as PomodoroSegment).minutes > 0,
        )
      : [];

    return {
      phase,
      targetDurationMinutes: clampInt(parsed.targetDurationMinutes, 5, 60, 45),
      pomodoroEnabled: Boolean(parsed.pomodoroEnabled),
      schedule,
      segmentIndex: clampInt(parsed.segmentIndex, 0, Math.max(0, schedule.length - 1), 0),
      totalSeconds,
      remainingSeconds,
      running: Boolean(parsed.running),
      targetEndAt:
        typeof parsed.targetEndAt === 'number' && Number.isFinite(parsed.targetEndAt)
          ? parsed.targetEndAt
          : null,
      focusMinutesSinceStretch: clampInt(parsed.focusMinutesSinceStretch, 0, 1440, 0),
      activeTaskId: typeof parsed.activeTaskId === 'string' ? parsed.activeTaskId : null,
      pendingOverlay: Boolean(parsed.pendingOverlay),
    };
  } catch {
    return null;
  }
}

export function saveTimerSession(isoDate: string, state: TimerSessionState): void {
  try {
    window.localStorage.setItem(`${TIMER_SESSION_PREFIX}${isoDate}`, JSON.stringify(state));
    dispatchFocusSessionChanged();
  } catch {
    return;
  }
}

export function markFocusFlowStarted(isoDate: string): void {
  try {
    window.localStorage.setItem(`${FOCUS_FLOW_PREFIX}${isoDate}`, '1');
    dispatchFocusSessionChanged();
  } catch {
    return;
  }
}

export function clearFocusFlowStarted(isoDate: string): void {
  try {
    window.localStorage.removeItem(`${FOCUS_FLOW_PREFIX}${isoDate}`);
    dispatchFocusSessionChanged();
  } catch {
    return;
  }
}

export function saveTodayIncompleteCount(isoDate: string, incompleteCount: number): void {
  try {
    const safeCount = Math.max(0, Math.floor(incompleteCount));
    window.localStorage.setItem(`${INCOMPLETE_COUNT_PREFIX}${isoDate}`, String(safeCount));
    if (safeCount <= 0) {
      window.localStorage.removeItem(`${FOCUS_FLOW_PREFIX}${isoDate}`);
    }
    dispatchFocusSessionChanged();
  } catch {
    return;
  }
}

export function loadTodayIncompleteCount(isoDate: string): number | null {
  try {
    const raw = window.localStorage.getItem(`${INCOMPLETE_COUNT_PREFIX}${isoDate}`);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
  } catch {
    return null;
  }
}

export function getActiveFocusSessionSummary(isoDate: string): ActiveFocusSessionSummary {
  const incomplete = loadTodayIncompleteCount(isoDate);
  if (incomplete === 0) {
    return { active: false, running: false, phase: 'focus', remainingSeconds: 0 };
  }

  let flowMarked = false;
  try {
    flowMarked = window.localStorage.getItem(`${FOCUS_FLOW_PREFIX}${isoDate}`) === '1';
  } catch {
    flowMarked = false;
  }

  const saved = loadTimerSession(isoDate);
  const liveRemainingSeconds =
    saved?.running && saved.targetEndAt
      ? Math.max(0, Math.ceil((saved.targetEndAt - Date.now()) / 1000))
      : (saved?.remainingSeconds ?? 0);

  const hasLiveTimerState = Boolean(
    saved &&
      (saved.running ||
        saved.pendingOverlay ||
        saved.schedule.length > 0 ||
        saved.phase !== 'focus' ||
        saved.remainingSeconds < saved.totalSeconds ||
        Boolean(saved.activeTaskId)),
  );

  const active = flowMarked || hasLiveTimerState;
  return {
    active,
    running: Boolean(saved?.running && liveRemainingSeconds > 0),
    phase: saved?.phase ?? 'focus',
    remainingSeconds: liveRemainingSeconds,
  };
}

export function loadFocusSessions(): FocusSessionLog[] {
  try {
    const raw = window.localStorage.getItem(FOCUS_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FocusSessionLog =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as FocusSessionLog).id === 'string' &&
        typeof (item as FocusSessionLog).date === 'string' &&
        typeof (item as FocusSessionLog).phase === 'string' &&
        typeof (item as FocusSessionLog).durationMinutes === 'number',
    );
  } catch {
    return [];
  }
}

export function recordFocusSession(
  isoDate: string,
  entry: {
    phase: TimerPhase;
    durationMinutes: number;
    taskId?: string | null;
    taskTitle?: string | null;
  },
): FocusSessionLog[] {
  const existing = loadFocusSessions();
  const next: FocusSessionLog[] = [
    {
      id: `focus-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: isoDate,
      phase: entry.phase,
      durationMinutes: Math.max(1, Math.round(entry.durationMinutes)),
      taskId: entry.taskId ?? null,
      taskTitle: entry.taskTitle ?? null,
      completedAt: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 200);

  try {
    window.localStorage.setItem(FOCUS_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}
