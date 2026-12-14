import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicUser } from '../../types/api';
import { AppNavIcon } from './AppNavIcon';
import { PRIMARY_NAV_ITEMS, type AppNavId } from './navItems';

interface AppLeftRailProps {
  user: PublicUser;
  activeNav: AppNavId | null;
  settingsOpen?: boolean;
  onSelectNav: (nav: AppNavId) => void;
  onOpenSettings: () => void;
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

function SidebarToggleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9.5 4.5V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function AppLeftRail({
  user,
  activeNav,
  settingsOpen = false,
  onSelectNav,
  onOpenSettings,
}: AppLeftRailProps) {
  const [expanded, setExpanded] = useState<boolean>(readInitialSidebarExpanded);
  const avatarSrc = `/profile/avatars/${user.avatar_id ?? 'avatar-01'}.png`;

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
            to="/dashboard?view=curhat"
            aria-label={expanded ? 'Beranda Uwind' : 'Beranda Utama Uwind'}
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
                  alt="Uwind"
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
              Uwind
            </span>
          </Link>

          {!expanded && (
            <div
              role="tooltip"
              className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/logo:translate-x-0 group-hover/logo:opacity-100"
            >
              <span
                aria-hidden="true"
                className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
              />
              Uwind · Beranda
            </div>
          )}
        </div>

        <nav
          aria-label="Navigasi ruang kerja"
          style={{
            paddingLeft: 'var(--uwind-rail-nav-px)',
            paddingRight: 'var(--uwind-rail-nav-px)',
          }}
          className="flex w-full flex-col gap-1 rounded-[16px] border border-[#E3ECE9] bg-white py-[var(--uwind-rail-nav-px)] [@media(max-height:760px)]:gap-0.5 [@media(max-height:760px)]:py-1"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = !settingsOpen && activeNav === item.id;
            return (
              <div key={item.id} className="group/nav relative w-full">
                <button
                  type="button"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectNav(item.id)}
                  style={{ height: 'var(--uwind-rail-item-h)' }}
                  className={`flex w-full items-center overflow-hidden rounded-[12px] transition-colors ${
                    active
                      ? 'bg-[#E5B35C] font-semibold text-[#1E1608]'
                      : 'font-medium text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]'
                  }`}
                >
                  <span
                    style={{ width: 'var(--uwind-rail-item-h)' }}
                    className="inline-flex h-full shrink-0 items-center justify-center"
                  >
                    <AppNavIcon id={item.id} active={active} />
                  </span>
                  <span
                    aria-hidden={!expanded}
                    className={`min-w-0 truncate whitespace-nowrap text-[13.5px] transition-opacity duration-150 ${
                      expanded ? 'pr-3 opacity-100' : 'pr-0 opacity-0'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>

                {!expanded && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/nav:translate-x-0 group-hover/nav:opacity-100"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
                    />
                    {item.label}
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
              aria-label={expanded ? 'Tutup sidebar' : 'Toggle sidebar'}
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
                className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 flex -translate-x-1 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/toggle:translate-x-0 group-hover/toggle:opacity-100"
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

      <div className="group/profile relative w-full shrink-0">
        <button
          type="button"
          aria-label="Profil dan Pengaturan"
          aria-pressed={settingsOpen}
          onClick={onOpenSettings}
          style={{ height: 'var(--uwind-rail-profile-h)' }}
          className={`flex w-full items-center overflow-hidden rounded-[14px] border bg-white p-[5px] text-left transition-colors ${
            settingsOpen
              ? 'border-[#E5B35C] ring-2 ring-[#E5B35C]/45'
              : 'border-[#DCE8E6] hover:border-[#356059]'
          }`}
        >
          <span className="inline-flex h-full aspect-square shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-[#E5F2EC]">
            <img src={avatarSrc} alt={user.nama} className="h-full w-full object-cover" />
          </span>
          <div
            aria-hidden={!expanded}
            className={`ml-2.5 min-w-0 flex-1 pr-2 transition-opacity duration-150 ${
              expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <p className="truncate whitespace-nowrap text-[13px] font-semibold leading-[17px] text-[#111817]">
              {user.nama}
            </p>
            <p className="truncate whitespace-nowrap text-[11px] leading-[15px] text-[#566562]">
              Pengaturan &amp; Profil
            </p>
          </div>
        </button>

        {!expanded && (
          <div
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] border border-[#2A3B38] bg-[#162220] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_10px_24px_rgba(15,23,22,0.2)] transition-all duration-150 group-hover/profile:translate-x-0 group-hover/profile:opacity-100"
          >
            <span
              aria-hidden="true"
              className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#2A3B38] bg-[#162220]"
            />
            {user.nama} · Pengaturan
          </div>
        )}
      </div>
    </aside>
  );
}
