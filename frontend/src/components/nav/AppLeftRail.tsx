import { Link } from 'react-router-dom';
import { AppNavIcon } from './AppNavIcon';
import { PRIMARY_NAV_ITEMS, type AppNavId } from './navItems';

interface AppLeftRailProps {
  activeNav: AppNavId | null;
  settingsOpen?: boolean;
  tutupHariActive?: boolean;
  onSelectNav: (nav: AppNavId) => void;
  onOpenSettings: () => void;
  onOpenTutupHari: () => void;
  onSignOut: () => void;
}

const uwindMark = '/brand/uwind-mark.png';

export function AppLeftRail({
  activeNav,
  settingsOpen = false,
  tutupHariActive = false,
  onSelectNav,
  onOpenSettings,
  onOpenTutupHari,
  onSignOut,
}: AppLeftRailProps) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[96px] shrink-0 flex-col items-center justify-between py-5 pl-5 pr-2 lg:flex">
      <div className="flex flex-col items-center gap-5">
        <Link
          to="/"
          title="Beranda Publik Uwind"
          aria-label="Beranda Publik Uwind"
          className="relative inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#3F615C] transition-transform hover:scale-[1.03]"
        >
          <img src={uwindMark} alt="Uwind" className="h-[27px] w-[27px] object-contain" />
        </Link>

        <nav
          aria-label="Navigasi ruang kerja"
          className="flex w-[60px] flex-col items-center gap-1 rounded-[32px] border border-[#E3ECE9] bg-white py-[9px]"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = !settingsOpen && activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectNav(item.id)}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-[#E5B35C] text-[#1E1608]' : 'text-[#566562] hover:bg-[#F2F7F5]'
                }`}
              >
                <AppNavIcon id={item.id} active={active} />
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex w-[60px] flex-col items-center gap-1 rounded-[32px] border border-[#E3ECE9] bg-white py-[9px]">
        <button
          type="button"
          title="Pengaturan"
          aria-label="Pengaturan"
          aria-pressed={settingsOpen}
          onClick={onOpenSettings}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
            settingsOpen
              ? 'bg-[#E5B35C] text-[#1E1608]'
              : 'text-[#566562] hover:bg-[#F2F7F5]'
          }`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 7H14M18 7H20M14 5V9M4 12H8M12 12H20M8 10V14M4 17H15M19 17H20M15 15V19"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          type="button"
          title="Ritual Tutup Hari"
          aria-label="Ritual Tutup Hari"
          aria-current={tutupHariActive ? 'page' : undefined}
          onClick={onOpenTutupHari}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
            tutupHariActive
              ? 'bg-[#E5B35C] text-[#1E1608]'
              : 'text-[#566562] hover:bg-[#F2F7F5]'
          }`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5A7.5 7.5 0 1 0 19.5 14.5Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button
          type="button"
          title="Keluar"
          aria-label="Keluar dari Uwind"
          onClick={onSignOut}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#566562] transition-colors hover:bg-[#FBECE8] hover:text-[#7D3022]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M14 4H6.5C5.67 4 5 4.67 5 5.5V18.5C5 19.33 5.67 20 6.5 20H14M10 12H20M20 12L16.5 8.5M20 12L16.5 15.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </aside>
  );
}
