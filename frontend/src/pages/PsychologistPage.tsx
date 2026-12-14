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
import { PsychologistRightPanel } from '../components/psychologist/PsychologistRightPanel';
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
      <div className="h-[116px] w-full animate-pulse rounded-[20px] bg-[#DCE5EE]" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div key={idx} className="h-[132px] animate-pulse rounded-[18px] bg-white" />
        ))}
      </div>
      <div className="h-[260px] w-full animate-pulse rounded-[20px] bg-white" />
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
    return null;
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
  const currentTabTitle =
    PSY_NAV_ITEMS.find((item) => item.id === activeTab)?.pageTitle ?? 'Ringkasan Praktik';

  return (
    <div className="psy-portal min-h-dvh w-full bg-[#EEF3F7] font-manrope text-[#0F1B26]">
      <a
        href="#psy-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-[#2A4B6C] focus:px-4 focus:py-2.5 text-[13px] font-semibold text-white shadow-md"
      >
        Lewati ke konten utama
      </a>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E2E8EE] bg-white px-4 py-2.5 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/"
            aria-label="Beranda Uwind Care"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#2A4B6C]"
          >
            <img src={uwindMark} alt="Uwind Care" className="h-5 w-5 object-contain" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold leading-[18px] text-[#0F1B26]">
              {currentTabTitle}
            </p>
            <p className="truncate text-[11.5px] text-[#566778]">{fullDateLabel}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isDemo && (
            <span className="inline-flex h-8 items-center rounded-[8px] border border-[#E6CE9A] bg-[#FEF5E4] px-2 text-[11px] font-semibold text-[#7A4E10]">
              Demo
            </span>
          )}
          <button
            type="button"
            aria-label="Akun dan Pengaturan Psikolog"
            onClick={() => setAccountModalOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-[#2A4B6C] bg-[#EAF1F7] p-0.5"
          >
            <img src={avatarUrl} alt={displayName} className="h-full w-full object-contain" />
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] items-start gap-5 px-4 pb-24 pt-4 sm:px-6 lg:p-5">
        <PsychologistLeftRail
          activeTab={activeTab}
          pendingCount={pendingCount}
          accountModalOpen={accountModalOpen}
          onSelectTab={setActiveTab}
          onOpenAccountModal={() => setAccountModalOpen((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <header className="hidden items-center justify-between gap-4 pt-1 lg:flex">
            <div>
              <h1 className="text-[22px] font-bold leading-[28px] tracking-[-0.02em] text-[#0F1B26]">
                {currentTabTitle}
              </h1>
              <p className="mt-0.5 text-[12.5px] font-medium text-[#566778]">{fullDateLabel}</p>
            </div>

            <div className="flex items-center gap-2.5">
              {isDemo && (
                <span className="inline-flex h-9 items-center rounded-full border border-[#E6CE9A] bg-[#FEF5E4] px-3 text-[12px] font-semibold text-[#7A4E10]">
                  Mode Demo
                </span>
              )}
              <button
                type="button"
                onClick={() => openSessionsWithFilter('all')}
                className="inline-flex h-9 items-center rounded-full px-3 text-[12.5px] font-semibold text-[#3A4B5C] transition-colors hover:bg-white"
              >
                Riwayat Sesi
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('availability')}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#2A4B6C] px-4 text-[12.5px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1F3954]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
                <span>Atur Slot</span>
              </button>
              <button
                type="button"
                aria-label="Segarkan data"
                disabled={refreshing}
                onClick={() => void loadDashboard(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5DF] bg-white text-[#3A4B5C] transition-colors hover:bg-[#F6F8FA] disabled:opacity-55"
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
              className="flex items-center justify-between gap-3 rounded-[14px] border border-[#B9DCD0] bg-[#E8F5EF] px-4 py-2.5 text-[13px] font-medium text-[#1D5A44]"
            >
              <span>{noticeBanner}</span>
              <button
                type="button"
                onClick={() => setNoticeBanner(null)}
                className="shrink-0 text-[12px] font-semibold text-[#1D5A44] hover:underline"
              >
                Tutup
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-[14px] border border-[#E8BDB5] bg-[#FCECE9] px-4 py-2.5 text-[13px] font-medium text-[#8E2E20]"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => void loadDashboard(false)}
                className="shrink-0 text-[12px] font-semibold text-[#8E2E20] underline"
              >
                Coba Lagi
              </button>
            </div>
          )}

          <div className="flex flex-col items-start gap-5 xl:flex-row">
            <main id="psy-main-content" className="flex min-w-0 w-full flex-1 flex-col">
              {loading || !dashboard ? (
                <DashboardSkeleton />
              ) : activeTab === 'overview' ? (
                <PsychologistOverviewView
                  greeting={getTimeGreeting(timezone)}
                  timezone={timezone}
                  profile={dashboard.profile}
                  stats={dashboard.stats}
                  bookings={dashboard.bookings}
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
                  saving={savingProfile}
                  onSave={handleUpdateProfile}
                />
              )}
            </main>

            {dashboard && activeTab === 'overview' && (
              <PsychologistRightPanel
                timezone={timezone}
                profile={dashboard.profile}
                bookings={dashboard.bookings}
                mutatingId={mutatingBookingId}
                togglingAccepting={savingProfile}
                onToggleAccepting={(next) =>
                  void handleUpdateProfile({ is_accepting_bookings: next })
                }
                onQuickConfirm={(b) => void handleQuickConfirm(b)}
                onInspectBooking={(id) => {
                  setSelectedBookingId(id);
                  setActiveTab('sessions');
                }}
                onOpenSessions={() => openSessionsWithFilter('all')}
                onOpenAccountModal={() => setAccountModalOpen(true)}
              />
            )}
          </div>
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
        onClose={() => setAccountModalOpen(false)}
        onPasswordChanged={setAuthenticatedUser}
        onResetDemo={handleResetDemo}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}
