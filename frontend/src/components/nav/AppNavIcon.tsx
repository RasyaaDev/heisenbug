import type { AppNavId } from './navItems';

export function AppNavIcon({ id, active }: { id: AppNavId; active: boolean }) {
  const stroke = active ? '#1E1608' : '#566562';
  switch (id) {
    case 'home':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M3.5 10.5L12 3.5L20.5 10.5V19.5C20.5 20.05 20.05 20.5 19.5 20.5H15V14.5H9V20.5H4.5C3.95 20.5 3.5 20.05 3.5 19.5V10.5Z"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'fokus':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth="1.8" />
          <path
            d="M12 7.5V12L15 14"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rehat':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M19.5 4.5C12.5 4.5 6.5 8.5 5.5 16.5C5.3 18 5.2 19.2 5.2 19.2C5.2 19.2 6.4 19.1 7.9 18.9C15.9 17.9 19.5 11.9 19.5 4.5Z"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M5.5 18.8L13.5 10.8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'kalender':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" stroke={stroke} strokeWidth="1.8" />
          <path
            d="M8 3.2V6.5M16 3.2V6.5M3.5 9.8H20.5"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'insight':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5 19.5V12.5M10 19.5V6.5M15 19.5V10.5M20 19.5V14.5M3.5 19.5H21"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'care':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 20.2C12 20.2 4 15.1 4 9.2C4 6.6 6 4.7 8.4 4.7C10 4.7 11.3 5.5 12 6.8C12.7 5.5 14 4.7 15.6 4.7C18 4.7 20 6.6 20 9.2C20 15.1 12 20.2 12 20.2Z"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'tutup-hari':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5A7.5 7.5 0 1 0 19.5 14.5Z"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
