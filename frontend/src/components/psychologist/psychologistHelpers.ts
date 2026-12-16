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
  ink: string;
  dot: string;
} {
  switch (status) {
    case 'pending':
      return {
        label: 'Menunggu konfirmasi',
        shortLabel: 'Menunggu',
        bg: '#FEF5E4',
        ink: '#7A4E10',
        dot: '#C47C22',
      };
    case 'confirmed':
      return {
        label: 'Terkonfirmasi',
        shortLabel: 'Terkonfirmasi',
        bg: '#E8F5EF',
        ink: '#1D5A44',
        dot: '#247A5B',
      };
    case 'completed':
      return {
        label: 'Selesai',
        shortLabel: 'Selesai',
        bg: '#EEF2F6',
        ink: '#3A4B5C',
        dot: '#64748B',
      };
    case 'declined':
      return {
        label: 'Ditolak',
        shortLabel: 'Ditolak',
        bg: '#FCECE9',
        ink: '#8E2E20',
        dot: '#B83D2B',
      };
    case 'cancelled':
      return {
        label: 'Dibatalkan klien',
        shortLabel: 'Dibatalkan',
        bg: '#F1F5F8',
        ink: '#566778',
        dot: '#94A3B8',
      };
  }
}

export function getLoadBarColor(level: number): string {
  if (level >= 5) return '#B83D2B';
  if (level >= 4) return '#C77A28';
  if (level >= 3) return '#D59C3C';
  return '#2A4B6C';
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
