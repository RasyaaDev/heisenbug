import { Link } from 'react-router-dom';

export type PsychologistTabId = 'overview' | 'sessions' | 'availability' | 'profile';

interface PsychologistLeftRailProps {
  activeTab: PsychologistTabId;
  pendingCount: number;
  accountModalOpen: boolean;
  onSelectTab: (tab: PsychologistTabId) => void;
  onOpenAccountModal: () => void;
}

const uwindMark = '/brand/uwind-mark.png';

export const PSY_NAV_ITEMS: Array<{
  id: PsychologistTabId;
  label: string;
  mobileLabel: string;
  pageTitle: string;
}> = [
  {
    id: 'overview',
    label: 'Ringkasan',
    mobileLabel: 'Ringkasan',
    pageTitle: 'Ringkasan Praktik',
  },
  {
    id: 'sessions',
    label: 'Permintaan & Sesi',
    mobileLabel: 'Sesi',
    pageTitle: 'Permintaan & Sesi',
  },
  {
    id: 'availability',
    label: 'Jadwal Praktik',
    mobileLabel: 'Jadwal',
    pageTitle: 'Jadwal Praktik',
  },
  {
    id: 'profile',
    label: 'Profil Praktik',
    mobileLabel: 'Profil',
    pageTitle: 'Profil Praktik',
  },
];

