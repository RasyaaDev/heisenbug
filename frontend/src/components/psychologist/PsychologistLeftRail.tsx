import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export type PsychologistTabId = 'overview' | 'sessions' | 'availability' | 'profile';

interface PsychologistLeftRailProps {
  activeTab: PsychologistTabId;
  pendingCount: number;
  displayName: string;
  avatarUrl: string;
  accountModalOpen: boolean;
  onSelectTab: (tab: PsychologistTabId) => void;
  onOpenAccountModal: () => void;
}

const uwindMark = '/brand/uwind-mark.png';
const SIDEBAR_STORAGE_KEY = 'uwind_sidebar_expanded_v1';

function readInitialSidebarExpanded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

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

function SidebarToggleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9.5 4.5V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PsychologistNavIcon({ id, active }: { id: PsychologistTabId; active: boolean }) {
  const stroke = active ? '#1E1608' : 'currentColor';
  switch (id) {
    case 'overview':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke={stroke} strokeWidth="1.8" />
          <path d="M8 3.2V6.5M16 3.2V6.5M3.5 9.8H20.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M9 14.5L11 16.5L15.5 12"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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
  activeTab,
  pendingCount,
  displayName,
  avatarUrl,
  accountModalOpen,
  onSelectTab,
  onOpenAccountModal,
}: PsychologistLeftRailProps) {
  const [expanded, setExpanded] = useState<boolean>(readInitialSidebarExpanded);

  const toggleSidebar = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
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
      aria-label="Navigasi utama portal psikolog"
      data-sidebar-expanded={expanded ? 'true' : 'false'}
      style={{
        width: expanded ? 'var(--uwind-rail-w-expanded)' : 'var(--uwind-rail-w-collapsed)',
        paddingTop: 'var(--uwind-rail-py)',
        paddingBottom: 'var(--uwind-rail-py)',
        gap: 'var(--uwind-rail-gap)',
      }}
      className="sticky top-0 z-40 hidden h-dvh shrink-0 flex-col justify-between pl-[12px] pr-[8px] transition-[width] duration-200 ease-out lg:flex"
    >
      <div className="flex w-full flex-col gap-[var(--uwind-rail-gap)]">
        <div className="group/logo relative w-full">
          <Link
            to="/"
            aria-label={expanded ? 'Beranda Uwind Care' : 'Beranda Utama Uwind Care'}
            style={{ height: 'var(--uwind-rail-logo-size)' }}
            className="flex w-full items-center overflow-hidden rounded-[14px] transition-opacity hover:opacity-90"
          >
            <span
              style={{
                height: 'var(--uwind-rail-logo-size)',
                width: 'calc(var(--uwind-rail-w-collapsed) - 20px)',
              }}
              className="inline-flex shrink-0 items-center justify-center"
            >
              <span
                style={{
                  height: 'var(--uwind-rail-logo-size)',
                  width: 'var(--uwind-rail-logo-size)',
                }}
                className="inline-flex items-center justify-center rounded-[14px] bg-[#3F615C]"
              >
                <img
                  src={uwindMark}
                  alt="Uwind Care"
                  width={22}
                  height={22}
                  className="h-[52%] w-[52%] object-contain"
                />
              </span>
            </span>
            <span
              aria-hidden={!expanded}
              className={`ml-1.5 whitespace-nowrap text-[16px] font-bold tracking-[-0.02em] text-[#111817] transition-opacity duration-150 ${
                expanded ? 'opacity-100' : 'opacity-0'
              }`}
            >
              Uwind Care
            </span>
          </Link>

          {!expanded && (
            <div
              role="tooltip"
              className="pointer-events-none select-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/logo:translate-x-0 group-hover/logo:opacity-100 group-focus-within/logo:translate-x-0 group-focus-within/logo:opacity-100"
            >
              <span
                aria-hidden="true"
                className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
              />
              Uwind Care · Beranda
            </div>
          )}
        </div>

        <nav
          aria-label="Menu portal psikolog"
          style={{
            paddingLeft: 'var(--uwind-rail-nav-px)',
            paddingRight: 'var(--uwind-rail-nav-px)',
          }}
          className="flex w-full flex-col gap-1 rounded-[16px] border border-[#E3ECE9] bg-white py-[var(--uwind-rail-nav-px)] [@media(max-height:760px)]:gap-0.5 [@media(max-height:760px)]:py-1"
        >
          {PSY_NAV_ITEMS.map((item) => {
            const active = !accountModalOpen && activeTab === item.id;
            const showBadge = item.id === 'sessions' && pendingCount > 0;
            return (
              <div key={item.id} className="group/nav relative w-full">
                <button
                  type="button"
                  aria-label={showBadge ? `${item.label} (${pendingCount} menunggu)` : item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectTab(item.id)}
                  style={{ height: 'var(--uwind-rail-item-h)' }}
                  className={`relative flex w-full items-center overflow-hidden rounded-[12px] transition-colors ${
                    active
                      ? 'bg-[#E5B35C] font-semibold text-[#1E1608]'
                      : 'font-medium text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]'
                  }`}
                >
                  <span
                    style={{ width: 'var(--uwind-rail-item-h)' }}
                    className="inline-flex h-full shrink-0 items-center justify-center"
                  >
                    <PsychologistNavIcon id={item.id} active={active} />
                  </span>
                  <span
                    aria-hidden={!expanded}
                    className={`min-w-0 flex-1 truncate whitespace-nowrap text-left text-[13.5px] transition-opacity duration-150 ${
                      expanded ? 'pr-2 opacity-100' : 'pr-0 opacity-0'
                    }`}
                  >
                    {item.label}
                  </span>

                  {showBadge && expanded && (
                    <span
                      className={`mr-2 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 font-uwind-mono text-[11px] font-bold ${
                        active ? 'bg-[#1E1608]/15 text-[#1E1608]' : 'bg-[#FBF2DE] text-[#7A5216]'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}

                  {showBadge && !expanded && (
                    <span className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B54534] px-1 font-uwind-mono text-[9.5px] font-bold text-white ring-2 ring-white">
                      {pendingCount}
                    </span>
                  )}
                </button>

                {!expanded && (
                  <div
                    role="tooltip"
                    className="pointer-events-none select-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/nav:translate-x-0 group-hover/nav:opacity-100 group-focus-within/nav:translate-x-0 group-focus-within/nav:opacity-100"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
                    />
                    {item.label}
                    {showBadge ? ` · ${pendingCount} menunggu` : ''}
                  </div>
                )}
              </div>
            );
          })}

          <div className="my-1 h-px w-full bg-[#EAF0EE] [@media(max-height:760px)]:my-0.5" />

          <div className="group/toggle relative w-full">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={expanded ? 'Tutup sidebar' : 'Buka label sidebar'}
              aria-expanded={expanded}
              style={{ height: 'var(--uwind-rail-item-h)' }}
              className="flex w-full items-center overflow-hidden rounded-[12px] font-medium text-[#566562] transition-colors hover:bg-[#EFF5F1] hover:text-[#234A42]"
            >
              <span
                style={{ width: 'var(--uwind-rail-item-h)' }}
                className="inline-flex h-full shrink-0 items-center justify-center"
              >
                <SidebarToggleIcon />
              </span>
              <span
                aria-hidden={!expanded}
                className={`min-w-0 truncate whitespace-nowrap text-[13.5px] transition-opacity duration-150 ${
                  expanded ? 'pr-3 opacity-100' : 'pr-0 opacity-0'
                }`}
              >
                Tutup sidebar
              </span>
            </button>

            {!expanded && (
              <div
                role="tooltip"
                className="pointer-events-none select-none absolute left-[calc(100%+12px)] top-1/2 z-50 flex -translate-x-1 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/toggle:translate-x-0 group-hover/toggle:opacity-100 group-focus-within/toggle:translate-x-0 group-focus-within/toggle:opacity-100"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
                />
                <span>Toggle sidebar</span>
                <span className="rounded-[6px] bg-white/15 px-1.5 py-0.5 font-uwind-mono text-[10.5px] font-medium text-[#DCE8E4]">
                  Ctrl+Shift+S
                </span>
              </div>
            )}
          </div>
        </nav>
      </div>

      <div className="group/account relative w-full shrink-0">
        <button
          type="button"
          aria-label="Akun dan Keamanan Psikolog"
          aria-pressed={accountModalOpen}
          onClick={onOpenAccountModal}
          style={{ height: 'var(--uwind-rail-profile-h)' }}
          className={`flex w-full items-center overflow-hidden rounded-[14px] border bg-white p-[5px] text-left transition-colors ${
            accountModalOpen
              ? 'border-[#E5B35C] ring-2 ring-[#E5B35C]/45'
              : 'border-[#DCE8E6] hover:border-[#356059]'
          }`}
        >
          <span className="inline-flex aspect-square h-full shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-[#E5F2EC] p-0.5">
            <img
              src={avatarUrl}
              alt={displayName}
              width={40}
              height={40}
              className="h-full w-full object-contain"
            />
          </span>
          <div
            aria-hidden={!expanded}
            className={`ml-2.5 min-w-0 flex-1 pr-2 transition-opacity duration-150 ${
              expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <p className="truncate whitespace-nowrap text-[13px] font-semibold leading-[17px] text-[#111817]">
              {displayName}
            </p>
            <p className="truncate whitespace-nowrap text-[11px] leading-[15px] text-[#566562]">
              Akun &amp; Keluar
            </p>
          </div>
        </button>

        {!expanded && (
          <div
            role="tooltip"
            className="pointer-events-none select-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/account:translate-x-0 group-hover/account:opacity-100 group-focus-within/account:translate-x-0 group-focus-within/account:opacity-100"
          >
            <span
              aria-hidden="true"
              className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
            />
            {displayName} · Akun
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
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 gap-1 border-t border-[#E3ECE9] bg-white/95 px-2 py-1.5 backdrop-blur lg:hidden"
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
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 text-[11px] transition-colors ${
              active
                ? 'bg-[#E5B35C] font-semibold text-[#111817]'
                : 'font-medium text-[#566562] hover:bg-[#F3F8F6]'
            }`}
          >
            <PsychologistNavIcon id={item.id} active={active} />
            <span className="truncate">{item.mobileLabel}</span>
            {item.id === 'sessions' && pendingCount > 0 && (
              <span className="absolute right-2.5 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B54534] px-1 font-uwind-mono text-[9.5px] font-bold text-white">
                {pendingCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
