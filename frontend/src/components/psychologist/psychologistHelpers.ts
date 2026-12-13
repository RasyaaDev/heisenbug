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
  bg: string;
  ink: string;
} {
  switch (status) {
    case 'pending':
      return { label: 'Menunggu Konfirmasi', bg: '#FBF0D9', ink: '#7A5216' };
    case 'confirmed':
      return { label: 'Terkonfirmasi', bg: '#E4F2EC', ink: '#234A42' };
    case 'completed':
      return { label: 'Selesai', bg: '#EEF4F2', ink: '#4B5B58' };
    case 'declined':
      return { label: 'Ditolak', bg: '#FBECE8', ink: '#8E3522' };
    case 'cancelled':
      return { label: 'Dibatalkan Klien', bg: '#F3F4F4', ink: '#5E6E6B' };
  }
}

export function getLoadBarColor(level: number): string {
  if (level >= 5) return '#BD4B37';
  if (level >= 4) return '#D28A38';
  if (level >= 3) return '#E5B35C';
  return '#356059';
}

export function addFiftyMinutes(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Math.min(23 * 60 + 50, (Number(hStr) || 0) * 60 + (Number(mStr) || 0) + 50);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
