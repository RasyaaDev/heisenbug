import type { CareBookingStatus, CareCategoryId } from '../../types/api';

export const PRACTICE_DAY_OPTIONS: Array<{ id: number; short: string; full: string }> = [
  { id: 1, short: 'Sen', full: 'Senin' },
  { id: 2, short: 'Sel', full: 'Selasa' },
  { id: 3, short: 'Rab', full: 'Rabu' },
  { id: 4, short: 'Kam', full: 'Kamis' },
  { id: 5, short: 'Jum', full: 'Jumat' },
  { id: 6, short: 'Sab', full: 'Sabtu' },
  { id: 7, short: 'Min', full: 'Minggu' },
];

export const PRACTICE_SLOT_PRESETS = [
  '09:00',
  '10:00',
  '11:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '19:00',
  '20:30',
] as const;

export const SLOT_PERIOD_GROUPS: Array<{
  id: 'pagi' | 'siang' | 'sore_malam';
  label: string;
  hint: string;
  slots: string[];
}> = [
  {
    id: 'pagi',
    label: 'Sesi Pagi',
    hint: '09:00 - 11:50',
    slots: ['09:00', '10:00', '11:00'],
  },
  {
    id: 'siang',
    label: 'Sesi Siang',
    hint: '13:00 - 15:50',
    slots: ['13:00', '14:00', '15:00'],
  },
  {
    id: 'sore_malam',
    label: 'Sesi Sore & Malam',
    hint: '16:00 - 21:20',
    slots: ['16:00', '19:00', '20:30'],
  },
];

export const CARE_CATEGORY_META: Record<
  CareCategoryId,
  { label: string; tag: string; bg: string; ink: string; avatarBg: string }
> = {
  stres_kerja: {
    label: 'Stres Kerja',
    tag: 'Khusus Stres Kerja',
    bg: '#E4F2EC',
    ink: '#234A42',
    avatarBg: '#E9F4EF',
  },
  burnout: {
    label: 'Burnout',
    tag: 'Khusus Burnout',
    bg: '#FBF0D9',
    ink: '#7A5216',
    avatarBg: '#FAF1DF',
  },
  akademik: {
    label: 'Akademik',
    tag: 'Khusus Akademik',
    bg: '#E4F2F7',
    ink: '#1B4F61',
    avatarBg: '#E8F3F7',
  },
  cemas_tidur: {
    label: 'Cemas & Tidur',
    tag: 'Khusus Cemas & Tidur',
    bg: '#FBECE8',
    ink: '#8A3522',
    avatarBg: '#F9ECE9',
  },
};

export function getBookingStatusStyle(status: CareBookingStatus): {
  label: string;
  shortLabel: string;
  bg: string;
  border: string;
  ink: string;
  dot: string;
  tileBg: string;
} {
  switch (status) {
    case 'pending':
      return {
        label: 'Menunggu konfirmasi',
        shortLabel: 'Menunggu',
        bg: '#FBF2DE',
        border: '#E9D3A3',
        ink: '#7A5216',
        dot: '#C28A2E',
        tileBg: '#FBF2DE',
      };
    case 'confirmed':
      return {
        label: 'Terkonfirmasi',
        shortLabel: 'Terkonfirmasi',
        bg: '#E4F2EC',
        border: '#C6DFD5',
        ink: '#234A42',
        dot: '#2F5952',
        tileBg: '#E8F3EE',
      };
    case 'completed':
      return {
        label: 'Selesai',
        shortLabel: 'Selesai',
        bg: '#EEF4F2',
        border: '#DCE7E4',
        ink: '#4B5B58',
        dot: '#6A7B77',
        tileBg: '#F2F6F5',
      };
    case 'declined':
      return {
        label: 'Ditolak',
        shortLabel: 'Ditolak',
        bg: '#FBECE8',
        border: '#F0D4CE',
        ink: '#8E3522',
        dot: '#B8422E',
        tileBg: '#FBECE8',
      };
    case 'cancelled':
      return {
        label: 'Dibatalkan klien',
        shortLabel: 'Dibatalkan',
        bg: '#F3F6F5',
        border: '#E3ECE9',
        ink: '#566562',
        dot: '#8A9B97',
        tileBg: '#F3F6F5',
      };
  }
}

export function getLoadBarColor(level: number): string {
  if (level >= 5) return '#B54534';
  if (level >= 4) return '#C87429';
  if (level >= 3) return '#D9A13B';
  return '#5C9688';
}

export function getLoadLevelLabel(level: number): string {
  if (level >= 5) return 'Sangat Berat';
  if (level >= 4) return 'Berat';
  if (level >= 3) return 'Sedang';
  if (level >= 2) return 'Ringan';
  return 'Santai';
}

export function addFiftyMinutes(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Math.min(23 * 60 + 50, (Number(hStr) || 0) * 60 + (Number(mStr) || 0) + 50);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const HONORIFIC_PREFIXES = new Set(['dr', 'dr.', 'drs', 'drs.', 'prof', 'prof.', 'psikolog']);

export function getPractitionerInitials(name: string): string {
  const baseName = name.split(',')[0]?.trim() ?? '';
  const tokens = baseName
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, ''))
    .filter((part) => part.length > 0 && !HONORIFIC_PREFIXES.has(part.toLowerCase()));

  const source = tokens.length > 0 ? tokens : baseName.split(/\s+/).filter(Boolean);
  if (source.length === 0) return 'PS';
  const first = source[0] ?? 'P';
  const second = source[1];
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

const CLIENT_AVATARS = [
  '/profile/avatars/avatar-01.png',
  '/profile/avatars/avatar-02.png',
  '/profile/avatars/avatar-03.png',
  '/profile/avatars/avatar-04.png',
  '/profile/avatars/avatar-05.png',
  '/profile/avatars/avatar-06.png',
  '/profile/avatars/avatar-07.png',
] as const;

export function getClientAvatarUrl(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return CLIENT_AVATARS[hash % CLIENT_AVATARS.length] ?? '/profile/avatars/avatar-01.png';
}
