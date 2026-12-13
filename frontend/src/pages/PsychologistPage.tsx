import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { PsychologistAccountModal } from '../components/psychologist/PsychologistAccountModal';
import { PsychologistAvailabilityView } from '../components/psychologist/PsychologistAvailabilityView';
import {
  PsychologistLeftRail,
  PsychologistMobileBottomNav,
  type PsychologistTabId,
} from '../components/psychologist/PsychologistLeftRail';
import { PsychologistOverviewView } from '../components/psychologist/PsychologistOverviewView';
import { PsychologistProfileView } from '../components/psychologist/PsychologistProfileView';
import { PsychologistSessionsView } from '../components/psychologist/PsychologistSessionsView';
import { useAuth } from '../context/AuthContext';
import {
  ApiClientError,
  getPsychologistDashboard,
  updatePsychologistBooking,
  updatePsychologistProfile,
} from '../lib/api';
import type {
  CareBookingPsychologistDto,
  PsychologistDashboardDto,
  UpdatePsychologistBookingPayload,
  UpdatePsychologistProfilePayload,
} from '../types/api';
import {
  formatFullIndonesianDate,
  getTimeGreeting,
  getTodayIsoDate,
} from '../utils/dashboardUtils';

const uwindMark = '/brand/uwind-mark.png';

