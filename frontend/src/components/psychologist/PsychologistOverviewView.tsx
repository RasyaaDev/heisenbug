import { useMemo, useState } from 'react';
import type {
  CareBookingPsychologistDto,
  PsychologistDashboardStats,
  PsychologistProfileDto,
} from '../../types/api';
import { getTodayIsoDate } from '../../utils/dashboardUtils';
import { shiftIsoDate } from '../../utils/kalenderStorage';
import { getClientAvatarUrl } from './psychologistHelpers';
import type { SessionFilterHint } from './PsychologistSessionsView';

interface PsychologistOverviewViewProps {
  greeting: string;
  timezone: string;
  profile: PsychologistProfileDto;
  stats: PsychologistDashboardStats;
  bookings: CareBookingPsychologistDto[];
  onInspectBooking: (bookingId: string) => void;
  onOpenSessions: (filter?: SessionFilterHint['filter']) => void;
  onOpenAvailability: () => void;
}

const WEEKDAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;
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
  const day = parsed.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  return shiftIsoDate(isoDate, diffToMon);
}

function ReportTileIcon({ kind }: { kind: 'pending' | 'today' | 'upcoming' | 'completed' }) {
  switch (kind) {
    case 'pending':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 7.5V12L15 14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'upcoming':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8 3.2V6.5M16 3.2V6.5M3.5 10H20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'completed':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8.5 12.2L11 14.7L15.8 9.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

function FormatMiniIcon({ format }: { format: 'video' | 'chat' }) {
  if (format === 'video') {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="6.5" width="13" height="11" rx="2.5" stroke="currentColor" strokeWidth="2" />
        <path d="M16 10.2L21 7.5V16.5L16 13.8V10.2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4H16.5A2.5 2.5 0 0 1 19 6.5V13.5A2.5 2.5 0 0 1 16.5 16H10L6 19.5V16H7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getTimelinePillPalette(status: CareBookingPsychologistDto['status']): {
  bg: string;
  ink: string;
  label: string;
} {
  switch (status) {
    case 'pending':
      return { bg: '#B83D2B', ink: '#FFFFFF', label: 'Menunggu' };
    case 'confirmed':
      return { bg: '#2A4B6C', ink: '#FFFFFF', label: 'Terkonfirmasi' };
    case 'completed':
      return { bg: '#288276', ink: '#FFFFFF', label: 'Selesai' };
    default:
      return { bg: '#566778', ink: '#FFFFFF', label: 'Ditutup' };
  }
}

export function PsychologistOverviewView({
  greeting,
  timezone,
  profile,
  stats,
  bookings,
  onInspectBooking,
  onOpenSessions,
  onOpenAvailability,
}: PsychologistOverviewViewProps) {
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);
  const [weekOffset, setWeekOffset] = useState(0);

  const weekStartIso = useMemo(() => {
    const baseMonday = getMondayIso(todayIso);
    return shiftIsoDate(baseMonday, weekOffset * 7);
  }, [todayIso, weekOffset]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = shiftIsoDate(weekStartIso, idx);
      const dayNum = Number(iso.slice(8, 10));
      return {
        iso,
        short: WEEKDAY_SHORT[idx] ?? 'Sen',
        dayNum,
        isToday: iso === todayIso,
      };
    });
  }, [weekStartIso, todayIso]);

  const monthHeading = useMemo(() => {
    const midIso = weekDays[3]?.iso ?? weekStartIso;
    const year = midIso.slice(0, 4);
    const monthIdx = Math.max(0, Math.min(11, Number(midIso.slice(5, 7)) - 1));
    return `${MONTH_NAMES[monthIdx]} ${year}`;
  }, [weekDays, weekStartIso]);

  const weekBookings = useMemo(() => {
    const start = weekDays[0]?.iso ?? weekStartIso;
    const end = weekDays[6]?.iso ?? shiftIsoDate(weekStartIso, 6);
    return bookings
      .filter((b) => b.status !== 'cancelled' && b.status !== 'declined')
      .filter((b) => b.session_date >= start && b.session_date <= end)
      .sort((a, b) => {
        if (a.session_date !== b.session_date) {
          return a.session_date.localeCompare(b.session_date);
        }
        return a.time_start.localeCompare(b.time_start);
      });
  }, [bookings, weekDays, weekStartIso]);

  const reportCards: Array<{
    kind: 'pending' | 'today' | 'upcoming' | 'completed';
    label: string;
    value: number;
    tileBg: string;
    filter: SessionFilterHint['filter'];
  }> = [
    {
      kind: 'pending',
      label: 'Menunggu',
      value: stats.pending_count,
      tileBg: '#2A4B6C',
      filter: 'pending',
    },
    {
      kind: 'today',
      label: 'Hari Ini',
      value: stats.today_count,
      tileBg: '#288276',
      filter: 'confirmed',
    },
    {
      kind: 'upcoming',
      label: 'Terjadwal',
      value: stats.upcoming_count,
      tileBg: '#B83D2B',
      filter: 'confirmed',
    },
    {
      kind: 'completed',
      label: 'Selesai',
      value: stats.completed_count,
      tileBg: '#4B63A6',
      filter: 'completed',
    },
  ];

  const statusLine =
    stats.pending_count > 0
      ? `${stats.pending_count} permintaan menunggu · ${stats.today_count} sesi hari ini`
      : stats.today_count > 0
        ? `${stats.today_count} sesi siap berlangsung hari ini`
        : 'Antrean bersih · Siap menerima jadwal baru';

  return (
    <div className="flex w-full flex-col gap-5">
      <section
        className="relative overflow-hidden rounded-[20px] px-5 py-5 text-white sm:px-7"
        style={{
          background: 'linear-gradient(125deg, #2A4B6C 0%, #355C82 65%, #3E6B96 100%)',
        }}
      >
        <svg
          aria-hidden="true"
          width="112"
          height="112"
          viewBox="0 0 112 112"
          fill="none"
          className="pointer-events-none absolute -bottom-6 -right-4 opacity-20"
        >
          <circle cx="56" cy="56" r="40" stroke="white" strokeWidth="16" strokeDasharray="175 80" />
        </svg>

        <div className="relative z-10 flex items-center gap-4 sm:gap-5">
          <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-[18px] bg-white/14 p-1.5 sm:h-[88px] sm:w-[88px]">
            <img
              src={profile.avatar_url}
              alt={profile.display_name}
              className="h-full w-full object-contain"
            />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-[19px] font-bold leading-[25px] tracking-[-0.015em] text-white sm:text-[22px] sm:leading-[28px]">
              {greeting}, {profile.display_name}
            </h2>
            <p className="mt-1 text-[13.5px] font-medium text-[#DCE6F0]">{statusLine}</p>
          </div>
        </div>
      </section>

      <section aria-label="Laporan sesi">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[#0F1B26]">Laporan</h2>
          <button
            type="button"
            onClick={() => onOpenSessions('all')}
            className="text-[12.5px] font-semibold text-[#2A4B6C] hover:underline"
          >
            Semua sesi
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {reportCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onOpenSessions(card.filter)}
              className="group flex flex-col items-center justify-center gap-2.5 rounded-[18px] border border-[#E2E8EE] bg-white px-3 py-4 text-center transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B9C7D6] hover:shadow-[0_8px_20px_rgba(15,27,38,0.06)]"
            >
              <span
                style={{ backgroundColor: card.tileBg }}
                className="inline-flex h-11 w-11 items-center justify-center rounded-[13px] text-white shadow-xs"
              >
                <ReportTileIcon kind={card.kind} />
              </span>
              <span className="text-[12px] font-semibold text-[#566778]">{card.label}</span>
              <span className="font-uwind-mono text-[22px] font-bold leading-[26px] text-[#0F1B26]">
                {card.value}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={onOpenAvailability}
            className="col-span-2 flex flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-[#B9C7D6] bg-white/75 px-3 py-4 text-center text-[#2A4B6C] transition-colors hover:border-[#2A4B6C] hover:bg-white sm:col-span-1"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-[13px] bg-[#EAF1F7] text-[#2A4B6C]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
              </svg>
            </span>
            <span className="text-[12px] font-semibold text-[#1E3A56]">Atur Slot</span>
          </button>
        </div>
      </section>

      <section
        aria-label="Kalender jadwal sesi mingguan"
        className="rounded-[20px] border border-[#E2E8EE] bg-white p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Pekan sebelumnya"
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#566778] transition-colors hover:bg-[#F1F5F8] hover:text-[#0F1B26]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Pekan berikutnya"
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#566778] transition-colors hover:bg-[#F1F5F8] hover:text-[#0F1B26]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <h2 className="text-[14.5px] font-bold text-[#0F1B26]">{monthHeading}</h2>

          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            disabled={weekOffset === 0}
            className="inline-flex h-8 items-center rounded-[8px] border border-[#E2E8EE] px-2.5 text-[12px] font-semibold text-[#2A4B6C] transition-colors hover:bg-[#EAF1F7] disabled:opacity-45"
          >
            Hari ini
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 border-b border-[#EDF1F5] pb-3 text-center">
          {weekDays.map((day) => (
            <div key={day.iso} className="flex flex-col items-center gap-1">
              <span className="text-[11px] font-medium text-[#566778]">{day.short}</span>
              <span
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-uwind-mono text-[12.5px] font-bold ${
                  day.isToday
                    ? 'bg-[#2A4B6C] text-white'
                    : 'text-[#0F1B26]'
                }`}
              >
                {day.dayNum}
              </span>
            </div>
          ))}
        </div>

        {weekBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <p className="text-[13.5px] font-semibold text-[#0F1B26]">
              Belum ada sesi terjadwal pada pekan ini
            </p>
            <button
              type="button"
              onClick={onOpenAvailability}
              className="inline-flex h-9 items-center rounded-[10px] bg-[#EAF1F7] px-3.5 text-[12.5px] font-semibold text-[#1E3A56] transition-colors hover:bg-[#DCE7F2]"
            >
              Atur jadwal praktik
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-2.5">
            {weekBookings.map((booking) => {
              const pill = getTimelinePillPalette(booking.status);
              const dayIdx = weekDays.findIndex((d) => d.iso === booking.session_date);
              const dayShort = dayIdx >= 0 ? weekDays[dayIdx]?.short : '';
              const dayNum = dayIdx >= 0 ? weekDays[dayIdx]?.dayNum : '';
              const avatarSrc = getClientAvatarUrl(booking.client_id || booking.client_name);

              return (
                <button
                  key={booking.id}
                  type="button"
                  onClick={() => onInspectBooking(booking.id)}
                  style={{ backgroundColor: pill.bg, color: pill.ink }}
                  className="group flex w-full items-center justify-between gap-3 rounded-full px-3.5 py-2 text-left shadow-xs transition-transform duration-150 hover:scale-[1.01]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={avatarSrc}
                      alt={booking.client_name}
                      className="h-7 w-7 shrink-0 rounded-full border border-white/60 bg-white object-cover"
                    />
                    <span className="truncate text-[13px] font-bold">{booking.client_name}</span>
                    <span className="hidden items-center gap-1 rounded-full bg-white/18 px-2 py-0.5 text-[11px] font-semibold sm:inline-flex">
                      <FormatMiniIcon format={booking.format} />
                      <span>{pill.label}</span>
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 font-uwind-mono text-[11.5px] font-semibold text-white/95">
                    <span>
                      {dayShort} {dayNum}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{booking.time_start}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
