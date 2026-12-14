import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import {
  checkReadiness,
  clearAccessToken,
  getOnboarding,
  logoutUser,
  restoreSession,
} from '../lib/api';
import {
  disableDemoSession,
  enableDemoSession,
  getDemoRole,
  isDemoModeActive,
} from '../lib/demoStore';
import type { AccountRole, OnboardingProfile, PublicUser } from '../types/api';

type BackendStatus = 'checking' | 'connected' | 'offline';

interface AuthContextValue {
  backendStatus: BackendStatus;
  dbState: string | null;
  initializingSession: boolean;
  user: PublicUser | null;
  isDemo: boolean;
  onboardingProfile: OnboardingProfile | null;
  onboardingCompleted: boolean;
  loggingOut: boolean;
  refreshHealth: () => Promise<void>;
  refreshOnboarding: () => Promise<OnboardingProfile | null>;
  setOnboardingProfile: (profile: OnboardingProfile | null) => void;
  setAuthenticatedUser: (user: PublicUser) => void;
  enterDemoMode: (accountRole?: AccountRole) => {
    user: PublicUser;
    onboarding: OnboardingProfile | null;
  };
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_MARKETING_PATHS = new Set(['/', '/landing', '/privasi', '/privacy', '/error', '/404']);

function isPublicMarketingPath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PUBLIC_MARKETING_PATHS.has(normalized);
}

function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return /(?:^|;\s*)hb_has_session=1(?:;|$)/.test(document.cookie);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('checking');
  const [dbState, setDbState] = useState<string | null>(null);
  const [initializingSession, setInitializingSession] = useState<boolean>(
    () => isDemoModeActive() || !isPublicMarketingPath(pathname) || hasSessionHintCookie(),
  );
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(() => isDemoModeActive());
  const [onboardingProfile, setOnboardingProfileState] = useState<OnboardingProfile | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [bootstrapDone, setBootstrapDone] = useState(false);
  const mountedRef = useRef(true);
  const bootstrapInFlightRef = useRef(false);
  const manualAuthRef = useRef(false);

  const needsBootstrap =
    isDemoModeActive() || !isPublicMarketingPath(pathname) || hasSessionHintCookie();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshHealth = useCallback(async () => {
    setBackendStatus('checking');
    try {
      const res = await checkReadiness();
      if (!mountedRef.current) return;
      setBackendStatus('connected');
      setDbState(res.data.db);
    } catch {
      if (!mountedRef.current) return;
      setBackendStatus('offline');
      setDbState(null);
    }
  }, []);

  const refreshOnboarding = useCallback(async (): Promise<OnboardingProfile | null> => {
    try {
      const res = await getOnboarding();
      if (mountedRef.current) {
        setOnboardingProfileState(res.data.profile);
      }
      return res.data.profile;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (bootstrapDone) {
      return;
    }
    if (!needsBootstrap) {
      setInitializingSession(false);
      return;
    }
    if (bootstrapInFlightRef.current) {
      return;
    }

    bootstrapInFlightRef.current = true;
    setInitializingSession(true);

    async function bootstrap() {
      try {
        if (isDemoModeActive()) {
          const demo = enableDemoSession(getDemoRole());
          if (!mountedRef.current || manualAuthRef.current) return;
          setUser(demo.user);
          setOnboardingProfileState(demo.onboarding);
          setIsDemo(true);
          setBackendStatus('connected');
          return;
        }

        void refreshHealth();
        const restored = await restoreSession();
        if (!mountedRef.current || manualAuthRef.current) return;

        if (restored) {
          setUser(restored.user);
          if (restored.user.account_role === 'psychologist') {
            setOnboardingProfileState(null);
          } else {
            try {
              const onboardingRes = await getOnboarding();
              if (mountedRef.current && !manualAuthRef.current) {
                setOnboardingProfileState(onboardingRes.data.profile);
              }
            } catch {
              if (mountedRef.current && !manualAuthRef.current) {
                setOnboardingProfileState(null);
              }
            }
          }
        }
      } finally {
        bootstrapInFlightRef.current = false;
        if (mountedRef.current) {
          setBootstrapDone(true);
          setInitializingSession(false);
        }
      }
    }

    void bootstrap();
  }, [needsBootstrap, bootstrapDone, refreshHealth]);

  const setAuthenticatedUser = useCallback((authenticatedUser: PublicUser) => {
    manualAuthRef.current = true;
    setBootstrapDone(true);
    setInitializingSession(false);
    disableDemoSession();
    setIsDemo(false);
    setUser(authenticatedUser);
  }, []);

  const setOnboardingProfile = useCallback((profile: OnboardingProfile | null) => {
    setOnboardingProfileState(profile);
  }, []);

  const enterDemoMode = useCallback((accountRole: AccountRole = 'user') => {
    manualAuthRef.current = true;
    setBootstrapDone(true);
    setInitializingSession(false);
    clearAccessToken();
    const demo = enableDemoSession(accountRole);
    setUser(demo.user);
    setOnboardingProfileState(demo.onboarding);
    setIsDemo(true);
    return demo;
  }, []);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logoutUser();
    } finally {
      manualAuthRef.current = false;
      setBootstrapDone(true);
      setInitializingSession(false);
      disableDemoSession();
      clearAccessToken();
      setIsDemo(false);
      setUser(null);
      setOnboardingProfileState(null);
      setLoggingOut(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        backendStatus,
        dbState,
        initializingSession: initializingSession || (!bootstrapDone && needsBootstrap),
        user,
        isDemo,
        onboardingProfile,
        onboardingCompleted: Boolean(onboardingProfile?.onboarding_completed),
        loggingOut,
        refreshHealth,
        refreshOnboarding,
        setOnboardingProfile,
        setAuthenticatedUser,
        enterDemoMode,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
