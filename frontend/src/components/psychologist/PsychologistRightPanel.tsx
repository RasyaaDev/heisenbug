import { useMemo } from 'react';
import type { CareBookingPsychologistDto, PsychologistProfileDto } from '../../types/api';
import { formatSlotShortDate } from '../../utils/careStorage';
import { getTodayIsoDate } from '../../utils/dashboardUtils';
import { shiftIsoDate } from '../../utils/kalenderStorage';
import { getClientAvatarUrl } from './psychologistHelpers';

interface PsychologistRightPanelProps {
  timezone: string;
  profile: PsychologistProfileDto;
  bookings: CareBookingPsychologistDto[];
  mutatingId: string | null;
  togglingAccepting: boolean;
  onToggleAccepting: (next: boolean) => void;
  onQuickConfirm: (booking: CareBookingPsychologistDto) => void;
  onInspectBooking: (bookingId: string) => void;
  onOpenSessions: () => void;
  onOpenAccountModal: () => void;
}

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export function PsychologistRightPanel({
  timezone,
  profile,
  bookings,
  mutatingId,
  togglingAccepting,
  onToggleAccepting,
  onQuickConfirm,
  onInspectBooking,
  onOpenSessions,
  onOpenAccountModal,
}: PsychologistRightPanelProps) {
  const todayIso = useMemo(() => getTodayIsoDate(timezone), [timezone]);

  const recentQueue = useMemo(() => {
    const pending = bookings.filter((b) => b.status === 'pending');
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    return [...pending, ...confirmed].slice(0, 4);
  }, [bookings]);

  const chartWindow = useMemo(() => {
    const points = Array.from({ length: 7 }, (_, idx) => {
      const offset = idx - 3;
      const iso = shiftIsoDate(todayIso, offset);
      const parsed = new Date(`${iso}T00:00:00Z`);
      const dayLabel = WEEKDAY_LABELS[parsed.getUTCDay()] ?? 'Sen';
      const count = bookings.filter(
        (b) => b.session_date === iso && b.status !== 'cancelled' && b.status !== 'declined',
      ).length;
      return {
        iso,
        dayLabel,
        dayNum: Number(iso.slice(8, 10)),
        count,
        isToday: iso === todayIso,
      };
    });
    const total = points.reduce((sum, p) => sum + p.count, 0);
    const maxCount = Math.max(2, ...points.map((p) => p.count));
    return { points, total, maxCount };
  }, [bookings, todayIso]);

  const svgCoords = useMemo(() => {
    const w = 240;
    const h = 76;
    const padX = 12;
    const padY = 12;
    return chartWindow.points.map((pt, idx) => {
      const x = padX + (idx / 6) * (w - padX * 2);
      const ratio = pt.count / chartWindow.maxCount;
      const y = h - padY - ratio * (h - padY * 2);
      return { x, y, ...pt };
    });
  }, [chartWindow]);

  const curvePath = useMemo(() => {
    if (svgCoords.length === 0) return '';
    let d = `M ${svgCoords[0]!.x.toFixed(1)} ${svgCoords[0]!.y.toFixed(1)}`;
    for (let i = 0; i < svgCoords.length - 1; i++) {
      const p0 = svgCoords[i]!;
      const p1 = svgCoords[i + 1]!;
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  }, [svgCoords]);

  const todayCoord = svgCoords[3];

  return (
    <aside
      aria-label="Profil dan ringkasan klien"
      className="flex w-full shrink-0 flex-col gap-5 rounded-[24px] border border-[#E2E8EE] bg-white p-5 xl:sticky xl:top-4 xl:w-[310px]"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-bold text-[#0F1B26]">Profil Saya</h2>
          <button
            type="button"
            aria-label="Pengaturan akun dan kata sandi"
            onClick={onOpenAccountModal}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#566778] transition-colors hover:bg-[#F1F5F8] hover:text-[#0F1B26]"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path
                d="M19.4 15A1.65 1.65 0 0 0 19.73 16.82L19.79 16.88A2 2 0 1 1 16.96 19.71L16.9 19.65A1.65 1.65 0 0 0 15.08 19.32A1.65 1.65 0 0 0 14.08 20.83V21A2 2 0 1 1 10.08 21V20.91A1.65 1.65 0 0 0 9 19.4A1.65 1.65 0 0 0 7.18 19.73L7.12 19.79A2 2 0 1 1 4.29 16.96L4.35 16.9A1.65 1.65 0 0 0 4.68 15.08A1.65 1.65 0 0 0 3.17 14.08H3A2 2 0 1 1 3 10.08H3.09A1.65 1.65 0 0 0 4.6 9A1.65 1.65 0 0 0 4.27 7.18L4.21 7.12A2 2 0 1 1 7.04 4.29L7.1 4.35A1.65 1.65 0 0 0 8.92 4.68H9A1.65 1.65 0 0 0 10 3.17V3A2 2 0 1 1 14 3V3.09A1.65 1.65 0 0 0 15 4.6A1.65 1.65 0 0 0 16.82 4.27L16.88 4.21A2 2 0 1 1 19.71 7.04L19.65 7.1A1.65 1.65 0 0 0 19.32 8.92V9A1.65 1.65 0 0 0 20.83 10H21A2 2 0 1 1 21 14H20.91A1.65 1.65 0 0 0 19.4 15Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </button>
        </div>

        <div className="mt-3 flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#2A4B6C] bg-[#EAF1F7] p-1.5">
            <img
              src={profile.avatar_url}
              alt={profile.display_name}
              className="h-full w-full object-contain"
            />
          </div>
          <p className="mt-3 text-[15px] font-bold text-[#0F1B26]">{profile.display_name}</p>
          <p className="mt-0.5 font-uwind-mono text-[11px] font-medium text-[#566778]">
            {profile.sipp_number}
          </p>

          <button
            type="button"
            role="switch"
            aria-checked={profile.is_accepting_bookings}
            disabled={togglingAccepting}
            onClick={() => onToggleAccepting(!profile.is_accepting_bookings)}
            className={`mt-3 inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12px] font-semibold transition-colors disabled:opacity-55 ${
              profile.is_accepting_bookings
                ? 'border-[#B9DCD0] bg-[#E8F5EF] text-[#1D5A44] hover:bg-[#DCF0E7]'
                : 'border-[#CBD5DF] bg-[#F1F5F8] text-[#566778] hover:bg-[#E7EEF4]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                profile.is_accepting_bookings ? 'bg-[#247A5B]' : 'bg-[#94A3B8]'
              }`}
            />
            <span>
              {profile.is_accepting_bookings ? 'Menerima Booking' : 'Booking Dijeda'}
            </span>
          </button>
        </div>
      </div>

      <div className="border-t border-[#EDF1F5] pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-[#0F1B26]">Antrean &amp; Klien</h2>
          <button
            type="button"
            onClick={onOpenSessions}
            className="text-[12px] font-semibold text-[#2A4B6C] hover:underline"
          >
            Lihat semua
          </button>
        </div>

        {recentQueue.length === 0 ? (
          <p className="mt-3 rounded-[12px] bg-[#F6F8FA] px-3 py-4 text-center text-[12.5px] text-[#566778]">
            Belum ada antrean atau sesi aktif.
          </p>
        ) : (
          <div className="mt-2.5 flex flex-col divide-y divide-[#EDF1F5]">
            {recentQueue.map((booking) => {
              const busy = mutatingId === booking.id;
              const isPending = booking.status === 'pending';
              const avatarSrc = getClientAvatarUrl(booking.client_id || booking.client_name);

              return (
                <div key={booking.id} className="flex items-center gap-2.5 py-2.5">
                  <img
                    src={avatarSrc}
                    alt={booking.client_name}
                    className="h-9 w-9 shrink-0 rounded-full border border-[#E2E8EE] bg-[#F1F5F8] object-cover"
                  />

                  <button
                    type="button"
                    onClick={() => onInspectBooking(booking.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[13px] font-bold text-[#0F1B26] hover:text-[#2A4B6C]">
                      {booking.client_name}
                    </p>
                    <p className="truncate font-uwind-mono text-[11px] text-[#566778]">
                      {formatSlotShortDate(booking.session_date)} · {booking.time_start}
                    </p>
                  </button>

                  {isPending ? (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Terima sesi ${booking.client_name}`}
                      onClick={() => onQuickConfirm(booking)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#EAF1F7] text-[#2A4B6C] transition-colors hover:bg-[#2A4B6C] hover:text-white disabled:opacity-50"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M5 12.5L9.5 17L19 7.5"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Buka detail ${booking.client_name}`}
                      onClick={() => onInspectBooking(booking.id)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[#566778] transition-colors hover:bg-[#F1F5F8] hover:text-[#0F1B26]"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M9 6L15 12L9 18"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenSessions}
        className="flex flex-col rounded-[20px] p-4 text-left text-white shadow-[0_12px_26px_rgba(31,57,84,0.22)] transition-transform duration-150 hover:-translate-y-0.5"
        style={{
          background: 'linear-gradient(140deg, #2A4B6C 0%, #1F3954 100%)',
        }}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-[#DCE6F0]">Aktivitas 7 Hari</span>
          <span className="font-uwind-mono text-[15px] font-bold text-white">
            {chartWindow.total} Sesi
          </span>
        </div>

        <svg
          viewBox="0 0 240 76"
          className="mt-2 h-[72px] w-full overflow-visible"
          aria-hidden="true"
        >
          {todayCoord && (
            <rect
              x={todayCoord.x - 14}
              y={4}
              width={28}
              height={68}
              rx={10}
              fill="rgba(255,255,255,0.12)"
            />
          )}
          <path
            d={curvePath}
            fill="none"
            stroke="#F28F79"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {todayCoord && (
            <circle
              cx={todayCoord.x}
              cy={todayCoord.y}
              r={4.5}
              fill="#FFFFFF"
              stroke="#B83D2B"
              strokeWidth="2.5"
            />
          )}
        </svg>

        <div className="mt-1 grid w-full grid-cols-7 text-center">
          {chartWindow.points.map((pt) => (
            <div key={pt.iso} className="flex flex-col items-center">
              <span
                className={`text-[10px] ${
                  pt.isToday ? 'font-bold text-white' : 'text-[#BFD0E0]'
                }`}
              >
                {pt.dayLabel}
              </span>
            </div>
          ))}
        </div>
      </button>
    </aside>
  );
}
