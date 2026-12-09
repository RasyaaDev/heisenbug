import type { AmbientSoundId } from './ambientAudio';

export type BrainDumpTag = 'Ide' | 'Kerja' | 'Pribadi';
export type StudioTheme = 'dark' | 'light';

export interface BrainDumpNote {
  id: string;
  text: string;
  tag: BrainDumpTag;
  timeLabel: string;
  promoted?: boolean;
}

const DUMP_PREFIX = 'uwind_brain_dump_v1_';
const THEME_KEY = 'uwind_studio_theme_v1';
const SOUND_KEY = 'uwind_studio_sound_v1';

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

export interface StudioAudioPrefs {
  preset: AmbientSoundId;
  ambientVolume: number;
  bellVolume: number;
  autoPauseOnBreak: boolean;
}

const DEFAULT_AUDIO_PREFS: StudioAudioPrefs = {
  preset: 'lofi_rain',
  ambientVolume: 65,
  bellVolume: 80,
  autoPauseOnBreak: true,
};

export function loadStudioAudioPrefs(): StudioAudioPrefs {
  try {
    const raw = window.localStorage.getItem(SOUND_KEY);
    if (!raw) return DEFAULT_AUDIO_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioAudioPrefs>;
    return {
      preset:
        parsed.preset === 'lofi_rain' ||
        parsed.preset === 'forest' ||
        parsed.preset === 'cafe' ||
        parsed.preset === 'silent'
          ? parsed.preset
          : DEFAULT_AUDIO_PREFS.preset,
      ambientVolume:
        typeof parsed.ambientVolume === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.ambientVolume)))
          : DEFAULT_AUDIO_PREFS.ambientVolume,
      bellVolume:
        typeof parsed.bellVolume === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.bellVolume)))
          : DEFAULT_AUDIO_PREFS.bellVolume,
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
