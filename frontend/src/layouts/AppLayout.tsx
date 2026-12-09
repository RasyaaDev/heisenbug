import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AppLeftRail,
  AppMobileBottomNav,
  AppTopBar,
  type AppNavId,
} from '../components/nav';
import { useAuth } from '../context/AuthContext';
import { formatShortDate, getTodayIsoDate } from '../utils/dashboardUtils';

export interface AppShellConfig {
  activeNav: AppNavId;
  showTopBar: boolean;
  dateLabel: string;
  onSelectNav?: (nav: AppNavId) => void;
}

interface AppShellContextValue {
  setShellConfig: (patch: Partial<AppShellConfig>) => void;
  showNotice: (message: string) => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell(): AppShellContextValue {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error('useAppShell must be used inside AppLayout');
  }
  return ctx;
}

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, onboardingProfile, logout } = useAuth();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const defaultDateLabel = useMemo(
    () => formatShortDate(getTodayIsoDate(timezone)),
    [timezone],
  );

  const [config, setConfig] = useState<AppShellConfig>({
    activeNav: location.pathname.startsWith('/fokus') ? 'fokus' : 'home',
    showTopBar: !location.pathname.startsWith('/fokus'),
    dateLabel: defaultDateLabel,
  });
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const setShellConfig = useCallback((patch: Partial<AppShellConfig>) => {
    setConfig((prev) => {
      const nextNav = patch.activeNav ?? prev.activeNav;
      const nextTop = patch.showTopBar ?? prev.showTopBar;
      const nextDate = patch.dateLabel ?? prev.dateLabel;
      const nextHandler = patch.onSelectNav !== undefined ? patch.onSelectNav : prev.onSelectNav;
      if (
        prev.activeNav === nextNav &&
        prev.showTopBar === nextTop &&
        prev.dateLabel === nextDate &&
        prev.onSelectNav === nextHandler
      ) {
        return prev;
      }
      return {
        activeNav: nextNav,
        showTopBar: nextTop,
        dateLabel: nextDate,
        onSelectNav: nextHandler,
      };
    });
  }, []);

  const showNotice = useCallback((message: string) => {
    setNoticeBanner(message);
  }, []);

  useEffect(() => {
    if (!noticeBanner) return;
    const t = window.setTimeout(() => setNoticeBanner(null), 4200);
    return () => window.clearTimeout(t);
  }, [noticeBanner]);

  const contextValue = useMemo(
    () => ({ setShellConfig, showNotice }),
    [setShellConfig, showNotice],
  );

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  function handleSelectNav(nav: AppNavId) {
    if (config.onSelectNav) {
      config.onSelectNav(nav);
      return;
    }
    if (nav === 'home') {
      navigate('/dashboard');
      return;
    }
    if (nav === 'fokus') {
      navigate('/fokus');
      return;
    }
    const labels: Record<Exclude<AppNavId, 'home' | 'fokus'>, string> = {
      rehat: 'Ruang Rehat',
      kalender: 'Kalender',
      insight: 'Insight Mingguan',
      care: 'Kanal Psikolog (Care)',
    };
    showNotice(`Halaman ${labels[nav]} segera hadir di rilis berikutnya.`);
  }

  function handleOpenSettings() {
    navigate('/onboarding');
  }

  function handleOpenTutupHari() {
    showNotice('Ritual Tutup Hari hadir di tahap berikutnya. Tetap jaga jeda soremu ya.');
  }

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <AppShellContext.Provider value={contextValue}>
      <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
        <div className="mx-auto flex min-h-dvh max-w-[1440px]">
          <AppLeftRail
            activeNav={config.activeNav}
            onSelectNav={handleSelectNav}
            onOpenSettings={handleOpenSettings}
            onOpenTutupHari={handleOpenTutupHari}
            onSignOut={() => void handleSignOut()}
          />

          <div className="flex min-w-0 flex-1 flex-col px-4 pb-24 pt-4 lg:pb-8 lg:pl-0 lg:pr-6 lg:pt-5">
            <AppTopBar
              showDesktopBar={config.showTopBar}
              dateLabel={config.dateLabel || defaultDateLabel}
              user={user}
              onboardingProfile={onboardingProfile}
              onOpenSettings={handleOpenSettings}
              onSignOut={() => void handleSignOut()}
            />

            {noticeBanner && (
              <div
                role="status"
                className="mb-4 flex items-center justify-between gap-3 rounded-[14px] border border-[#CBE0D8] bg-[#EFF5F1] px-4 py-2.5 text-[13px] font-medium text-[#234A42]"
              >
                <span>{noticeBanner}</span>
                <button
                  type="button"
                  onClick={() => setNoticeBanner(null)}
                  className="text-[12px] font-semibold text-[#356059] hover:underline"
                >
                  Tutup
                </button>
              </div>
            )}

            <main className="flex flex-1 flex-col">
              <Outlet />
            </main>
          </div>
        </div>

        <AppMobileBottomNav activeNav={config.activeNav} onSelectNav={handleSelectNav} />
      </div>
    </AppShellContext.Provider>
  );
}
