import { lazy, Suspense, type ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DeveloperModeDock, DeveloperModeStage } from './components/dev/DeveloperModeDock';
import { useAuth } from './context/AuthContext';
import { useDisplayConfig } from './context/DisplayConfigContext';
import { LandingPage } from './pages/LandingPage';

const AppLayout = lazy(() =>
  import('./layouts/AppLayout').then((m) => ({ default: m.AppLayout })),
);
const CheckEmailPage = lazy(() =>
  import('./pages/auth/CheckEmailPage').then((m) => ({ default: m.CheckEmailPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const SignupPage = lazy(() =>
  import('./pages/auth/SignupPage').then((m) => ({ default: m.SignupPage })),
);
const VerifyEmailPage = lazy(() =>
  import('./pages/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
);
const CarePage = lazy(() => import('./pages/CarePage').then((m) => ({ default: m.CarePage })));
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ErrorPage = lazy(() =>
  import('./pages/ErrorPage').then((m) => ({ default: m.ErrorPage })),
);
const FocusTimerPage = lazy(() =>
  import('./pages/FocusTimerPage').then((m) => ({ default: m.FocusTimerPage })),
);
const InsightPage = lazy(() =>
  import('./pages/InsightPage').then((m) => ({ default: m.InsightPage })),
);
const KalenderPage = lazy(() =>
  import('./pages/KalenderPage').then((m) => ({ default: m.KalenderPage })),
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const PsychologistPage = lazy(() =>
  import('./pages/PsychologistPage').then((m) => ({ default: m.PsychologistPage })),
);
const RehatPage = lazy(() =>
  import('./pages/RehatPage').then((m) => ({ default: m.RehatPage })),
);
const TutupHariPage = lazy(() =>
  import('./pages/TutupHariPage').then((m) => ({ default: m.TutupHariPage })),
);

function PageRouteFallback() {
  return (
    <div
      role="status"
      aria-label="Memuat halaman Uwind"
      className="flex min-h-[50dvh] w-full items-center justify-center p-6"
    >
      <div className="flex flex-col items-center gap-3">
        <span className="inline-flex h-11 w-11 animate-pulse items-center justify-center rounded-[14px] bg-[#3F615C]">
          <img src="/brand/uwind-mark.png" alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
        </span>
        <span className="text-[12.5px] font-medium text-[#566562]">Memuat halaman...</span>
      </div>
    </div>
  );
}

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
    return (
      <div
        role="status"
        aria-label="Memuat Uwind"
        className="flex min-h-dvh items-center justify-center bg-[#FFFFFF]"
      >
        <div className="flex flex-col items-center gap-3">
          <span className="inline-flex h-11 w-11 animate-pulse items-center justify-center rounded-[14px] bg-[#3F615C]">
            <img src="/brand/uwind-mark.png" alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
          </span>
          <span className="text-[12.5px] font-medium text-[#566562]">Menyiapkan ruangmu...</span>
        </div>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function SuperadminDockSlot() {
  const { isSuperadmin } = useDisplayConfig();
  if (!isSuperadmin) return null;
  return <DeveloperModeDock />;
}

export default function App() {
  return (
    <>
      <DeveloperModeStage>
        <Suspense fallback={<PageRouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/landing" element={<LandingPage />} />
            <Route path="/privasi" element={<PrivacyPolicyPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/error" element={<ErrorPage />} />
            <Route path="/404" element={<ErrorPage />} />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/psikolog"
              element={
                <ProtectedRoute>
                  <PsychologistPage />
                </ProtectedRoute>
              }
            />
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
        </Suspense>
      </DeveloperModeStage>
      <SuperadminDockSlot />
    </>
  );
}
