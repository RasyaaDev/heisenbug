import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { PsychologistAccountModal } from '../components/psychologist/PsychologistAccountModal';
import { PsychologistAvailabilityView } from '../components/psychologist/PsychologistAvailabilityView';
import {
  PSY_NAV_ITEMS,
  PsychologistLeftRail,
  PsychologistMobileBottomNav,
  type PsychologistTabId,
} from '../components/psychologist/PsychologistLeftRail';
import { PsychologistOverviewView } from '../components/psychologist/PsychologistOverviewView';
import { PsychologistProfileView } from '../components/psychologist/PsychologistProfileView';
import {
  PsychologistSessionsView,
  type SessionFilterHint,
} from '../components/psychologist/PsychologistSessionsView';
import { useAuth } from '../context/AuthContext';
import {
  ApiClientError,
  getPsychologistDashboard,
  updatePsychologistBooking,
  updatePsychologistProfile,
} from '../lib/api';
import { resetPsychologistDemoData } from '../lib/demoStore';
import type {
  CareBookingPsychologistDto,
  PsychologistDashboardDto,
  UpdatePsychologistBookingPayload,
  UpdatePsychologistProfilePayload,
} from '../types/api';
import {
  formatFullIndonesianDate,
  getTimeGreeting,
  useTodayIsoDate,
} from '../utils/dashboardUtils';

const uwindMark = '/brand/uwind-mark.png';

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Memuat data portal praktik psikolog" className="flex w-full flex-col gap-5">
      <span className="sr-only">Memuat data portal praktik psikolog...</span>
      <div className="h-[116px] w-full animate-pulse rounded-[20px] border border-[#E3ECEA] bg-[#EFF5F1]" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-[108px] animate-pulse rounded-[16px] border border-[#E3ECEA] bg-[#F7FAF9]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
        <div className="h-[320px] animate-pulse rounded-[20px] border border-[#E3ECEA] bg-[#F7FAF9]" />
        <div className="h-[320px] animate-pulse rounded-[20px] border border-[#E3ECEA] bg-[#F7FAF9]" />
      </div>
    </div>
  );
}

