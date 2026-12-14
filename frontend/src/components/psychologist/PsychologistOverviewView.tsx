import { useEffect, useState } from 'react';
import type {
  CareBookingPsychologistDto,
  PsychologistDashboardStats,
  PsychologistProfileDto,
} from '../../types/api';
import { formatCareBadgeDate, formatSlotShortDate } from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CARE_CATEGORY_META, getLoadBarColor } from './psychologistHelpers';

interface PsychologistOverviewViewProps {
  greeting: string;
  timezone: string;
  profile: PsychologistProfileDto;
  stats: PsychologistDashboardStats;
  bookings: CareBookingPsychologistDto[];
  mutatingId: string | null;
  togglingAccepting: boolean;
  onToggleAccepting: (next: boolean) => void;
  onQuickConfirm: (booking: CareBookingPsychologistDto) => void;
  onQuickDecline: (booking: CareBookingPsychologistDto) => void;
  onQuickComplete: (booking: CareBookingPsychologistDto) => void;
  onInspectBooking: (bookingId: string) => void;
  onOpenSessions: () => void;
  onOpenAvailability: () => void;
}

export function PsychologistOverviewView({
  greeting,
  timezone,
  profile,
  stats,
  bookings,
  mutatingId,
  togglingAccepting,
  onToggleAccepting,
  onQuickConfirm,
  onQuickDecline,
  onQuickComplete,
  onInspectBooking,
  onOpenSessions,
  onOpenAvailability,
}: PsychologistOverviewViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const categoryMeta = CARE_CATEGORY_META[profile.category];
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
  const [confirmDeclineId, setConfirmDeclineId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDeclineId) return;
    const t = window.setTimeout(() => setConfirmDeclineId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmDeclineId]);

  const kpiCards = [
    {
      label: 'MENUNGGU KONFIRMASI',
      value: stats.pending_count,
      sub: stats.pending_count > 0 ? 'Perlu respon jadwal' : 'Antrean bersih',
      bg: stats.pending_count > 0 ? '#FBF2DE' : '#F7FAF9',
      accent: stats.pending_count > 0 ? '#7A5216' : '#4B5B58',
    },
    {
      label: 'SESI HARI INI',
      value: stats.today_count,
      sub: 'Sesi aktif hari ini',
      bg: '#E8F3EE',
      accent: '#234A42',
    },
    {
      label: 'JADWAL MENDATANG',
      value: stats.upcoming_count,
      sub: 'Sudah terkonfirmasi',
      bg: '#F7FAF9',
      accent: '#234A42',
    },
    {
      label: 'SESI SELESAI',
      value: stats.completed_count,
      sub: 'Tercatat dengan catatan klinis',
      bg: '#F7FAF9',
      accent: '#4B5B58',
    },
  ];

  return (
    <div className="flex w-full flex-col gap-5">
      <section
        className="relative overflow-hidden rounded-[20px] border border-[#D8E7E1] px-6 py-5 sm:px-7"
        style={{
          background: 'linear-gradient(120deg, #E8F4EE 0%, #EEF7F3 58%, #D8ECE4 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-14 h-[190px] w-[260px] rounded-full bg-[#B9DCD2] opacity-45 blur-[55px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div
              style={{ backgroundColor: categoryMeta.avatarBg }}
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] border border-white/80 bg-white/70"
            >
              <img
                src={profile.avatar_url}
                alt={profile.display_name}
                className="h-12 w-12 object-contain"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-6 items-center rounded-[8px] bg-white/85 px-2.5 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#234A42]">
                  PORTAL PSIKOLOG MITRA
                </span>
                <span className="inline-flex h-6 items-center rounded-[8px] bg-[#2F5952]/10 px-2.5 text-[11px] font-semibold text-[#234A42]">
                  {profile.sipp_number}
                </span>
                <span
                  style={{ backgroundColor: categoryMeta.bg, color: categoryMeta.ink }}
                  className="inline-flex h-6 items-center rounded-[8px] px-2.5 text-[11px] font-bold"
                >
                  {categoryMeta.label}
                </span>
              </div>
              <h1 className="mt-2 text-[22px] font-bold leading-[28px] tracking-[-0.02em] text-[#111817] sm:text-[26px] sm:leading-[32px]">
                {greeting}, {profile.display_name}
              </h1>
              <p className="mt-1 text-[13.5px] text-[#4E605C]">
                Kelola permintaan konseling masuk, tautan ruang sesi privat, dan catatan klinis dengan privasi jurnal klien tetap terisolasi.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={togglingAccepting}
              onClick={() => onToggleAccepting(!profile.is_accepting_bookings)}
              className={`inline-flex h-10 items-center gap-2 rounded-[12px] border px-4 text-[12.5px] font-bold transition-colors disabled:opacity-55 ${
                profile.is_accepting_bookings
                  ? 'border-[#2F5952] bg-[#2F5952] text-white hover:bg-[#244741]'
                  : 'border-[#D4E4DE] bg-white text-[#4B5B58] hover:bg-[#F5F9F8]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  profile.is_accepting_bookings ? 'bg-[#8EE5B8]' : 'bg-[#B7C7C3]'
                }`}
              />
              <span>
                {profile.is_accepting_bookings ? 'Menerima Booking' : 'Booking Dijeda'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAvailability}
              className="inline-flex h-10 items-center justify-center rounded-[12px] border border-[#D4E4DE] bg-white px-4 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
            >
              Atur Slot Praktik
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            style={{ backgroundColor: card.bg }}
            className="rounded-[16px] border border-[#E3ECEA] px-4 py-4"
          >
            <p
              style={{ color: card.accent }}
              className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.04em]"
            >
              {card.label}
            </p>
            <p className="mt-1.5 text-[28px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817]">
              {card.value}
            </p>
            <p className="mt-1 text-[12px] text-[#566562]">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="rounded-[18px] border border-[#E3ECEA] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[#111817]">
                Antrean Konfirmasi Masuk ({pendingBookings.length})
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#566562]">
                Tinjau kecocokan jadwal dan konfirmasi untuk menerbitkan tautan ruang sesi.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSessions}
              className="text-[12.5px] font-semibold text-[#2F5952] hover:underline"
            >
              Lihat Semua →
            </button>
          </div>

          {pendingBookings.length === 0 ? (
            <div className="mt-4 rounded-[14px] border border-dashed border-[#D2E2DC] bg-[#F8FBFA] px-5 py-9 text-center">
              <p className="text-[14px] font-bold text-[#111817]">
                Semua permintaan masuk sudah ditangani
              </p>
              <p className="mt-1 text-[12.5px] text-[#566562]">
                Permintaan booking baru dari pengguna Care akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {pendingBookings.map((booking) => {
                const busy = mutatingId === booking.id;
                const snapshot = booking.shared_load_snapshot;
                return (
                  <article
                    key={booking.id}
                    className="rounded-[16px] border border-[#E5EEEC] bg-[#FCFDFC] p-4 transition-colors hover:border-[#CFE0D9]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-6 items-center rounded-[8px] bg-[#FBF0D9] px-2.5 text-[11px] font-bold text-[#7A5216]">
                            Menunggu
                          </span>
                          <span className="font-uwind-mono text-[11px] font-semibold text-[#5E6E6B]">
                            {booking.ref_code}
                          </span>
                          <span className="inline-flex h-6 items-center rounded-[8px] bg-[#EFF5F1] px-2.5 text-[11px] font-semibold text-[#234A42]">
                            {booking.format === 'video' ? 'Video Call' : 'Chat Terstruktur'}
                          </span>
                        </div>
                        <h3 className="mt-2 text-[15px] font-bold text-[#111817]">
                          {booking.client_name}
                        </h3>
                        <p className="mt-0.5 font-uwind-mono text-[12px] font-semibold text-[#2F5952]">
                          {formatSlotShortDate(booking.session_date)} · {booking.time_start} -{' '}
                          {booking.time_end} {tzLabel}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onInspectBooking(booking.id)}
                        className="inline-flex h-8 items-center rounded-[10px] border border-[#DCE8E4] bg-white px-3 text-[12px] font-semibold text-[#111817] hover:bg-[#F4F8F7]"
                      >
                        Detail
                      </button>
                    </div>

                    {booking.client_note && (
                      <p className="mt-3 rounded-[12px] bg-[#F4F8F6] px-3.5 py-2.5 text-[13px] leading-[19.5px] text-[#354643]">
                        "{booking.client_note}"
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF3F1] pt-3">
                      {booking.share_weekly_load && snapshot && snapshot.points.length > 0 ? (
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-6 items-end gap-1" aria-label="Skor beban 7 hari">
                            {snapshot.points.map((pt) => (
                              <span
                                key={pt.date}
                                title={`${pt.day_label}: ${pt.load_level}/5`}
                                style={{
                                  height: `${Math.max(25, (pt.load_level / 5) * 100)}%`,
                                  backgroundColor: getLoadBarColor(pt.load_level),
                                }}
                                className="w-2 rounded-[3px]"
                              />
                            ))}
                          </div>
                          <span className="text-[11.5px] font-semibold text-[#234A42]">
                            Skor beban 7 hari: {snapshot.average_load}/5 (tanpa teks jurnal)
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11.5px] font-medium text-[#5E6E6B]">
                          Privasi penuh · Skor beban 7 hari tidak dibagikan
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (confirmDeclineId === booking.id) {
                              setConfirmDeclineId(null);
                              onQuickDecline(booking);
                            } else {
                              setConfirmDeclineId(booking.id);
                            }
                          }}
                          className={`inline-flex h-9 items-center justify-center rounded-[10px] px-3.5 text-[12px] font-semibold transition-colors disabled:opacity-50 ${
                            confirmDeclineId === booking.id
                              ? 'bg-[#8E3522] text-white hover:bg-[#752B1B]'
                              : 'bg-[#FBECE8] text-[#8E3522] hover:bg-[#F5DDD6]'
                          }`}
                        >
                          {confirmDeclineId === booking.id ? 'Yakin Tolak?' : 'Tolak'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onQuickConfirm(booking)}
                          className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#2F5952] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-50"
                        >
                          {busy ? 'Memproses...' : 'Terima & Kirim Link'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-[18px] border border-[#E3ECEA] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[#111817]">
                Agenda Sesi Terkonfirmasi ({confirmedBookings.length})
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#566562]">
                Sesi siap jalan lengkap dengan ruang privat dan catatan klinis.
              </p>
            </div>
          </div>

          {confirmedBookings.length === 0 ? (
            <div className="mt-4 rounded-[14px] border border-dashed border-[#D2E2DC] bg-[#F8FBFA] px-5 py-9 text-center">
              <p className="text-[14px] font-bold text-[#111817]">Belum ada sesi terkonfirmasi</p>
              <p className="mt-1 text-[12.5px] text-[#566562]">
                Sesi yang kamu terima dari antrean akan langsung tampil di jadwal ini.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {confirmedBookings.map((booking) => {
                const badge = formatCareBadgeDate(booking.session_date);
                const busy = mutatingId === booking.id;
                return (
                  <article
                    key={booking.id}
                    className="flex flex-col gap-3 rounded-[16px] border border-[#DCEAE4] bg-white p-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-[68px] w-[84px] shrink-0 flex-col items-center justify-center rounded-[14px] bg-[#E8F3EE] text-center">
                        <span className="font-uwind-mono text-[9.5px] font-bold text-[#2F5952]">
                          {badge.dayLabel.slice(0, 3)}
                        </span>
                        <span className="mt-0.5 text-[16px] font-bold leading-[20px] text-[#111817]">
                          {badge.dateShort}
                        </span>
                        <span className="mt-0.5 font-uwind-mono text-[10.5px] font-semibold text-[#234A42]">
                          {booking.time_start} {tzLabel}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-5 items-center rounded-[7px] bg-[#E4F2EC] px-2 text-[10.5px] font-bold text-[#234A42]">
                            Terkonfirmasi
                          </span>
                          <span className="font-uwind-mono text-[10.5px] font-semibold text-[#5E6E6B]">
                            {booking.ref_code}
                          </span>
                        </div>
                        <h3 className="mt-1 truncate text-[15px] font-bold text-[#111817]">
                          {booking.client_name}
                        </h3>
                        <p className="mt-0.5 text-[12px] text-[#566562]">
                          {booking.format === 'video' ? 'Online Video Call (50 mnt)' : 'Chat Terstruktur (50 mnt)'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF3F1] pt-3">
                      <button
                        type="button"
                        onClick={() => onInspectBooking(booking.id)}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-[10px] border border-[#DCE8E4] bg-white px-3 text-[12px] font-semibold text-[#111817] hover:bg-[#F5F9F8]"
                      >
                        Buka Ruang &amp; Catatan
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onQuickComplete(booking)}
                        className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#E8F3EE] px-3.5 text-[12px] font-semibold text-[#234A42] hover:bg-[#D8ECE3] disabled:opacity-50"
                      >
                        Tandai Selesai
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="mt-4 rounded-[14px] border border-[#E5EEEC] bg-[#F7FAF9] p-3.5 text-[12px] leading-[18px] text-[#4E605C]">
            <p className="font-bold text-[#234A42]">Prinsip Isolasi Kanal Care</p>
            <p className="mt-0.5">
              Catatan klinis yang kamu tulis hanya tersimpan di ruang psikolog. Teks curhat harian klien tidak pernah dibagikan ke sesi Care.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
