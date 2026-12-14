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
  const bootstrappedRef = useRef(false);

  const shouldBootstrapForPath =
    !bootstrappedRef.current &&
    (isDemoModeActive() || !isPublicMarketingPath(pathname) || hasSessionHintCookie());

  const refreshHealth = useCallback(async () => {
    setBackendStatus('checking');
    try {
      const res = await checkReadiness();
      setBackendStatus('connected');
      setDbState(res.data.db);
    } catch {
      setBackendStatus('offline');
      setDbState(null);
    }
  }, []);

  const refreshOnboarding = useCallback(async (): Promise<OnboardingProfile | null> => {
    try {
      const res = await getOnboarding();
      setOnboardingProfileState(res.data.profile);
      return res.data.profile;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!shouldBootstrapForPath) {
      setInitializingSession(false);
      return;
    }

    bootstrappedRef.current = true;
    let active = true;
    setInitializingSession(true);

    async function bootstrap() {
      if (isDemoModeActive()) {
        const demo = enableDemoSession(getDemoRole());
        if (active) {
          setUser(demo.user);
          setOnboardingProfileState(demo.onboarding);
          setIsDemo(true);
          setBackendStatus('connected');
          setInitializingSession(false);
        }
        return;
      }

      void refreshHealth();
      const restored = await restoreSession();
      if (!active) return;

      if (restored) {
        setUser(restored.user);
        if (restored.user.account_role === 'psychologist') {
          if (active) {
            setOnboardingProfileState(null);
          }
        } else {
          try {
            const onboardingRes = await getOnboarding();
            if (active) {
              setOnboardingProfileState(onboardingRes.data.profile);
            }
          } catch {
            if (active) {
              setOnboardingProfileState(null);
            }
          }
        }
      }
      if (active) {
        setInitializingSession(false);
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [shouldBootstrapForPath, refreshHealth]);

  const setAuthenticatedUser = useCallback((authenticatedUser: PublicUser) => {
    bootstrappedRef.current = true;
    disableDemoSession();
    setIsDemo(false);
    setUser(authenticatedUser);
  }, []);

  const setOnboardingProfile = useCallback((profile: OnboardingProfile | null) => {
    setOnboardingProfileState(profile);
  }, []);

  const enterDemoMode = useCallback((accountRole: AccountRole = 'user') => {
    bootstrappedRef.current = true;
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
        initializingSession: initializingSession || shouldBootstrapForPath,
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
