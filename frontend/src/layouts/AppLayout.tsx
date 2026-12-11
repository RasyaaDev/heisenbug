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
import { SettingsModal } from '../components/settings';
import { useAuth } from '../context/AuthContext';
import { resetDemoSessionData } from '../lib/demoStore';
import { formatShortDate, getTodayIsoDate } from '../utils/dashboardUtils';
import {
  applyAppearancePreferences,
  loadSettingsPrefs,
  type SettingsTabId,
} from '../utils/settingsStorage';

export interface AppShellConfig {
  activeNav: AppNavId | null;
  showTopBar: boolean;
  dateLabel: string;
  onSelectNav?: (nav: AppNavId) => void;
}

interface AppShellContextValue {
  setShellConfig: (patch: Partial<AppShellConfig>) => void;
  showNotice: (message: string) => void;
  openSettings: (tab?: SettingsTabId) => void;
  historyRevision: number;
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
  const { user, isDemo, initializingSession, onboardingProfile, enterDemoMode, logout } = useAuth();

  const timezone = onboardingProfile?.timezone || user?.timezone || 'Asia/Jakarta';
  const defaultDateLabel = useMemo(
    () => formatShortDate(getTodayIsoDate(timezone)),
    [timezone],
  );

  const [config, setConfig] = useState<AppShellConfig>(() => {
    const path = location.pathname;
    if (path.startsWith('/fokus')) {
      return { activeNav: 'fokus', showTopBar: false, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/rehat')) {
      return { activeNav: 'rehat', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/kalender')) {
      return { activeNav: 'kalender', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/insight')) {
      return { activeNav: 'insight', showTopBar: false, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/care')) {
      return { activeNav: 'care', showTopBar: false, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/tutup-hari')) {
      return { activeNav: null, showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/profile')) {
      return { activeNav: null, showTopBar: false, dateLabel: defaultDateLabel };
    }
    return { activeNav: 'home', showTopBar: true, dateLabel: defaultDateLabel };
  });
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(() =>
    location.pathname.startsWith('/settings'),
  );
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('schedule');
  const [historyRevision, setHistoryRevision] = useState(0);

  useEffect(() => {
    applyAppearancePreferences(loadSettingsPrefs().appearance);
  }, []);

  useEffect(() => {
    if (location.pathname.startsWith('/settings')) {
      setSettingsOpen(true);
    }
  }, [location.pathname]);

  const setShellConfig = useCallback((patch: Partial<AppShellConfig>) => {
    setConfig((prev) => {
      const nextNav = patch.activeNav !== undefined ? patch.activeNav : prev.activeNav;
      const nextTop = patch.showTopBar ?? prev.showTopBar;
      const nextDate = patch.dateLabel ?? prev.dateLabel;
      const nextHandler = 'onSelectNav' in patch ? patch.onSelectNav : prev.onSelectNav;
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

  const openSettings = useCallback((tab: SettingsTabId = 'schedule') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    if (location.pathname.startsWith('/settings')) {
      navigate('/dashboard', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (!noticeBanner) return;
    const t = window.setTimeout(() => setNoticeBanner(null), 4200);
    return () => window.clearTimeout(t);
  }, [noticeBanner]);

  const contextValue = useMemo(
    () => ({ setShellConfig, showNotice, openSettings, historyRevision }),
    [setShellConfig, showNotice, openSettings, historyRevision],
  );

  if (initializingSession) {
    return null;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  function handleSelectNav(nav: AppNavId) {
    if (settingsOpen) {
      closeSettings();
    }
    if (config.onSelectNav) {
      config.onSelectNav(nav);
      return;
    }
    if (nav === 'home') {
      navigate('/dashboard?view=curhat');
      return;
    }
    if (nav === 'fokus') {
      navigate('/fokus');
      return;
    }
    if (nav === 'rehat') {
      navigate('/rehat');
      return;
    }
    if (nav === 'kalender') {
      navigate('/kalender');
      return;
    }
    if (nav === 'insight') {
      navigate('/insight');
      return;
    }
    if (nav === 'care') {
      navigate('/care');
      return;
    }
  }

  function handleToggleSettings() {
    if (settingsOpen) {
      closeSettings();
      return;
    }
    openSettings('schedule');
  }

  function handleOpenTutupHari() {
    if (settingsOpen) {
      closeSettings();
    }
    navigate('/tutup-hari');
  }

  async function handleSignOut() {
    setSettingsOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  async function handleAccountDeleted() {
    setSettingsOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  function handleResetDemo() {
    resetDemoSessionData();
    enterDemoMode();
    setHistoryRevision((prev) => prev + 1);
    showNotice('Data akun demo dikembalikan ke kondisi awal.');
  }

  return (
    <AppShellContext.Provider value={contextValue}>
      <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
        <div className="flex min-h-dvh w-full">
          <AppLeftRail
            activeNav={config.activeNav}
            settingsOpen={settingsOpen}
            tutupHariActive={!settingsOpen && location.pathname.startsWith('/tutup-hari')}
            onSelectNav={handleSelectNav}
            onOpenSettings={handleToggleSettings}
            onOpenTutupHari={handleOpenTutupHari}
            onSignOut={() => void handleSignOut()}
          />

          <div
            className={`flex min-w-0 flex-1 flex-col px-4 pb-24 lg:pb-6 lg:pl-5 lg:pr-8 ${
              config.showTopBar ? 'pt-0 lg:pt-0' : 'pt-0 lg:pt-4'
            }`}
          >
            <AppTopBar
              showDesktopBar={config.showTopBar}
              dateLabel={config.dateLabel || defaultDateLabel}
              user={user}
              isDemo={isDemo}
              onboardingProfile={onboardingProfile}
              onOpenSettings={openSettings}
              onResetDemo={handleResetDemo}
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

        <SettingsModal
          open={settingsOpen}
          initialTab={settingsTab}
          onClose={closeSettings}
          onSignOut={() => void handleSignOut()}
          onHistoryCleared={() => {
            setHistoryRevision((prev) => prev + 1);
            showNotice('Semua riwayat curhat dan rencana berhasil dihapus.');
          }}
          onAccountDeleted={() => void handleAccountDeleted()}
        />
      </div>
    </AppShellContext.Provider>
  );
}