function PsychologistNavIcon({ id, active }: { id: PsychologistTabId; active: boolean }) {
  const stroke = active ? '#2A4B6C' : 'currentColor';
  switch (id) {
    case 'overview':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 10.5L12 4L20 10.5V19C20 19.83 19.33 20.5 18.5 20.5H5.5C4.67 20.5 4 19.83 4 19V10.5Z"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M9.5 20.5V14.5H14.5V20.5" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'sessions':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke={stroke} strokeWidth="1.8" />
          <path d="M8 3.2V6.5M16 3.2V6.5M3.5 9.8H20.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9 14.5L11 16.5L15.5 12" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'availability':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M12 7.5V12L15 14" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'profile':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="8.5" r="3.5" stroke={stroke} strokeWidth="1.8" />
          <path
            d="M5 19.5C5.6 15.9 8.4 14 12 14C15.6 14 18.4 15.9 19 19.5"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function PsychologistLeftRail({
  activeTab,
  pendingCount,
  accountModalOpen,
  onSelectTab,
  onOpenAccountModal,
}: PsychologistLeftRailProps) {
  return (
    <aside
      aria-label="Navigasi utama portal psikolog"
      className="sticky top-4 z-40 hidden h-[calc(100dvh-32px)] w-[72px] shrink-0 flex-col items-center justify-between rounded-[24px] bg-[#2A4B6C] py-5 text-white shadow-[0_14px_34px_rgba(22,38,56,0.16)] lg:flex"
    >
      <div className="flex w-full flex-col items-center gap-6">
        <div className="group/logo relative flex items-center justify-center">
          <Link
            to="/"
            aria-label="Beranda Uwind Care"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/14 transition-colors hover:bg-white/22"
          >
            <img src={uwindMark} alt="Uwind Care" className="h-6 w-6 object-contain" />
          </Link>
          <div
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] border border-[#243B53] bg-[#162638] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_rgba(15,27,38,0.18)] transition-all duration-150 group-hover/logo:translate-x-0 group-hover/logo:opacity-100"
          >
            Uwind Care · Beranda
          </div>
        </div>

        <nav aria-label="Menu portal psikolog" className="flex w-full flex-col items-center gap-2.5 px-2.5">
          {PSY_NAV_ITEMS.map((item) => {
            const active = !accountModalOpen && activeTab === item.id;
            const showBadge = item.id === 'sessions' && pendingCount > 0;
            return (
              <div key={item.id} className="group/nav relative flex w-full justify-center">
                <button
                  type="button"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative inline-flex h-12 w-12 items-center justify-center rounded-[14px] transition-all duration-150 ${
                    active
                      ? 'bg-white text-[#2A4B6C] shadow-[0_6px_16px_rgba(15,27,38,0.16)]'
                      : 'text-white/75 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <PsychologistNavIcon id={item.id} active={active} />
                  {showBadge && (
                    <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#2A4B6C] bg-[#B83D2B] px-1 font-uwind-mono text-[10px] font-bold text-white">
                      {pendingCount}
                    </span>
                  )}
                </button>

                <div
                  role="tooltip"
                  className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] border border-[#243B53] bg-[#162638] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_rgba(15,27,38,0.18)] transition-all duration-150 group-hover/nav:translate-x-0 group-hover/nav:opacity-100"
                >
                  {item.label}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      <div className="group/account relative flex w-full justify-center px-2.5">
        <button
          type="button"
          aria-label="Akun dan Pengaturan Psikolog"
          aria-pressed={accountModalOpen}
          onClick={onOpenAccountModal}
          className={`inline-flex h-12 w-12 items-center justify-center rounded-[14px] transition-colors ${
            accountModalOpen
              ? 'bg-white text-[#2A4B6C]'
              : 'text-white/75 hover:bg-white/12 hover:text-white'
          }`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 15.2A3.2 3.2 0 1 0 12 8.8A3.2 3.2 0 0 0 12 15.2Z"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="M19.4 15A1.65 1.65 0 0 0 19.73 16.82L19.79 16.88A2 2 0 1 1 16.96 19.71L16.9 19.65A1.65 1.65 0 0 0 15.08 19.32A1.65 1.65 0 0 0 14.08 20.83V21A2 2 0 1 1 10.08 21V20.91A1.65 1.65 0 0 0 9 19.4A1.65 1.65 0 0 0 7.18 19.73L7.12 19.79A2 2 0 1 1 4.29 16.96L4.35 16.9A1.65 1.65 0 0 0 4.68 15.08A1.65 1.65 0 0 0 3.17 14.08H3A2 2 0 1 1 3 10.08H3.09A1.65 1.65 0 0 0 4.6 9A1.65 1.65 0 0 0 4.27 7.18L4.21 7.12A2 2 0 1 1 7.04 4.29L7.1 4.35A1.65 1.65 0 0 0 8.92 4.68H9A1.65 1.65 0 0 0 10 3.17V3A2 2 0 1 1 14 3V3.09A1.65 1.65 0 0 0 15 4.6A1.65 1.65 0 0 0 16.82 4.27L16.88 4.21A2 2 0 1 1 19.71 7.04L19.65 7.1A1.65 1.65 0 0 0 19.32 8.92V9A1.65 1.65 0 0 0 20.83 10H21A2 2 0 1 1 21 14H20.91A1.65 1.65 0 0 0 19.4 15Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div
          role="tooltip"
          className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] border border-[#243B53] bg-[#162638] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_rgba(15,27,38,0.18)] transition-all duration-150 group-hover/account:translate-x-0 group-hover/account:opacity-100"
        >
          Akun &amp; Keluar
        </div>
      </div>
    </aside>
  );
}

export function PsychologistMobileBottomNav({
  activeTab,
  pendingCount,
  onSelectTab,
}: {
  activeTab: PsychologistTabId;
  pendingCount: number;
  onSelectTab: (tab: PsychologistTabId) => void;
}) {
  return (
    <nav
      aria-label="Navigasi bawah psikolog"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#E2E8EE] bg-white px-2 py-1.5 lg:hidden"
    >
      {PSY_NAV_ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 text-[11px] transition-colors ${
              active
                ? 'bg-[#EAF1F7] font-semibold text-[#2A4B6C]'
                : 'font-medium text-[#566778] hover:bg-[#F1F5F8]'
            }`}
          >
            <PsychologistNavIcon id={item.id} active={active} />
            <span className="truncate">{item.mobileLabel}</span>
            {item.id === 'sessions' && pendingCount > 0 && (
              <span className="absolute right-3 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B83D2B] px-1 font-uwind-mono text-[9.5px] font-bold text-white">
                {pendingCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
