export type AppNavId = 'home' | 'fokus' | 'rehat' | 'kalender' | 'insight' | 'care';

export interface PrimaryNavItem {
  id: AppNavId;
  label: string;
}

export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  { id: 'home', label: 'Beranda & Curhat' },
  { id: 'fokus', label: 'Plan & Ruang Fokus' },
  { id: 'rehat', label: 'Ruang Rehat' },
  { id: 'kalender', label: 'Kalender' },
  { id: 'insight', label: 'Insight' },
  { id: 'care', label: 'Care & Psikolog' },
];