export function PsychologistPage() {
  const navigate = useNavigate();
  const { user, initializingSession, setAuthenticatedUser, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<PsychologistTabId>('overview');
  const [dashboard, setDashboard] = useState<PsychologistDashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [mutatingBookingId, setMutatingBookingId] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const timezone = user?.timezone || 'Asia/Jakarta';
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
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
  }, [user, loadDashboard]);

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
        setAuthenticatedUser({ ...user, nama: res.data.profile.display_name });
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

  async function handleQuickDecline(booking: CareBookingPsychologistDto) {
    await handleUpdateBooking(booking.id, {
      status: 'declined',
      psychologist_response_note:
        'Mohon maaf, slot ini bentrok dengan agenda praktik lain. Silakan pilih slot alternatif.',
    });
  }

  async function handleQuickComplete(booking: CareBookingPsychologistDto) {
    await handleUpdateBooking(booking.id, {
      status: 'completed',
    });
  }

  async function handleSignOut() {
    setAccountModalOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  const pendingCount = dashboard?.stats.pending_count ?? 0;
  const displayName = dashboard?.profile.display_name ?? user.nama;
  const avatarUrl = dashboard?.profile.avatar_url ?? '/care/mascots/psikolog-1.png';
  const sippNumber = dashboard?.profile.sipp_number ?? 'SIPP Terverifikasi';

  return (
    <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
      <div className="flex min-h-dvh w-full">
        <PsychologistLeftRail
          user={user}
          displayName={displayName}
          avatarUrl={avatarUrl}
          activeTab={activeTab}
          pendingCount={pendingCount}
          accountModalOpen={accountModalOpen}
          onSelectTab={setActiveTab}
          onOpenAccountModal={() => setAccountModalOpen((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col px-4 pb-24 lg:pb-8 lg:pl-5 lg:pr-8">
          <div className="sticky top-0 z-30 -mx-4 mb-4 flex items-center justify-between border-b border-[#E6EFEC] bg-white px-4 py-3 lg:hidden">
            <Link to="/" className="inline-flex items-center gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#3F615C]">
                <img src={uwindMark} alt="Uwind Care" className="h-[22px] w-[22px] object-contain" />
              </span>
              <div>
                <p className="text-[13px] font-bold leading-[16px] text-[#111817]">Portal Psikolog</p>
                <p className="text-[11px] text-[#566562]">{fullDateLabel}</p>
              </div>
            </Link>

            <button
              type="button"
              aria-label="Akun dan Pengaturan Psikolog"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-[12px] border border-[#DCE8E6] bg-[#E5F2EC]"
            >
              <img src={avatarUrl} alt={displayName} className="h-full w-full object-contain" />
            </button>
          </div>

          <header
            style={{
              paddingTop: 'var(--uwind-topbar-py)',
              paddingBottom: 'var(--uwind-topbar-py)',
              marginBottom: 'var(--uwind-topbar-mb)',
            }}
            className="sticky top-0 z-30 -ml-5 -mr-8 hidden items-center justify-between border-b border-[#E6EFEC] bg-white pl-6 pr-8 lg:flex"
          >
            <div
              style={{ height: 'var(--uwind-topbar-btn-h)' }}
              className="inline-flex items-center gap-2.5 pl-1 text-[13px] font-medium text-[#566562]"
            >
              <span>{fullDateLabel}</span>
              <span className="h-1 w-1 rounded-full bg-[#B5C6C2]" />
              <span className="font-semibold text-[#234A42]">Uwind Care · Mitra Psikolog</span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadDashboard(true)}
                className="inline-flex h-9 items-center gap-2 rounded-[12px] border border-[#DCE8E4] bg-white px-3.5 text-[12px] font-semibold text-[#4B5B58] hover:bg-[#F5F9F8] disabled:opacity-55"
              >
                <span>{refreshing ? 'Menyegarkan...' : 'Segarkan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sessions')}
                className="inline-flex h-9 items-center gap-2 rounded-[12px] border border-[#DCE8E4] bg-white px-3.5 text-[12px] font-semibold text-[#234A42] hover:bg-[#F5F9F8]"
              >
                <span>Antrean Masuk:</span>
                <span className="font-uwind-mono font-bold">{pendingCount}</span>
              </button>
            </div>
          </header>

          {noticeBanner && (
            <div
              role="status"
              className="mx-auto mb-4 flex w-full max-w-[1360px] items-center justify-between gap-3 rounded-[14px] border border-[#CBE0D8] bg-[#EFF5F1] px-4 py-2.5 text-[13px] font-medium text-[#234A42]"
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

          {errorMessage && (
            <div
              role="alert"
              className="mx-auto mb-4 flex w-full max-w-[1360px] items-center justify-between gap-3 rounded-[14px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-2.5 text-[13px] font-medium text-[#7D3022]"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => void loadDashboard(false)}
                className="text-[12px] font-semibold text-[#7D3022] underline"
              >
                Coba Lagi
              </button>
            </div>
          )}

          <main className="mx-auto flex w-full max-w-[var(--uwind-shell-max-w)] flex-1 flex-col">
            {loading || !dashboard ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-[#566562]">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#DCE8E6] border-t-[#2F5952]" />
                <p className="text-[13.5px]">Memuat data portal praktik psikolog...</p>
              </div>
            ) : activeTab === 'overview' ? (
              <PsychologistOverviewView
                greeting={getTimeGreeting(timezone)}
                timezone={timezone}
                profile={dashboard.profile}
                stats={dashboard.stats}
                bookings={dashboard.bookings}
                mutatingId={mutatingBookingId}
                togglingAccepting={savingProfile}
                onToggleAccepting={(next) => void handleUpdateProfile({ is_accepting_bookings: next })}
                onQuickConfirm={(b) => void handleQuickConfirm(b)}
                onQuickDecline={(b) => void handleQuickDecline(b)}
                onQuickComplete={(b) => void handleQuickComplete(b)}
                onInspectBooking={(id) => {
                  setSelectedBookingId(id);
                  setActiveTab('sessions');
                }}
                onOpenSessions={() => setActiveTab('sessions')}
                onOpenAvailability={() => setActiveTab('availability')}
              />
            ) : activeTab === 'sessions' ? (
              <PsychologistSessionsView
                bookings={dashboard.bookings}
                timezone={timezone}
                initialSelectedId={selectedBookingId}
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
        sippNumber={sippNumber}
        onClose={() => setAccountModalOpen(false)}
        onPasswordChanged={setAuthenticatedUser}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}
