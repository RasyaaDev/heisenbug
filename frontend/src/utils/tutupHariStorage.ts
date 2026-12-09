export type TutupHariMoodId = 'senang' | 'lega' | 'biasa' | 'capek' | 'jenuh';

export interface TutupHariRecord {
  date: string;
  mood: TutupHariMoodId;
  reflection: string;
  completedAt: string;
  completedTimeLabel: string;
  movedTaskTitles: string[];
}

export interface TutupHariMoodOption {
  id: TutupHariMoodId;
  label: string;
  desc: string;
  mascot: string;
  stageBg: string;
}

export const TUTUP_HARI_MOOD_OPTIONS: readonly TutupHariMoodOption[] = [
  {
    id: 'senang',
    label: 'Senang',
    desc: 'Cerah & penuh energi',
    mascot: '/insight/mascots/mood-senang.png',
    stageBg: '#FAF1DF',
  },
  {
    id: 'lega',
    label: 'Lega',
    desc: 'Kepala terasa lebih ringan',
    mascot: '/insight/mascots/mood-lega.png',
    stageBg: '#E6F3ED',
  },
  {
    id: 'biasa',
    label: 'Biasa Aja',
    desc: 'Ritme tenang & stabil',
    mascot: '/insight/mascots/mood-biasa.png',
    stageBg: '#E4F2F7',
  },
  {
    id: 'capek',
    label: 'Capek',
    desc: 'Energi lagi agak tipis',
    mascot: '/insight/mascots/mood-capek.png',
    stageBg: '#FBECE8',
  },
  {
    id: 'jenuh',
    label: 'Jenuh',
    desc: 'Butuh ganti suasana',
    mascot: '/insight/mascots/mood-jenuh.png',
    stageBg: '#EEF2F1',
  },
];

const TUTUP_HARI_KEY = 'uwind_tutup_hari_logs_v1';

export function loadAllTutupHariRecords(): Record<string, TutupHariRecord> {
  try {
    const raw = window.localStorage.getItem(TUTUP_HARI_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, TutupHariRecord>;
  } catch {
    return {};
  }
}

export function loadTutupHariByDate(isoDate: string): TutupHariRecord | null {
  const all = loadAllTutupHariRecords();
  return all[isoDate] ?? null;
}

export function saveTutupHariRecord(record: TutupHariRecord): TutupHariRecord {
  const all = loadAllTutupHariRecords();
  const next = { ...all, [record.date]: record };
  try {
    window.localStorage.setItem(TUTUP_HARI_KEY, JSON.stringify(next));
  } catch {
    return record;
  }
  return record;
}

export function getTutupHariMoodLabel(mood: TutupHariMoodId): string {
  return TUTUP_HARI_MOOD_OPTIONS.find((item) => item.id === mood)?.label ?? 'Lega';
}
