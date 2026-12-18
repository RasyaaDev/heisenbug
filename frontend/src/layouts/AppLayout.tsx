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
  useActiveFocusSession,
  type AppNavId,
} from '../components/nav';
import { SettingsModal } from '../components/settings';
import { useAuth } from '../context/AuthContext';
import { getPlanByDate } from '../lib/api';
import { resetDemoSessionData } from '../lib/demoStore';
import { formatFullIndonesianDate, useTodayIsoDate } from '../utils/dashboardUtils';
import { type SettingsTabId } from '../utils/settingsStorage';
import {
  clearFocusFlowStarted,
  loadTodayIncompleteCount,
  saveTodayIncompleteCount,
} from '../utils/timerStorage';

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
  const todayIso = useTodayIsoDate(timezone);
  const defaultDateLabel = useMemo(
    () => formatFullIndonesianDate(todayIso),
    [todayIso],
  );

  const [config, setConfig] = useState<AppShellConfig>(() => {
    const path = location.pathname;
    if (path.startsWith('/fokus')) {
      return { activeNav: 'fokus', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/rehat')) {
      return { activeNav: 'rehat', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/kalender')) {
      return { activeNav: 'kalender', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/insight')) {
      return { activeNav: 'insight', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/care')) {
      return { activeNav: 'care', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/tutup-hari')) {
      return { activeNav: 'tutup-hari', showTopBar: true, dateLabel: defaultDateLabel };
    }
    if (path.startsWith('/profile')) {
      return { activeNav: null, showTopBar: true, dateLabel: defaultDateLabel };
    }
    return { activeNav: 'home', showTopBar: true, dateLabel: defaultDateLabel };
  });
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(() =>
    location.pathname.startsWith('/settings'),
  );
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('schedule');
  const [historyRevision, setHistoryRevision] = useState(0);
  const activeFocus = useActiveFocusSession(todayIso);

  useEffect(() => {
    if (!user || user.account_role === 'psychologist') return;
    if (loadTodayIncompleteCount(todayIso) !== null) return;
    let active = true;
    void getPlanByDate(todayIso)
      .then((res) => {
        if (!active) return;
        const p = res.data.plan;
        const incomplete = [...p.main_tasks, ...p.side_tasks].filter(
          (t) => t.status !== 'done',
        ).length;
        saveTodayIncompleteCount(todayIso, incomplete);
      })
      .catch(() => {
        if (!active) return;
        saveTodayIncompleteCount(todayIso, 0);
      });
    return () => {
      active = false;
    };
  }, [user, todayIso]);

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
    return (
      <div
        role="status"
        aria-label="Memuat ruang kerja Uwind"
        className="flex min-h-dvh bg-[#F9FBF9]"
      >
        <div className="hidden w-[72px] shrink-0 border-r border-[#E6EFEC] bg-[#F3F8F6] lg:block" />
        <div className="flex flex-1 flex-col">
          <div className="h-14 border-b border-[#E6EFEC] bg-white px-6" />
          <div className="mx-auto flex w-full max-w-[var(--uwind-shell-max-w)] flex-1 items-center justify-center p-6">
            <div className="flex flex-col items-center gap-3">
              <span className="inline-flex h-11 w-11 animate-pulse items-center justify-center rounded-[14px] bg-[#3F615C]">
                <img src="/brand/uwind-mark.png" alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
              </span>
              <span className="text-[12.5px] font-medium text-[#566562]">Menyiapkan ruangmu...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.account_role === 'psychologist') {
    return <Navigate to="/psikolog" replace />;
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
    if (nav === 'tutup-hari') {
      navigate('/tutup-hari');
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

  async function handleSignOut() {
    clearFocusFlowStarted(todayIso);
    setSettingsOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  async function handleAccountDeleted() {
    clearFocusFlowStarted(todayIso);
    setSettingsOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  function handleResetDemo() {
    resetDemoSessionData();
    clearFocusFlowStarted(todayIso);
    enterDemoMode();
    setHistoryRevision((prev) => prev + 1);
    showNotice('Data akun demo dikembalikan ke kondisi awal.');
  }

  return (
    <AppShellContext.Provider value={contextValue}>
      <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#356059] focus:px-4 focus:py-2 text-[13px] font-semibold text-white shadow-lg"
        >
          Lewati ke konten utama
        </a>
        <div className="flex min-h-dvh w-full">
          <AppLeftRail
            user={user}
            activeNav={config.activeNav}
            settingsOpen={settingsOpen}
            onSelectNav={handleSelectNav}
            onOpenSettings={handleToggleSettings}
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
              activeFocus={config.activeNav === 'fokus' ? null : activeFocus}
              onOpenSettings={openSettings}
            />

            {noticeBanner && (
              <div
                role="status"
                aria-live="polite"
                className="fixed right-4 top-16 z-50 flex w-[min(380px,calc(100vw-32px))] items-center justify-between gap-3 rounded-[14px] border border-[#CBE0D8] bg-[#EFF5F1]/95 px-4 py-2.5 text-[13px] font-medium text-[#234A42] shadow-[var(--uwind-shadow-md)] backdrop-blur lg:right-8 lg:top-5"
              >
                <span>{noticeBanner}</span>
                <button
                  type="button"
                  onClick={() => setNoticeBanner(null)}
                  className="shrink-0 text-[12px] font-semibold text-[#356059] hover:underline"
                >
                  Tutup
                </button>
              </div>
            )}

            <main id="main-content" className="mx-auto flex w-full max-w-[var(--uwind-shell-max-w)] flex-1 flex-col">
              <Outlet />
            </main>
          </div>
        </div>

        <AppMobileBottomNav activeNav={config.activeNav} onSelectNav={handleSelectNav} />

        <SettingsModal
          open={settingsOpen}
          initialTab={settingsTab}
          isDemo={isDemo}
          onClose={closeSettings}
          onResetDemo={handleResetDemo}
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
