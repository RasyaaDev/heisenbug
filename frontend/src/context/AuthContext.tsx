import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  checkReadiness,
  clearAccessToken,
  getOnboarding,
  logoutUser,
  restoreSession,
} from '../lib/api';
import type { OnboardingProfile, PublicUser } from '../types/api';

type BackendStatus = 'checking' | 'connected' | 'offline';

interface AuthContextValue {
  backendStatus: BackendStatus;
  dbState: string | null;
  initializingSession: boolean;
  user: PublicUser | null;
  onboardingProfile: OnboardingProfile | null;
  onboardingCompleted: boolean;
  loggingOut: boolean;
  refreshHealth: () => Promise<void>;
  refreshOnboarding: () => Promise<OnboardingProfile | null>;
  setOnboardingProfile: (profile: OnboardingProfile | null) => void;
  setAuthenticatedUser: (user: PublicUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('checking');
  const [dbState, setDbState] = useState<string | null>(null);
  const [initializingSession, setInitializingSession] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [onboardingProfile, setOnboardingProfileState] = useState<OnboardingProfile | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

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
    let active = true;

    async function bootstrap() {
      await refreshHealth();
      const restored = await restoreSession();
      if (!active) return;

      if (restored) {
        setUser(restored.user);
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
      if (active) {
        setInitializingSession(false);
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [refreshHealth]);

  const setAuthenticatedUser = useCallback((authenticatedUser: PublicUser) => {
    setUser(authenticatedUser);
  }, []);

  const setOnboardingProfile = useCallback((profile: OnboardingProfile | null) => {
    setOnboardingProfileState(profile);
  }, []);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logoutUser();
    } finally {
      clearAccessToken();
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
        initializingSession,
        user,
        onboardingProfile,
        onboardingCompleted: Boolean(onboardingProfile?.onboarding_completed),
        loggingOut,
        refreshHealth,
        refreshOnboarding,
        setOnboardingProfile,
        setAuthenticatedUser,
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
