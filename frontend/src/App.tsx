import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { CheckEmailPage } from './pages/auth/CheckEmailPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { SignupPage } from './pages/auth/SignupPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { CarePage } from './pages/CarePage';
import { DashboardPage } from './pages/DashboardPage';
import { FocusTimerPage } from './pages/FocusTimerPage';
import { InsightPage } from './pages/InsightPage';
import { KalenderPage } from './pages/KalenderPage';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProfilePage } from './pages/ProfilePage';
import { RehatPage } from './pages/RehatPage';
import { TutupHariPage } from './pages/TutupHariPage';

const uwindMark = '/brand/uwind-mark.png';

function GuestOnlyRoute({ children }: { children: ReactElement }) {
  const { user, onboardingCompleted } = useAuth();
  if (user) {
    return <Navigate to={onboardingCompleted ? '/dashboard' : '/onboarding'} replace />;
  }
  return children;
}

function ProtectedRoute({ children }: { children: ReactElement }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  const { initializingSession } = useAuth();

  if (initializingSession) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-4 bg-white font-manrope text-uwind-ink">
        <span className="relative inline-block h-12 w-12 rounded-full bg-uwind-badge">
          <img
            src={uwindMark}
            alt="Uwind"
            className="absolute left-[11px] top-[10px] h-[27px] w-[27px] object-contain"
          />
        </span>
        <p className="text-[14px] text-uwind-ink-muted">Memeriksa sesi tersimpan...</p>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/landing" element={<LandingPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/fokus" element={<DashboardPage initialSection="fokus" />} />
        <Route path="/rehat" element={<RehatPage />} />
        <Route path="/kalender" element={<KalenderPage />} />
        <Route path="/insight" element={<InsightPage />} />
        <Route path="/care" element={<CarePage />} />
        <Route path="/tutup-hari" element={<TutupHariPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<DashboardPage />} />
      </Route>
      <Route
        path="/timer"
        element={
          <ProtectedRoute>
            <FocusTimerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/login"
        element={
          <GuestOnlyRoute>
            <LoginPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestOnlyRoute>
            <SignupPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <GuestOnlyRoute>
            <ForgotPasswordPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/check-email"
        element={
          <GuestOnlyRoute>
            <CheckEmailPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/verify-email"
        element={
          <GuestOnlyRoute>
            <VerifyEmailPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <GuestOnlyRoute>
            <ResetPasswordPage />
          </GuestOnlyRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
