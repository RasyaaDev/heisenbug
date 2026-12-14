import { useEffect, useRef, useState } from 'react';
import { AppNavIcon } from './AppNavIcon';
import type { AppNavId } from './navItems';

interface AppMobileBottomNavProps {
  activeNav: AppNavId | null;
  onSelectNav: (nav: AppNavId) => void;
}

const PRIMARY_MOBILE_TABS: readonly { id: AppNavId; shortLabel: string; label: string }[] = [
  { id: 'home', shortLabel: 'Beranda', label: 'Beranda & Curhat' },
  { id: 'fokus', shortLabel: 'Fokus', label: 'Ruang Fokus' },
  { id: 'rehat', shortLabel: 'Rehat', label: 'Ruang Rehat' },
  { id: 'kalender', shortLabel: 'Kalender', label: 'Kalender' },
];

const MORE_MOBILE_ITEMS: readonly { id: AppNavId; label: string }[] = [
  { id: 'insight', label: 'Insight & Riwayat' },
  { id: 'care', label: 'Care & Psikolog' },
  { id: 'tutup-hari', label: 'Ritual Tutup Hari' },
];

export function AppMobileBottomNav({ activeNav, onSelectNav }: AppMobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const moreActive = activeNav === 'insight' || activeNav === 'care' || activeNav === 'tutup-hari';

  useEffect(() => {
    if (!moreOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  return (
    <div ref={containerRef} className="lg:hidden">
      {moreOpen && (
        <div
          role="menu"
          aria-label="Menu navigasi lainnya"
          className="fixed bottom-[72px] right-3 z-40 w-56 rounded-[18px] border border-[#DDE8E5] bg-white p-1.5 shadow-[var(--uwind-shadow-lg)]"
        >
          {MORE_MOBILE_ITEMS.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setMoreOpen(false);
                  onSelectNav(item.id);
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#E5B35C] text-[#111817]'
                    : 'text-[#31413E] hover:bg-[#F3F8F6]'
                }`}
              >
                <AppNavIcon id={item.id} active={active} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-[#E3ECE9] bg-white/95 px-1.5 py-1.5 backdrop-blur"
      >
        {PRIMARY_MOBILE_TABS.map((item) => {
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onSelectNav(item.id);
              }}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 transition-colors ${
                active ? 'bg-[#E5B35C] text-[#111817]' : 'text-[#566562] hover:bg-[#F3F8F6]'
              }`}
            >
              <AppNavIcon id={item.id} active={active} />
              <span className="text-[10.5px] font-semibold leading-none">{item.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          aria-label="Menu lainnya"
          onClick={() => setMoreOpen((prev) => !prev)}
          className={`inline-flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 transition-colors ${
            moreActive || moreOpen
              ? 'bg-[#E5B35C] text-[#111817]'
              : 'text-[#566562] hover:bg-[#F3F8F6]'
          }`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="6" cy="12" r="1.75" fill="currentColor" />
            <circle cx="12" cy="12" r="1.75" fill="currentColor" />
            <circle cx="18" cy="12" r="1.75" fill="currentColor" />
          </svg>
          <span className="text-[10.5px] font-semibold leading-none">Lainnya</span>
        </button>
      </nav>
    </div>
  );
}