export function PsychologistPage() {
  const navigate = useNavigate();
  const { user, isDemo, initializingSession, setAuthenticatedUser, enterDemoMode, logout } =
    useAuth();

  const [activeTab, setActiveTab] = useState<PsychologistTabId>('overview');
  const [dashboard, setDashboard] = useState<PsychologistDashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [sessionFilterHint, setSessionFilterHint] = useState<SessionFilterHint | null>(null);
  const [mutatingBookingId, setMutatingBookingId] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const timezone = user?.timezone || 'Asia/Jakarta';
  const todayIso = useTodayIsoDate(timezone);
  const fullDateLabel = useMemo(() => formatFullIndonesianDate(todayIso), [todayIso]);

  const showNotice = useCallback((msg: string) => {
    setNoticeBanner(msg);
  }, []);

  useEffect(() => {
    if (!noticeBanner) return;
    const t = window.setTimeout(() => setNoticeBanner(null), 4200);
    return () => window.clearTimeout(t);
  }, [noticeBanner]);

  const loadDashboard = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);
    try {
      const res = await getPsychologistDashboard();
      setDashboard(res.data);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal memuat data portal psikolog dari server. Pastikan backend aktif ya.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!user || user.account_role !== 'psychologist') return;
    void loadDashboard(false);

    if (isDemo) return;

    function handleFocusOrVisible() {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    }, 20000);

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [user, isDemo, loadDashboard]);

  if (initializingSession) {
    return (
      <div
        role="status"
        aria-label="Memuat portal psikolog Uwind"
        className="flex min-h-dvh bg-[#F9FBF9]"
      >
        <div className="hidden w-[72px] shrink-0 border-r border-[#E6EFEC] bg-[#F3F8F6] lg:block" />
        <div className="flex flex-1 flex-col">
          <div className="h-14 border-b border-[#E6EFEC] bg-white px-6" />
          <div className="mx-auto flex w-full max-w-[var(--uwind-shell-max-w)] flex-1 items-center justify-center p-6">
            <div className="flex flex-col items-center gap-3">
              <span className="inline-flex h-11 w-11 animate-pulse items-center justify-center rounded-[14px] bg-[#3F615C]">
                <img src={uwindMark} alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
              </span>
              <span className="text-[12.5px] font-medium text-[#566562]">
                Menyiapkan Portal Psikolog...
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.account_role !== 'psychologist') {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleUpdateBooking(
    bookingId: string,
    payload: UpdatePsychologistBookingPayload,
  ) {
    setMutatingBookingId(bookingId);
    setErrorMessage(null);
    try {
      const res = await updatePsychologistBooking(bookingId, payload);
      const refreshed = await getPsychologistDashboard();
      setDashboard(refreshed.data);
      showNotice(res.data.message);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui status sesi.',
      );
    } finally {
      setMutatingBookingId(null);
    }
  }

  async function handleUpdateProfile(payload: UpdatePsychologistProfilePayload) {
    setSavingProfile(true);
    setErrorMessage(null);
    try {
      const res = await updatePsychologistProfile(payload);
      setDashboard((prev) => (prev ? { ...prev, profile: res.data.profile } : prev));
      if (user && res.data.profile.display_name !== user.nama) {
        if (isDemo) {
          enterDemoMode('psychologist');
        } else {
          setAuthenticatedUser({ ...user, nama: res.data.profile.display_name });
        }
      }
      showNotice(res.data.message);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Gagal menyimpan profil praktik.',
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleQuickConfirm(booking: CareBookingPsychologistDto) {
    await handleUpdateBooking(booking.id, {
      status: 'confirmed',
      psychologist_response_note:
        booking.psychologist_response_note ||
        'Jadwal terkonfirmasi. Tautan ruang sesi privat sudah siap digunakan.',
    });
  }

  async function handleSignOut() {
    setAccountModalOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  function handleResetDemo() {
    resetPsychologistDemoData();
    enterDemoMode('psychologist');
    setAccountModalOpen(false);
    void loadDashboard(false);
    showNotice('Data mode demo psikolog dikembalikan ke kondisi awal.');
  }

  function openSessionsWithFilter(status: SessionFilterHint['filter']) {
    setSessionFilterHint({ filter: status, nonce: Date.now() });
    setActiveTab('sessions');
  }

  const pendingCount = dashboard?.stats.pending_count ?? 0;
  const displayName = dashboard?.profile.display_name ?? user.nama;
  const avatarUrl = dashboard?.profile.avatar_url ?? '/care/mascots/psikolog-1.png';
  const sippNumber = dashboard?.profile.sipp_number ?? 'SIPP Terverifikasi';
  const acceptingBookings = dashboard?.profile.is_accepting_bookings ?? true;
  const currentTabTitle =
    PSY_NAV_ITEMS.find((item) => item.id === activeTab)?.pageTitle ?? 'Ringkasan Praktik';

  return (
    <div className="psy-portal min-h-dvh w-full bg-white font-manrope text-[#111817]">
      <a
        href="#psy-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#2F5952] focus:px-4 focus:py-2 text-[13px] font-semibold text-white shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <div className="flex min-h-dvh w-full">
        <PsychologistLeftRail
          activeTab={activeTab}
          pendingCount={pendingCount}
          displayName={displayName}
          avatarUrl={avatarUrl}
          accountModalOpen={accountModalOpen}
          onSelectTab={setActiveTab}
          onOpenAccountModal={() => setAccountModalOpen((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col px-4 pb-24 pt-0 lg:pb-6 lg:pl-5 lg:pr-8">
          <div className="sticky top-0 z-30 -mx-4 mb-4 flex items-center justify-between gap-2 border-b border-[#E6EFEC] bg-white px-4 py-3 lg:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                to="/"
                aria-label="Beranda Uwind Care"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3F615C]"
              >
                <img src={uwindMark} alt="" aria-hidden="true" className="h-[20px] w-[20px] object-contain" />
              </Link>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold leading-[18px] text-[#111817]">
                  {currentTabTitle}
                </p>
                <p className="truncate text-[11.5px] font-medium text-[#566562]">{fullDateLabel}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isDemo && (
                <span className="inline-flex h-9 items-center rounded-full border border-[#E7CE97] bg-[#FBF2E0] px-2.5 text-[11px] font-bold text-[#6B4812]">
                  Demo
                </span>
              )}
              <button
                type="button"
                aria-label="Segarkan data portal psikolog"
                disabled={refreshing}
                onClick={() => void loadDashboard(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DCE8E4] bg-white text-[#356059] transition-colors hover:bg-[#F7FAF9] disabled:opacity-55"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className={refreshing ? 'animate-spin' : ''}
                >
                  <path
                    d="M20 12A8 8 0 1 1 17.66 6.34M20 4V9H15"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Akun dan Keamanan Psikolog"
                onClick={() => setAccountModalOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#DCE8E6] bg-[#E5F2EC] p-0.5"
              >
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-contain" />
              </button>
            </div>
          </div>

          <header
            style={{
              paddingTop: 'var(--uwind-topbar-py)',
              paddingBottom: 'var(--uwind-topbar-py)',
              marginBottom: 'var(--uwind-topbar-mb)',
            }}
            className="sticky top-0 z-30 -ml-5 -mr-8 hidden items-center justify-between gap-4 border-b border-[#E6EFEC] bg-white pl-6 pr-8 lg:flex"
          >
            <div
              style={{ height: 'var(--uwind-topbar-btn-h)' }}
              className="inline-flex items-center gap-2.5 pl-1"
            >
              <span className="text-[13px] font-medium text-[#566562]">{fullDateLabel}</span>
              <span aria-hidden="true" className="text-[#CBDAD5]">
                ·
              </span>
              <span className="text-[13px] font-semibold text-[#111817]">{currentTabTitle}</span>
            </div>

            <div className="flex items-center gap-2.5">
              {isDemo && (
                <span className="inline-flex h-9 items-center rounded-full border border-[#E7CE97] bg-[#FBF2E0] px-3 text-[12px] font-bold text-[#6B4812]">
                  Mode Akun Demo
                </span>
              )}

              {dashboard && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={acceptingBookings}
                  disabled={savingProfile}
                  onClick={() =>
                    void handleUpdateProfile({ is_accepting_bookings: !acceptingBookings })
                  }
                  style={{ height: 'var(--uwind-topbar-btn-h)' }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 text-[12px] font-semibold transition-colors disabled:opacity-55 ${
                    acceptingBookings
                      ? 'border-[#CBE0D8] bg-[#E8F3EE] text-[#234A42] hover:bg-[#DCECE4]'
                      : 'border-[#DCE8E4] bg-[#F7FAF9] text-[#566562] hover:bg-[#EFF5F1]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      acceptingBookings ? 'bg-[#2F5952]' : 'bg-[#8A9B97]'
                    }`}
                  />
                  <span>{acceptingBookings ? 'Menerima Booking' : 'Booking Dijeda'}</span>
                </button>
              )}

              <button
                type="button"
                aria-label="Segarkan data portal psikolog"
                disabled={refreshing}
                onClick={() => void loadDashboard(true)}
                style={{
                  height: 'var(--uwind-topbar-btn-h)',
                  width: 'var(--uwind-topbar-btn-h)',
                }}
                className="inline-flex items-center justify-center rounded-full border border-[#E3ECE9] bg-white text-[#356059] transition-colors hover:bg-[#F7FAF9] disabled:opacity-55"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className={refreshing ? 'animate-spin' : ''}
                >
                  <path
                    d="M20 12A8 8 0 1 1 17.66 6.34M20 4V9H15"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </header>

          {noticeBanner && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-[84px] right-4 z-50 flex w-[min(390px,calc(100vw-32px))] items-center justify-between gap-3 rounded-[14px] border border-[#CBE0D8] bg-[#EFF5F1]/95 px-4 py-2.5 text-[13px] font-medium text-[#234A42] shadow-[var(--uwind-shadow-md)] backdrop-blur lg:bottom-6 lg:right-8"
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

          {errorMessage && (
            <div
              role="alert"
              className="mx-auto mb-4 flex w-full max-w-[var(--uwind-shell-max-w)] items-center justify-between gap-3 rounded-[14px] border border-[#F0D4CE] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#8E3522]"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => void loadDashboard(false)}
                className="shrink-0 text-[12px] font-semibold text-[#8E3522] underline"
              >
                Coba Lagi
              </button>
            </div>
          )}

          <main
            id="psy-main-content"
            className="mx-auto flex w-full max-w-[var(--uwind-shell-max-w)] flex-1 flex-col"
          >
            {loading || !dashboard ? (
              <DashboardSkeleton />
            ) : activeTab === 'overview' ? (
              <PsychologistOverviewView
                greeting={getTimeGreeting(timezone)}
                todayIso={todayIso}
                timezone={timezone}
                profile={dashboard.profile}
                stats={dashboard.stats}
                bookings={dashboard.bookings}
                mutatingId={mutatingBookingId}
                onQuickConfirm={(b) => void handleQuickConfirm(b)}
                onInspectBooking={(id) => {
                  setSelectedBookingId(id);
                  setActiveTab('sessions');
                }}
                onOpenSessions={(filter) => openSessionsWithFilter(filter ?? 'all')}
                onOpenAvailability={() => setActiveTab('availability')}
              />
            ) : activeTab === 'sessions' ? (
              <PsychologistSessionsView
                bookings={dashboard.bookings}
                timezone={timezone}
                initialSelectedId={selectedBookingId}
                filterHint={sessionFilterHint}
                mutatingId={mutatingBookingId}
                onUpdateBooking={handleUpdateBooking}
              />
            ) : activeTab === 'availability' ? (
              <PsychologistAvailabilityView
                profile={dashboard.profile}
                timezone={timezone}
                saving={savingProfile}
                onSave={handleUpdateProfile}
              />
            ) : (
              <PsychologistProfileView
                profile={dashboard.profile}
                todayIso={todayIso}
                saving={savingProfile}
                onSave={handleUpdateProfile}
              />
            )}
          </main>
        </div>
      </div>

      <PsychologistMobileBottomNav
        activeTab={activeTab}
        pendingCount={pendingCount}
        onSelectTab={setActiveTab}
      />

      <PsychologistAccountModal
        open={accountModalOpen}
        user={user}
        isDemo={isDemo}
        displayName={displayName}
        sippNumber={sippNumber}
        avatarUrl={avatarUrl}
        onClose={() => setAccountModalOpen(false)}
        onPasswordChanged={setAuthenticatedUser}
        onResetDemo={handleResetDemo}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}
