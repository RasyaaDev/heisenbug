import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicUser } from '../../types/api';

export type PsychologistTabId = 'overview' | 'sessions' | 'availability' | 'profile';

interface PsychologistLeftRailProps {
  user: PublicUser;
  displayName: string;
  avatarUrl: string;
  activeTab: PsychologistTabId;
  pendingCount: number;
  accountModalOpen: boolean;
  onSelectTab: (tab: PsychologistTabId) => void;
  onOpenAccountModal: () => void;
}

const uwindMark = '/brand/uwind-mark.png';
const PSY_SIDEBAR_KEY = 'uwind_psy_sidebar_expanded_v1';

const PSY_NAV_ITEMS: Array<{ id: PsychologistTabId; label: string }> = [
  { id: 'overview', label: 'Ringkasan Praktik' },
  { id: 'sessions', label: 'Permintaan & Sesi' },
  { id: 'availability', label: 'Jadwal Praktik' },
  { id: 'profile', label: 'Profil Praktik' },
];

function readInitialExpanded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PSY_SIDEBAR_KEY) === '1';
  } catch {
    return false;
  }
}

function SidebarToggleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9.5 4.5V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PsychologistNavIcon({ id, active }: { id: PsychologistTabId; active: boolean }) {
  const stroke = active ? '#1E1608' : '#566562';
  switch (id) {
    case 'overview':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" stroke={stroke} strokeWidth="1.8" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" stroke={stroke} strokeWidth="1.8" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" stroke={stroke} strokeWidth="1.8" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'sessions':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M8 3.2V6.5M16 3.2V6.5M3.5 9.8H20.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9 14.5L11 16.5L15.5 12" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'availability':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M12 7.5V12L15 14" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'profile':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
  user,
  displayName,
  avatarUrl,
  activeTab,
  pendingCount,
  accountModalOpen,
  onSelectTab,
  onOpenAccountModal,
}: PsychologistLeftRailProps) {
  const [expanded, setExpanded] = useState<boolean>(readInitialExpanded);

  const toggleSidebar = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PSY_SIDEBAR_KEY, next ? '1' : '0');
      } catch {
        return next;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        toggleSidebar();
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [toggleSidebar]);

  return (
    <aside
      data-sidebar-expanded={expanded ? 'true' : 'false'}
      className={`sticky top-0 z-40 hidden h-dvh shrink-0 flex-col justify-between py-5 transition-[width,padding] duration-200 ease-out lg:flex ${
        expanded ? 'w-[248px] pl-4 pr-2' : 'w-[88px] items-center pl-4 pr-2'
      }`}
    >
      <div className={`flex flex-col gap-4 ${expanded ? 'w-full' : 'items-center'}`}>
        {expanded ? (
          <Link
            to="/"
            title="Beranda Publik Uwind"
            className="inline-flex w-full items-center gap-2.5 rounded-[14px] px-1 py-0.5 transition-opacity hover:opacity-90"
          >
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#3F615C]">
              <img src={uwindMark} alt="Uwind" className="h-[23px] w-[23px] object-contain" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold leading-[18px] tracking-[-0.02em] text-[#111817]">
                Uwind Care
              </p>
              <p className="truncate text-[11px] font-semibold text-[#356059]">Portal Psikolog</p>
            </div>
          </Link>
        ) : (
          <Link
            to="/"
            title="Beranda Publik Uwind"
            aria-label="Beranda Publik Uwind"
            className="inline-flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#3F615C] transition-transform hover:scale-[1.03]"
          >
            <img src={uwindMark} alt="Uwind Care" className="h-[25px] w-[25px] object-contain" />
          </Link>
        )}

        <nav
          aria-label="Navigasi portal psikolog"
          className={`flex flex-col gap-1 rounded-[16px] border border-[#E3ECE9] bg-white p-1.5 ${
            expanded ? 'w-full' : 'w-[58px] items-center'
          }`}
        >
          {PSY_NAV_ITEMS.map((item) => {
            const active = !accountModalOpen && activeTab === item.id;
            const showBadge = item.id === 'sessions' && pendingCount > 0;
            return (
              <div key={item.id} className={`group/nav relative ${expanded ? 'w-full' : ''}`}>
                <button
                  type="button"
                  title={expanded ? undefined : item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative inline-flex h-11 items-center rounded-[14px] transition-colors ${
                    expanded ? 'w-full justify-between px-3' : 'w-11 justify-center'
                  } ${
                    active
                      ? 'bg-[#E5B35C] font-semibold text-[#1E1608]'
                      : 'font-medium text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]'
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-3">
                    <span className="shrink-0">
                      <PsychologistNavIcon id={item.id} active={active} />
                    </span>
                    {expanded && <span className="truncate text-[13.5px]">{item.label}</span>}
                  </span>

                  {showBadge && expanded && (
                    <span
                      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[8px] px-1.5 font-uwind-mono text-[11px] font-bold ${
                        active ? 'bg-[#1E1608]/15 text-[#1E1608]' : 'bg-[#FBF0D9] text-[#7A5216]'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}

                  {showBadge && !expanded && (
                    <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-[6px] bg-[#C47C22] px-1 font-uwind-mono text-[10px] font-bold text-white">
                      {pendingCount}
                    </span>
                  )}
                </button>

                {!expanded && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-[10px] bg-[#162220] px-2.5 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_rgba(15,23,22,0.16)] transition-opacity duration-150 group-hover/nav:opacity-100"
                  >
                    {item.label}
                  </div>
                )}
              </div>
            );
          })}

          <div className="my-1 h-px w-full bg-[#EAF0EE]" />

          <div className={`group/toggle relative ${expanded ? 'w-full' : ''}`}>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={expanded ? 'Tutup sidebar' : 'Toggle sidebar'}
              aria-expanded={expanded}
              title={expanded ? 'Tutup sidebar (Ctrl+Shift+S)' : undefined}
              className={`inline-flex h-11 items-center rounded-[14px] font-medium text-[#566562] transition-colors hover:bg-[#EFF5F1] hover:text-[#234A42] ${
                expanded ? 'w-full justify-start gap-3 px-3' : 'w-11 justify-center'
              }`}
            >
              <span className="shrink-0">
                <SidebarToggleIcon />
              </span>
              {expanded && <span className="truncate text-[13.5px]">Tutup sidebar</span>}
            </button>

            {!expanded && (
              <div
                role="tooltip"
                className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-[12px] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_24px_rgba(15,23,22,0.18)] transition-opacity duration-150 group-hover/toggle:opacity-100 group-focus-within/toggle:opacity-100"
              >
                <span>Toggle sidebar</span>
                <span className="rounded-[6px] bg-white/15 px-1.5 py-0.5 font-uwind-mono text-[10.5px] font-medium text-[#DCE8E4]">
                  Ctrl+Shift+S
                </span>
              </div>
            )}
          </div>
        </nav>
      </div>

      <div className={`group/profile relative ${expanded ? 'w-full' : 'flex justify-center'}`}>
        <button
          type="button"
          title={expanded ? undefined : `${displayName || user.nama} · Akun Psikolog`}
          aria-label="Akun dan Pengaturan Psikolog"
          aria-pressed={accountModalOpen}
          onClick={onOpenAccountModal}
          className={`flex items-center rounded-[16px] border bg-white transition-all ${
            expanded
              ? 'w-full justify-start gap-2.5 px-2.5 py-2 text-left'
              : 'h-[50px] w-[50px] justify-center p-1 hover:scale-[1.03]'
          } ${
            accountModalOpen
              ? 'border-[#E5B35C] ring-2 ring-[#E5B35C]/45'
              : 'border-[#DCE8E6] hover:border-[#356059]'
          }`}
        >
          <span
            className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#E5F2EC] ${
              expanded ? 'h-9 w-9' : 'h-full w-full'
            }`}
          >
            <img src={avatarUrl} alt={displayName || user.nama} className="h-full w-full object-contain" />
          </span>
          {expanded && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-[#111817]">
                {displayName || user.nama}
              </p>
              <p className="truncate text-[11.5px] text-[#356059]">Mitra Psikolog · Akun</p>
            </div>
          )}
        </button>

        {!expanded && (
          <div
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-[10px] bg-[#162220] px-2.5 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_rgba(15,23,22,0.16)] transition-opacity duration-150 group-hover/profile:opacity-100"
          >
            {displayName || user.nama} · Akun
          </div>
        )}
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
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#E3ECE9] bg-white px-2 py-2 lg:hidden"
    >
      {PSY_NAV_ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-label={item.label}
            className={`relative inline-flex h-10 w-10 items-center justify-center rounded-[14px] ${
              active ? 'bg-[#E5B35C]' : 'text-[#566562]'
            }`}
          >
            <PsychologistNavIcon id={item.id} active={active} />
            {item.id === 'sessions' && pendingCount > 0 && (
              <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-[6px] bg-[#C47C22] px-1 font-uwind-mono text-[9.5px] font-bold text-white">
                {pendingCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
