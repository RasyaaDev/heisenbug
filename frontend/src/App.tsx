import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import {
  DeveloperModeDock,
  DeveloperModeStage,
} from './components/dev/DeveloperModeDock';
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
import { ErrorPage } from './pages/ErrorPage';
import { FocusTimerPage } from './pages/FocusTimerPage';
import { InsightPage } from './pages/InsightPage';
import { KalenderPage } from './pages/KalenderPage';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { ProfilePage } from './pages/ProfilePage';
import { PsychologistPage } from './pages/PsychologistPage';
import { RehatPage } from './pages/RehatPage';
import { TutupHariPage } from './pages/TutupHariPage';

function GuestOnlyRoute({ children }: { children: ReactElement }) {
  const { user, onboardingCompleted } = useAuth();
  if (user) {
    if (user.account_role === 'psychologist') {
      return <Navigate to="/psikolog" replace />;
    }
    return <Navigate to={onboardingCompleted ? '/dashboard' : '/onboarding'} replace />;
  }
  return children;
}

function ProtectedRoute({ children }: { children: ReactElement }) {
  const { user, initializingSession } = useAuth();
  if (initializingSession) {
    return null;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <>
      <DeveloperModeStage>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/privasi" element={<PrivacyPolicyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/error" element={<ErrorPage />} />
          <Route path="/404" element={<ErrorPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/psikolog" element={<PsychologistPage />} />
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
          <Route path="*" element={<ErrorPage />} />
        </Routes>
      </DeveloperModeStage>
      <DeveloperModeDock />
    </>
  );
}
