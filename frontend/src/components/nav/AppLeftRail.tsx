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
      className={`sticky top-0 z-40 hidden h-dvh shrink-0 flex-col justify-between py-5 transition-[width,padding] duration-200 ease-out lg:flex ${
        expanded ? 'w-[244px] pl-4 pr-2' : 'w-[88px] items-center pl-4 pr-2'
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
            <span className="truncate text-[16px] font-bold tracking-[-0.02em] text-[#111817]">
              Uwind
            </span>
          </Link>
        ) : (
          <Link
            to="/"
            title="Beranda Publik Uwind"
            aria-label="Beranda Publik Uwind"
            className="inline-flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#3F615C] transition-transform hover:scale-[1.03]"
          >
            <img src={uwindMark} alt="Uwind" className="h-[25px] w-[25px] object-contain" />
          </Link>
        )}

        <nav
          aria-label="Navigasi ruang kerja"
          className={`flex flex-col gap-1 rounded-[16px] border border-[#E3ECE9] bg-white p-1.5 ${
            expanded ? 'w-full' : 'w-[58px] items-center'
          }`}
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = !settingsOpen && activeNav === item.id;
            return (
              <div key={item.id} className={`group/nav relative ${expanded ? 'w-full' : ''}`}>
                <button
                  type="button"
                  title={expanded ? undefined : item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectNav(item.id)}
                  className={`inline-flex h-11 items-center rounded-[14px] transition-colors ${
                    expanded ? 'w-full justify-start gap-3 px-3' : 'w-11 justify-center'
                  } ${
                    active
                      ? 'bg-[#E5B35C] font-semibold text-[#1E1608]'
                      : 'font-medium text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]'
                  }`}
                >
                  <span className="shrink-0">
                    <AppNavIcon id={item.id} active={active} />
                  </span>
                  {expanded && <span className="truncate text-[13.5px]">{item.label}</span>}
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
          title={expanded ? undefined : `${user.nama} · Buka Pengaturan`}
          aria-label="Profil dan Pengaturan"
          aria-pressed={settingsOpen}
          onClick={onOpenSettings}
          className={`flex items-center rounded-[16px] border bg-white transition-all ${
            expanded
              ? 'w-full justify-start gap-2.5 px-2.5 py-2 text-left'
              : 'h-[50px] w-[50px] justify-center p-1 hover:scale-[1.03]'
          } ${
            settingsOpen
              ? 'border-[#E5B35C] ring-2 ring-[#E5B35C]/45'
              : 'border-[#DCE8E6] hover:border-[#356059]'
          }`}
        >
          <span
            className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#E5F2EC] ${
              expanded ? 'h-9 w-9' : 'h-full w-full'
            }`}
          >
            <img src={avatarSrc} alt={user.nama} className="h-full w-full object-cover" />
          </span>
          {expanded && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-[#111817]">{user.nama}</p>
              <p className="truncate text-[11.5px] text-[#566562]">Pengaturan &amp; Profil</p>
            </div>
          )}
        </button>

        {!expanded && (
          <div
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-[10px] bg-[#162220] px-2.5 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_rgba(15,23,22,0.16)] transition-opacity duration-150 group-hover/profile:opacity-100"
          >
            {user.nama} · Pengaturan
          </div>
        )}
      </div>
    </aside>
  );
}
