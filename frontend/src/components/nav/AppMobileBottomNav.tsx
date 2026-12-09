import { AppNavIcon } from './AppNavIcon';
import { PRIMARY_NAV_ITEMS, type AppNavId } from './navItems';

interface AppMobileBottomNavProps {
  activeNav: AppNavId;
  onSelectNav: (nav: AppNavId) => void;
}

export function AppMobileBottomNav({ activeNav, onSelectNav }: AppMobileBottomNavProps) {
  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#E3ECE9] bg-white/95 px-2 py-2 backdrop-blur lg:hidden"
    >
      {PRIMARY_NAV_ITEMS.slice(0, 4).map((item) => {
        const active = activeNav === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectNav(item.id)}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${
              active ? 'bg-[#E5B35C]' : 'text-[#566562]'
            }`}
            aria-label={item.label}
          >
            <AppNavIcon id={item.id} active={active} />
          </button>
        );
      })}
    </nav>
  );
}
