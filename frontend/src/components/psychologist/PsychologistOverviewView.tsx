import { useMemo, useState } from 'react';
import type {
  CareBookingPsychologistDto,
  PsychologistDashboardStats,
  PsychologistProfileDto,
} from '../../types/api';
import { formatSlotShortDate } from '../../utils/careStorage';
import { shiftIsoDate } from '../../utils/kalenderStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { getBookingStatusStyle, getClientAvatarUrl } from './psychologistHelpers';
import type { SessionFilterHint } from './PsychologistSessionsView';

interface PsychologistOverviewViewProps {
  greeting: string;
  todayIso: string;
  timezone: string;
  profile: PsychologistProfileDto;
  stats: PsychologistDashboardStats;
  bookings: CareBookingPsychologistDto[];
  mutatingId: string | null;
  onQuickConfirm: (booking: CareBookingPsychologistDto) => void;
  onInspectBooking: (bookingId: string) => void;
  onOpenSessions: (filter?: SessionFilterHint['filter']) => void;
  onOpenAvailability: () => void;
}

const WEEKDAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;
const WEEKDAY_SUN_FIRST = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

function getMondayIso(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  const day = parsed.getUTCDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  return shiftIsoDate(isoDate, diffToMon);
}

function PulseIcon({ kind }: { kind: 'pending' | 'today' | 'upcoming' | 'completed' }) {
  switch (kind) {
    case 'pending':
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17.5A2.5 2.5 0 0 1 20 7.5V16.5A2.5 2.5 0 0 1 17.5 19H6.5A2.5 2.5 0 0 1 4 16.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path d="M4.5 8L12 13L19.5 8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'today':
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 7.5V12L15 14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'upcoming':
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8 3.2V6.5M16 3.2V6.5M3.5 10H20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'completed':
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <path
            d="M8.5 12.2L11 14.7L15.8 9.8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

function FormatMiniIcon({ format }: { format: 'video' | 'chat' }) {
  if (format === 'video') {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="6.5" width="13" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
        <path
          d="M16 10.2L21 7.5V16.5L16 13.8V10.2Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4H16.5A2.5 2.5 0 0 1 19 6.5V13.5A2.5 2.5 0 0 1 16.5 16H10L6 19.5V16H7.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PsychologistOverviewView({
  greeting,
  todayIso,
  timezone,
  profile,
  stats,
  bookings,
  mutatingId,
  onQuickConfirm,
  onInspectBooking,
  onOpenSessions,
  onOpenAvailability,
}: PsychologistOverviewViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);
  const [focusedTrendIso, setFocusedTrendIso] = useState<string>(todayIso);

  const weekStartIso = useMemo(() => {
    const baseMonday = getMondayIso(todayIso);
    return shiftIsoDate(baseMonday, weekOffset * 7);
  }, [todayIso, weekOffset]);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'declined'),
    [bookings],
  );

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = shiftIsoDate(weekStartIso, idx);
      const dayNum = Number(iso.slice(8, 10));
      const dayItems = activeBookings.filter((b) => b.session_date === iso);
      const hasPending = dayItems.some((b) => b.status === 'pending');
      return {
        iso,
        short: WEEKDAY_SHORT[idx] ?? 'Sen',
        dayNum,
        isToday: iso === todayIso,
        count: dayItems.length,
        hasPending,
      };
    });
  }, [weekStartIso, todayIso, activeBookings]);

  const monthHeading = useMemo(() => {
    const midIso = weekDays[3]?.iso ?? weekStartIso;
    const year = midIso.slice(0, 4);
    const monthIdx = Math.max(0, Math.min(11, Number(midIso.slice(5, 7)) - 1));
    return `${MONTH_NAMES[monthIdx]} ${year}`;
  }, [weekDays, weekStartIso]);

  const weekBookings = useMemo(() => {
    const start = weekDays[0]?.iso ?? weekStartIso;
    const end = weekDays[6]?.iso ?? shiftIsoDate(weekStartIso, 6);
    return activeBookings
      .filter((b) => b.session_date >= start && b.session_date <= end)
      .filter((b) => (!selectedDayIso ? true : b.session_date === selectedDayIso))
      .sort((a, b) => {
        if (a.session_date !== b.session_date) {
          return a.session_date.localeCompare(b.session_date);
        }
        return a.time_start.localeCompare(b.time_start);
      });
  }, [activeBookings, weekDays, weekStartIso, selectedDayIso]);

  const actionQueue = useMemo(() => {
    const pending = bookings
      .filter((b) => b.status === 'pending')
      .sort((a, b) => `${a.session_date}${a.time_start}`.localeCompare(`${b.session_date}${b.time_start}`));
    const upcomingConfirmed = bookings
      .filter((b) => b.status === 'confirmed' && b.session_date >= todayIso)
      .sort((a, b) => `${a.session_date}${a.time_start}`.localeCompare(`${b.session_date}${b.time_start}`));
    return [...pending, ...upcomingConfirmed].slice(0, 5);
  }, [bookings, todayIso]);

  const sevenDayTrend = useMemo(() => {
    const points = Array.from({ length: 7 }, (_, idx) => {
      const iso = shiftIsoDate(todayIso, idx - 3);
      const parsed = new Date(`${iso}T00:00:00Z`);
      const dayLabel = WEEKDAY_SUN_FIRST[parsed.getUTCDay()] ?? 'Sen';
      const count = activeBookings.filter((b) => b.session_date === iso).length;
      return {
        iso,
        dayLabel,
        dayNum: Number(iso.slice(8, 10)),
        count,
        isToday: iso === todayIso,
      };
    });
    const total = points.reduce((sum, pt) => sum + pt.count, 0);
    const maxCount = Math.max(1, ...points.map((pt) => pt.count));
    return { points, total, maxCount };
  }, [activeBookings, todayIso]);

  const focusedTrendPoint =
    sevenDayTrend.points.find((pt) => pt.iso === focusedTrendIso) ??
    sevenDayTrend.points[3] ??
    sevenDayTrend.points[0];

  const pulseCards: Array<{
    kind: 'pending' | 'today' | 'upcoming' | 'completed';
    label: string;
    helper: string;
    value: number;
    iconBg: string;
    iconInk: string;
    highlightBorder: boolean;
    filter: SessionFilterHint['filter'];
  }> = [
    {
      kind: 'pending',
      label: 'Menunggu',
      helper: stats.pending_count > 0 ? 'Perlu konfirmasi' : 'Antrean bersih',
      value: stats.pending_count,
      iconBg: '#FBF2DE',
      iconInk: '#7A5216',
      highlightBorder: stats.pending_count > 0,
      filter: 'pending',
    },
    {
      kind: 'today',
      label: 'Sesi Hari Ini',
      helper: 'Terkonfirmasi',
      value: stats.today_count,
      iconBg: '#E4F2EC',
      iconInk: '#234A42',
      highlightBorder: false,
      filter: 'confirmed',
    },
    {
      kind: 'upcoming',
      label: 'Terjadwal',
      helper: 'Aktif mendatang',
      value: stats.upcoming_count,
      iconBg: '#E6F2F4',
      iconInk: '#1B4F61',
      highlightBorder: false,
      filter: 'confirmed',
    },
    {
      kind: 'completed',
      label: 'Selesai',
      helper: 'Riwayat sesi',
      value: stats.completed_count,
      iconBg: '#EFF4F2',
      iconInk: '#4B5B58',
      highlightBorder: false,
      filter: 'completed',
    },
  ];

  const statusSummary =
    stats.pending_count > 0
      ? `${stats.pending_count} permintaan menunggu tanggapan dan ${stats.today_count} sesi terjadwal hari ini.`
      : stats.today_count > 0
        ? `Semua permintaan sudah ditanggapi. Kamu memiliki ${stats.today_count} sesi terjadwal hari ini.`
        : 'Antrean bersih dan jadwal praktikmu siap menerima sesi konseling baru.';

  return (
    <div className="flex w-full flex-col gap-5">
      <section
        className="relative overflow-hidden rounded-[20px] border border-[#D8E7E1] px-5 py-5 sm:px-7 sm:py-6"
        style={{
          background: 'linear-gradient(120deg, #E8F4EE 0%, #EDF6F2 55%, #D5EAE2 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#B9DCD2] opacity-45 blur-[50px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
            <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[16px] border border-[#D4E4DE] bg-white/85 p-1.5 sm:h-[74px] sm:w-[74px]">
              <img
                src={profile.avatar_url}
                alt={profile.display_name}
                width={64}
                height={64}
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-[20px] font-bold leading-[26px] tracking-[-0.02em] text-[#111817] sm:text-[24px] sm:leading-[30px]">
                  {greeting}, <span className="text-[#2F5952]">{profile.display_name}</span>
                </h1>
              </div>
              <p className="mt-1 text-[13.5px] leading-[20px] text-[#4E605C]">{statusSummary}</p>
              <p className="mt-1.5 font-uwind-mono text-[11.5px] font-semibold text-[#566562]">
                {profile.sipp_number} · {profile.availability.days.length} hari aktif ·{' '}
                {profile.availability.slots.length} slot/hari
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {stats.pending_count > 0 ? (
              <button
                type="button"
                onClick={() => onOpenSessions('pending')}
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#234A42]"
              >
                <span>Tinjau Permintaan</span>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 font-uwind-mono text-[11px] font-bold">
                  {stats.pending_count}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAvailability}
                className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-[12px] border border-[#CBE0D8] bg-white px-5 text-[13.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#F4F8F6]"
              >
                Atur Jadwal Praktik
              </button>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Ringkasan status sesi">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {pulseCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onOpenSessions(card.filter)}
              className={`group flex flex-col justify-between gap-3 rounded-[16px] border bg-white p-4 text-left transition-colors hover:border-[#BFD5CD] hover:bg-[#FAFDFC] ${
                card.highlightBorder ? 'border-[#E7CE97]' : 'border-[#E3ECEA]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#566562]">{card.label}</span>
                <span
                  style={{ backgroundColor: card.iconBg, color: card.iconInk }}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                >
                  <PulseIcon kind={card.kind} />
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="font-uwind-mono text-[28px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817]">
                  {card.value}
                </span>
                <span className="truncate text-[11.5px] font-medium text-[#566562]">
                  {card.helper}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
        <section
          aria-label="Agenda sesi pekan ini"
          className="rounded-[20px] border border-[#E3ECEA] bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div>
              <h2 className="text-[16px] font-bold leading-[22px] text-[#111817]">
                Agenda Pekan Ini
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#566562]">{monthHeading}</p>
            </div>

            <div className="flex items-center gap-1.5">
              {selectedDayIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  className="inline-flex h-9 items-center rounded-[10px] border border-[#DCE8E4] bg-[#F7FAF9] px-3 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1]"
                >
                  Semua pekan
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setWeekOffset(0);
                  setSelectedDayIso(null);
                }}
                disabled={weekOffset === 0 && !selectedDayIso}
                className="inline-flex h-9 items-center rounded-[10px] border border-[#DCE8E4] bg-white px-3 text-[12px] font-semibold text-[#2F5952] transition-colors hover:bg-[#F4F8F6] disabled:opacity-45"
              >
                Hari ini
              </button>
              <button
                type="button"
                aria-label="Pekan sebelumnya"
                onClick={() => {
                  setWeekOffset((prev) => prev - 1);
                  setSelectedDayIso(null);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E3ECEA] bg-white text-[#566562] transition-colors hover:bg-[#F4F8F6] hover:text-[#111817]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M15 6L9 12L15 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Pekan berikutnya"
                onClick={() => {
                  setWeekOffset((prev) => prev + 1);
                  setSelectedDayIso(null);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E3ECEA] bg-white text-[#566562] transition-colors hover:bg-[#F4F8F6] hover:text-[#111817]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M9 6L15 12L9 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 border-y border-[#EDF3F1] py-3">
            {weekDays.map((day) => {
              const isSelected = selectedDayIso === day.iso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${day.short} ${day.dayNum}, ${day.count} sesi`}
                  onClick={() =>
                    setSelectedDayIso((prev) => (prev === day.iso ? null : day.iso))
                  }
                  className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-[12px] border px-1 py-2 transition-colors ${
                    isSelected
                      ? 'border-[#2F5952] bg-[#EFF5F1]'
                      : day.isToday
                        ? 'border-[#CFE2DB] bg-[#F7FAF9] hover:bg-[#EFF5F1]'
                        : 'border-transparent hover:bg-[#F7FAF9]'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-[#566562]">{day.short}</span>
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-uwind-mono text-[13px] font-bold ${
                      isSelected || day.isToday
                        ? 'bg-[#2F5952] text-white'
                        : 'text-[#111817]'
                    }`}
                  >
                    {day.dayNum}
                  </span>
                  <span className="flex h-1.5 items-center gap-1" aria-hidden="true">
                    {day.count > 0 ? (
                      <>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            day.hasPending ? 'bg-[#C28A2E]' : 'bg-[#2F5952]'
                          }`}
                        />
                        {day.count > 1 && <span className="h-1.5 w-1.5 rounded-full bg-[#84B597]" />}
                      </>
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-transparent" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {weekBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-center">
              <p className="text-[14px] font-bold text-[#111817]">
                {selectedDayIso
                  ? 'Tidak ada sesi terjadwal di tanggal ini'
                  : 'Belum ada sesi terjadwal pada pekan ini'}
              </p>
              <p className="max-w-[340px] text-[12.5px] leading-[19px] text-[#566562]">
                {selectedDayIso
                  ? 'Pilih tanggal lain pada kalender pekan di atas atau tampilkan seluruh sesi pekan ini.'
                  : 'Pastikan hari praktik dan slot jam aktif agar klien dapat memilih jadwal konseling.'}
              </p>
              {selectedDayIso ? (
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  className="mt-1 inline-flex h-10 items-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1]"
                >
                  Tampilkan Semua Pekan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAvailability}
                  className="mt-1 inline-flex h-10 items-center rounded-[11px] border border-[#D4E4DE] bg-[#EFF5F1] px-4 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#E2EFE8]"
                >
                  Atur Jadwal Praktik
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-2.5">
              {weekBookings.map((booking) => {
                const status = getBookingStatusStyle(booking.status);
                const dayIdx = weekDays.findIndex((d) => d.iso === booking.session_date);
                const dayShort = dayIdx >= 0 ? weekDays[dayIdx]?.short : '';
                const dayNum = dayIdx >= 0 ? weekDays[dayIdx]?.dayNum : '';
                const avatarSrc = getClientAvatarUrl(booking.client_id || booking.client_name);

                return (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => onInspectBooking(booking.id)}
                    className="group flex w-full items-center gap-3.5 rounded-[14px] border border-[#E5EEEC] bg-white p-3 text-left transition-colors hover:border-[#BFD5CD] hover:bg-[#FAFDFC]"
                  >
                    <div
                      style={{ backgroundColor: status.tileBg, color: status.ink }}
                      className="flex w-[74px] shrink-0 flex-col items-center justify-center rounded-[11px] px-2 py-2 text-center"
                    >
                      <span className="text-[10.5px] font-semibold uppercase tracking-[0.03em]">
                        {dayShort} {dayNum}
                      </span>
                      <span className="mt-0.5 font-uwind-mono text-[13px] font-bold leading-none">
                        {booking.time_start}
                      </span>
                    </div>

                    <img
                      src={avatarSrc}
                      alt={booking.client_name}
                      width={36}
                      height={36}
                      className="hidden h-9 w-9 shrink-0 rounded-full border border-[#DCE8E4] bg-[#EFF5F1] object-cover sm:block"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[14px] font-bold text-[#111817] group-hover:text-[#2F5952]">
                          {booking.client_name}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#566562]">
                          <FormatMiniIcon format={booking.format} />
                          <span>{booking.format === 'video' ? 'Video' : 'Chat'}</span>
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#566562]">
                        {booking.client_note ||
                          `${booking.time_start} - ${booking.time_end} ${tzLabel} · ${booking.ref_code}`}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        style={{
                          backgroundColor: status.bg,
                          borderColor: status.border,
                          color: status.ink,
                        }}
                        className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: status.dot }}
                          className="h-1.5 w-1.5 rounded-full"
                        />
                        <span>{status.shortLabel}</span>
                      </span>
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                        className="hidden text-[#566562] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2F5952] sm:block"
                      >
                        <path
                          d="M9 6L15 12L9 18"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-5">
          <section
            aria-label="Antrean tanggapan dan sesi terdekat"
            className="rounded-[20px] border border-[#E3ECEA] bg-white p-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3.5">
              <div>
                <h2 className="text-[16px] font-bold leading-[22px] text-[#111817]">
                  Perlu Tanggapan &amp; Terdekat
                </h2>
                <p className="mt-0.5 text-[12px] text-[#566562]">
                  Konfirmasi cepat permintaan masuk atau buka ruang sesi
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenSessions('all')}
                className="shrink-0 text-[12.5px] font-semibold text-[#2F5952] hover:underline"
              >
                Lihat semua
              </button>
            </div>

            {actionQueue.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[#D4E4DE] bg-[#F7FAF9] px-4 py-6 text-center">
                <p className="text-[13.5px] font-semibold text-[#111817]">
                  Semua permintaan sudah ditanggapi
                </p>
                <p className="mt-1 text-[12px] text-[#566562]">
                  Jadwal baru dari klien akan muncul di sini dan dikirim ke emailmu.
                </p>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-[#EDF3F1]">
                {actionQueue.map((booking) => {
                  const isPending = booking.status === 'pending';
                  const busy = mutatingId === booking.id;
                  const avatarSrc = getClientAvatarUrl(booking.client_id || booking.client_name);

                  return (
                    <div
                      key={booking.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={avatarSrc}
                          alt={booking.client_name}
                          width={38}
                          height={38}
                          className="h-9 w-9 shrink-0 rounded-full border border-[#DCE8E4] bg-[#EFF5F1] object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => onInspectBooking(booking.id)}
                          className="min-w-0 text-left"
                        >
                          <p className="truncate text-[13.5px] font-bold text-[#111817] hover:text-[#2F5952]">
                            {booking.client_name}
                          </p>
                          <p className="truncate font-uwind-mono text-[11.5px] text-[#566562]">
                            {formatSlotShortDate(booking.session_date)} · {booking.time_start}{' '}
                            {tzLabel} · {booking.format === 'video' ? 'Video' : 'Chat'}
                          </p>
                        </button>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {isPending ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onQuickConfirm(booking)}
                            className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#2F5952] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#234A42] disabled:opacity-55"
                          >
                            {busy ? 'Memproses...' : 'Konfirmasi'}
                          </button>
                        ) : booking.meeting_link ? (
                          <a
                            href={booking.meeting_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#CBE0D8] bg-[#EFF5F1] px-3 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-[#E2EFE8]"
                          >
                            Buka Ruang
                          </a>
                        ) : null}

                        <button
                          type="button"
                          aria-label={`Lihat detail sesi ${booking.client_name}`}
                          onClick={() => onInspectBooking(booking.id)}
                          className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#E3ECEA] bg-white px-2.5 text-[12px] font-semibold text-[#4B5B58] transition-colors hover:bg-[#F4F8F6] hover:text-[#111817]"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section
            aria-label="Sebaran sesi 7 hari"
            className="rounded-[20px] border border-[#E3ECEA] bg-white p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#111817]">
                  Sebaran sesi 7 hari sekitar hari ini
                </h2>
                <p className="mt-0.5 text-[12px] text-[#566562]">
                  {focusedTrendPoint
                    ? `${focusedTrendPoint.dayLabel}, tgl ${focusedTrendPoint.dayNum}: ${focusedTrendPoint.count} sesi aktif`
                    : 'Klik hari untuk melihat jumlah sesi'}
                </p>
              </div>
              <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#EFF5F1] px-3 font-uwind-mono text-[12px] font-bold text-[#234A42]">
                {sevenDayTrend.total} sesi
              </span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {sevenDayTrend.points.map((pt) => {
                const selected = focusedTrendPoint?.iso === pt.iso;
                const heightPct =
                  pt.count === 0 ? 10 : Math.max(24, Math.round((pt.count / sevenDayTrend.maxCount) * 100));
                return (
                  <button
                    key={pt.iso}
                    type="button"
                    aria-label={`${pt.dayLabel} tanggal ${pt.dayNum}: ${pt.count} sesi`}
                    aria-pressed={selected}
                    onClick={() => setFocusedTrendIso(pt.iso)}
                    className={`flex flex-col items-center gap-1.5 rounded-[12px] p-1.5 transition-colors ${
                      selected ? 'bg-[#EFF5F1]' : 'hover:bg-[#F7FAF9]'
                    }`}
                  >
                    <span className="font-uwind-mono text-[11px] font-bold text-[#111817]">
                      {pt.count}
                    </span>
                    <div className="flex h-[68px] w-full items-end justify-center rounded-[8px] bg-[#F4F8F6] p-1">
                      <span
                        style={{ height: `${heightPct}%` }}
                        className={`block w-full max-w-[20px] rounded-[5px] transition-all duration-200 ${
                          pt.count === 0
                            ? 'bg-[#DCE8E4]'
                            : pt.isToday
                              ? 'bg-[#2F5952]'
                              : 'bg-[#84B597]'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[11px] ${
                        pt.isToday ? 'font-bold text-[#2F5952]' : 'font-medium text-[#566562]'
                      }`}
                    >
                      {pt.dayLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
