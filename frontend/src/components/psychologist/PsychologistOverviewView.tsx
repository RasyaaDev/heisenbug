import { useEffect, useMemo, useState } from 'react';
import type {
  CareBookingPsychologistDto,
  PsychologistDashboardStats,
  PsychologistProfileDto,
} from '../../types/api';
import { formatSlotShortDate } from '../../utils/careStorage';
import { formatFullIndonesianDate } from '../../utils/dashboardUtils';
import {
  buildMonthGridDates,
  formatDdMm,
  formatDdMmYyyy,
  formatMonthYearId,
  getFullDayNameId,
  getIsoWeekday,
  getShortDayNameId,
  getWeekDates,
  hhmmToMinutes,
  parseIsoDateUtc,
  shiftIsoDate,
} from '../../utils/kalenderStorage';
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

type OverviewCalendarMode = 'month' | 'week';

const WEEKDAY_FULL = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;
const WEEKDAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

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
          <path
            d="M4.5 8L12 13L19.5 8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'today':
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <path
            d="M12 7.5V12L15 14"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'upcoming':
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
          <path
            d="M8 3.2V6.5M16 3.2V6.5M3.5 10H20.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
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
  const initialDate = parseIsoDateUtc(todayIso);

  const [calendarMode, setCalendarMode] = useState<OverviewCalendarMode>('month');
  const [displayYear, setDisplayYear] = useState<number>(() => initialDate.getUTCFullYear());
  const [displayMonth, setDisplayMonth] = useState<number>(() => initialDate.getUTCMonth());
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

  useEffect(() => {
    const dt = parseIsoDateUtc(todayIso);
    setDisplayYear(dt.getUTCFullYear());
    setDisplayMonth(dt.getUTCMonth());
    setSelectedDateIso(todayIso);
  }, [todayIso]);

  const practiceDaySet = useMemo(
    () => new Set(profile.availability.days),
    [profile.availability.days],
  );

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'declined'),
    [bookings],
  );

  const bookingsByDate = useMemo(() => {
    const grouped = new Map<string, CareBookingPsychologistDto[]>();
    for (const item of activeBookings) {
      const list = grouped.get(item.session_date);
      if (list) {
        list.push(item);
      } else {
        grouped.set(item.session_date, [item]);
      }
    }
    for (const list of grouped.values()) {
      list.sort((a, b) => hhmmToMinutes(a.time_start) - hhmmToMinutes(b.time_start));
    }
    return grouped;
  }, [activeBookings]);

  const monthGridDates = useMemo(
    () => buildMonthGridDates(displayYear, displayMonth),
    [displayYear, displayMonth],
  );

  const weekDates = useMemo(() => getWeekDates(selectedDateIso), [selectedDateIso]);

  const selectedDayBookings = useMemo(
    () => bookingsByDate.get(selectedDateIso) ?? [],
    [bookingsByDate, selectedDateIso],
  );

  const actionQueue = useMemo(() => {
    const pending = bookings
      .filter((b) => b.status === 'pending')
      .sort((a, b) =>
        `${a.session_date}${a.time_start}`.localeCompare(`${b.session_date}${b.time_start}`),
      );
    const upcomingConfirmed = bookings
      .filter((b) => b.status === 'confirmed' && b.session_date >= todayIso)
      .sort((a, b) =>
        `${a.session_date}${a.time_start}`.localeCompare(`${b.session_date}${b.time_start}`),
      );
    return [...pending, ...upcomingConfirmed].slice(0, 6);
  }, [bookings, todayIso]);

  const todayWeekdayIdx = getIsoWeekday(todayIso) - 1;
  const todayUtc = parseIsoDateUtc(todayIso);
  const isAtToday =
    selectedDateIso === todayIso &&
    displayYear === todayUtc.getUTCFullYear() &&
    displayMonth === todayUtc.getUTCMonth();

  function handleSelectDate(iso: string) {
    setSelectedDateIso(iso);
    const dt = parseIsoDateUtc(iso);
    setDisplayYear(dt.getUTCFullYear());
    setDisplayMonth(dt.getUTCMonth());
  }

  function handleShiftMonth(delta: number) {
    const next = new Date(Date.UTC(displayYear, displayMonth + delta, 1));
    setDisplayYear(next.getUTCFullYear());
    setDisplayMonth(next.getUTCMonth());
  }

  function handleShiftWeek(deltaWeeks: number) {
    const nextIso = shiftIsoDate(selectedDateIso, deltaWeeks * 7);
    handleSelectDate(nextIso);
  }

  function handleJumpToday() {
    handleSelectDate(todayIso);
  }

  const calendarHeading =
    calendarMode === 'month'
      ? formatMonthYearId(displayYear, displayMonth)
      : `${formatDdMm(weekDates[0] ?? todayIso)} - ${formatDdMmYyyy(weekDates[6] ?? todayIso)}`;

  const selectedDateIsPracticeDay = practiceDaySet.has(getIsoWeekday(selectedDateIso));

  const pulseCards: Array<{
    kind: 'pending' | 'today' | 'upcoming' | 'completed';
    label: string;
    value: number;
    iconBg: string;
    iconInk: string;
    highlightBorder: boolean;
    filter: SessionFilterHint['filter'];
  }> = [
    {
      kind: 'pending',
      label: 'Menunggu',
      value: stats.pending_count,
      iconBg: '#FBF2DE',
      iconInk: '#7A5216',
      highlightBorder: stats.pending_count > 0,
      filter: 'pending',
    },
    {
      kind: 'today',
      label: 'Hari Ini',
      value: stats.today_count,
      iconBg: '#E4F2EC',
      iconInk: '#234A42',
      highlightBorder: false,
      filter: 'confirmed',
    },
    {
      kind: 'upcoming',
      label: 'Terjadwal',
      value: stats.upcoming_count,
      iconBg: '#E6F2F4',
      iconInk: '#1B4F61',
      highlightBorder: false,
      filter: 'confirmed',
    },
    {
      kind: 'completed',
      label: 'Selesai',
      value: stats.completed_count,
      iconBg: '#EFF4F2',
      iconInk: '#4B5B58',
      highlightBorder: false,
      filter: 'completed',
    },
  ];

  return (
    <div className="flex w-full flex-col gap-5">
      <section
        className="relative overflow-hidden rounded-[20px] border border-[#D8E7E1] px-5 py-4 sm:px-6 sm:py-5"
        style={{
          background: 'linear-gradient(120deg, #E8F4EE 0%, #EDF6F2 55%, #D5EAE2 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#B9DCD2] opacity-40 blur-[48px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-3.5 md:flex-row md:items-center">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-[14px] border border-[#D4E4DE] bg-white/85 p-1 sm:h-[62px] sm:w-[62px]">
              <img
                src={profile.avatar_url}
                alt={profile.display_name}
                width={56}
                height={56}
                className="h-full w-full object-contain"
              />
            </div>

            <h1 className="min-w-0 break-words text-[20px] font-bold leading-[26px] tracking-[-0.02em] text-[#111817] sm:text-[23px] sm:leading-[29px]">
              {greeting}, <span className="text-[#2F5952]">{profile.display_name}</span>
            </h1>
          </div>

          <div className="flex shrink-0 items-center">
            {stats.pending_count > 0 ? (
              <button
                type="button"
                onClick={() => onOpenSessions('pending')}
                className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[11px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#234A42] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
              >
                Tinjau Permintaan
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAvailability}
                className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[11px] border border-[#CBE0D8] bg-white px-5 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#F4F8F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
              >
                Atur Jadwal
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
              className={`group flex flex-col justify-between gap-2.5 rounded-[16px] border bg-white p-4 text-left transition-colors hover:border-[#BFD5CD] hover:bg-[#FAFDFC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30 ${
                card.highlightBorder ? 'border-[#E7CE97]' : 'border-[#E3ECEA]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#566562]">{card.label}</span>
                <span
                  style={{ backgroundColor: card.iconBg, color: card.iconInk }}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                >
                  <PulseIcon kind={card.kind} />
                </span>
              </div>

              <span className="font-uwind-mono text-[28px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817]">
                {card.value}
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_324px]">
        <section
          aria-label="Kalender praktik psikolog"
          className="rounded-[20px] border border-[#E3ECEA] bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label={calendarMode === 'month' ? 'Bulan sebelumnya' : 'Pekan sebelumnya'}
                onClick={() =>
                  calendarMode === 'month' ? handleShiftMonth(-1) : handleShiftWeek(-1)
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] bg-white text-[15px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
              >
                &lsaquo;
              </button>
              <h2 className="min-w-[136px] text-center text-[16.5px] font-bold tracking-[-0.01em] text-[#111817] sm:text-[18px]">
                {calendarHeading}
              </h2>
              <button
                type="button"
                aria-label={calendarMode === 'month' ? 'Bulan berikutnya' : 'Pekan berikutnya'}
                onClick={() =>
                  calendarMode === 'month' ? handleShiftMonth(1) : handleShiftWeek(1)
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] bg-white text-[15px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
              >
                &rsaquo;
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                disabled={isAtToday}
                className="ml-0.5 inline-flex h-8 items-center rounded-[8px] border border-[#DCE8E4] bg-white px-3 text-[12px] font-semibold text-[#2F5952] transition-colors hover:bg-[#EFF5F1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30 disabled:opacity-45"
              >
                Hari Ini
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Mode tampilan kalender"
              className="inline-flex h-9 items-center rounded-[9px] bg-[#EEF4F2] p-1"
            >
              {(
                [
                  { id: 'month', label: 'Bulan' },
                  { id: 'week', label: 'Minggu' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={calendarMode === tab.id}
                  onClick={() => setCalendarMode(tab.id)}
                  className={`inline-flex h-7 items-center rounded-[7px] px-3 text-[12px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30 ${
                    calendarMode === tab.id
                      ? 'bg-white text-[#111817] shadow-xs'
                      : 'text-[#566562] hover:text-[#111817]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {calendarMode === 'month' ? (
            <div>
              <div className="grid grid-cols-7 gap-1 pb-2 text-center sm:gap-2">
                {WEEKDAY_FULL.map((fullDay, idx) => (
                  <span
                    key={fullDay}
                    className={`text-[11.5px] font-semibold ${
                      idx === todayWeekdayIdx ? 'text-[#111817]' : 'text-[#5E6E6B]'
                    }`}
                  >
                    <span className="hidden md:inline">{fullDay}</span>
                    <span className="md:hidden">{WEEKDAY_SHORT[idx]}</span>
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {monthGridDates.map((iso) => {
                  const dt = parseIsoDateUtc(iso);
                  const inMonth = dt.getUTCMonth() === displayMonth;
                  const isToday = iso === todayIso;
                  const isSelected = iso === selectedDateIso;
                  const dayNum = dt.getUTCDate();
                  const isOffDay = !practiceDaySet.has(getIsoWeekday(iso));
                  const dayItems = bookingsByDate.get(iso) ?? [];
                  const dateTag = inMonth
                    ? String(dayNum)
                    : `${dayNum} ${SHORT_MONTHS[dt.getUTCMonth()] ?? ''}`;

                  return (
                    <div
                      key={iso}
                      data-day-cell={iso}
                      onClick={() => handleSelectDate(iso)}
                      className={`flex min-h-[50px] min-w-0 cursor-pointer flex-col items-center justify-between rounded-[9px] border px-1 py-1.5 transition-colors sm:min-h-[86px] sm:items-start sm:justify-start sm:p-2 xl:min-h-[94px] ${
                        isSelected
                          ? 'border-[#2F5952] bg-white ring-2 ring-[#2F5952]/20'
                          : isToday
                            ? 'border-[#2F5952] bg-[#F2F8F5]'
                            : isOffDay && inMonth
                              ? 'border-[#EDF3F1] bg-[#F7FAF9] hover:border-[#CBE0D8] hover:bg-white'
                              : 'border-[#E6EFEC] bg-[#FAFDFC] hover:border-[#CBE0D8] hover:bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        aria-current={isToday ? 'date' : undefined}
                        aria-pressed={isSelected}
                        aria-label={`${formatFullIndonesianDate(iso)}, ${dayItems.length} sesi`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectDate(iso);
                        }}
                        className="text-left tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                      >
                        {isToday ? (
                          <span className="inline-flex items-center rounded-[6px] bg-[#2F5952] px-1.5 py-0.5 text-[11px] font-bold text-white">
                            {dayNum}
                            <span className="hidden 2xl:inline">&nbsp;· Hari Ini</span>
                          </span>
                        ) : (
                          <span
                            className={`text-[12px] font-bold sm:text-[12.5px] ${
                              inMonth ? 'text-[#111817]' : 'text-[#8FA09D]'
                            }`}
                          >
                            {inMonth ? (
                              dayNum
                            ) : (
                              <>
                                <span className="sm:hidden">{dayNum}</span>
                                <span className="hidden sm:inline">{dateTag}</span>
                              </>
                            )}
                          </span>
                        )}
                      </button>

                      <div className="mt-1 flex items-center justify-center gap-1 sm:hidden">
                        {dayItems.slice(0, 3).map((item) => {
                          const st = getBookingStatusStyle(item.status);
                          return (
                            <span
                              key={item.id}
                              aria-hidden="true"
                              style={{ backgroundColor: st.dot }}
                              className="h-1.5 w-1.5 rounded-full"
                            />
                          );
                        })}
                        {dayItems.length === 0 && (
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-transparent" />
                        )}
                      </div>

                      <div className="mt-1.5 hidden w-full flex-col gap-1 sm:flex">
                        {dayItems.slice(0, 2).map((item) => {
                          const st = getBookingStatusStyle(item.status);
                          const firstName = item.client_name.split(' ')[0] ?? item.client_name;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              title={`${item.time_start} · ${item.client_name} · ${st.shortLabel}`}
                              aria-label={`Buka sesi ${item.client_name} pukul ${item.time_start} ${tzLabel}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectBooking(item.id);
                              }}
                              style={{
                                backgroundColor: st.bg,
                                color: st.ink,
                                borderLeftColor: st.dot,
                              }}
                              className="block w-full truncate rounded-[6px] border-l-[2.5px] px-1.5 py-0.5 text-left text-[10.5px] font-semibold leading-[15px] transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                            >
                              <span className="font-uwind-mono">{item.time_start}</span> {firstName}
                            </button>
                          );
                        })}
                        {dayItems.length > 2 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectDate(iso);
                            }}
                            className="px-1 text-left text-[10.5px] font-semibold text-[#4B5B58] hover:text-[#111817]"
                          >
                            +{dayItems.length - 2} lainnya
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-7 gap-1.5">
                {weekDates.map((iso, idx) => {
                  const isToday = iso === todayIso;
                  const isSelected = iso === selectedDateIso;
                  const isWeekend = idx >= 5;
                  const dayNum = parseIsoDateUtc(iso).getUTCDate();
                  const count = (bookingsByDate.get(iso) ?? []).length;

                  return (
                    <button
                      key={iso}
                      type="button"
                      aria-current={isToday ? 'date' : undefined}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectDate(iso)}
                      className={`flex flex-col items-center justify-center rounded-[9px] border px-1 py-2 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30 ${
                        isSelected
                          ? 'border-[#2F5952] bg-[#E5F2EC] text-[#234A42]'
                          : isToday
                            ? 'border-[#BFD5CD] bg-[#F2F8F5] text-[#234A42]'
                            : isWeekend
                              ? 'border-transparent bg-[#F8FAF9] text-[#4B5B58] hover:bg-[#EDF3F1]'
                              : 'border-transparent bg-[#F5F8F7] text-[#111817] hover:bg-[#ECF3F0]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold text-[#4B5B58]">
                        <span className="hidden md:inline">{getFullDayNameId(iso)}</span>
                        <span className="md:hidden">{getShortDayNameId(iso)}</span>
                      </span>
                      <span className="mt-0.5 font-uwind-mono text-[16px] font-bold leading-[20px]">
                        {dayNum}
                      </span>
                      <span className="mt-1 flex h-1.5 items-center gap-0.5 md:hidden" aria-hidden="true">
                        {count > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#2F5952]" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 hidden grid-cols-7 gap-1.5 md:grid">
                {weekDates.map((iso, idx) => {
                  const colItems = bookingsByDate.get(iso) ?? [];
                  const isToday = iso === todayIso;
                  const isSelected = iso === selectedDateIso;
                  const isWeekend = idx >= 5;

                  return (
                    <div
                      key={iso}
                      onClick={() => handleSelectDate(iso)}
                      className={`flex min-h-[240px] min-w-0 cursor-pointer flex-col gap-1.5 rounded-[10px] border p-1.5 transition-colors ${
                        isSelected
                          ? 'border-[#2F5952] bg-white ring-1 ring-[#2F5952]/20'
                          : isToday
                            ? 'border-[#CEE3DC] bg-[#FAFDFC]'
                            : isWeekend
                              ? 'border-[#F0F4F3] bg-[#FCFDFD]'
                              : 'border-[#EEF3F1] bg-white'
                      }`}
                    >
                      {colItems.map((item) => {
                        const st = getBookingStatusStyle(item.status);
                        const firstName = item.client_name.split(' ')[0] ?? item.client_name;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectBooking(item.id);
                            }}
                            style={{
                              backgroundColor: st.bg,
                              borderColor: st.border,
                            }}
                            className="flex w-full min-w-0 flex-col rounded-[8px] border p-2 text-left transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                          >
                            <span className="truncate text-[11.5px] font-bold text-[#111817]">
                              {firstName}
                            </span>
                            <span className="mt-0.5 font-uwind-mono text-[10px] font-medium text-[#4B5B58]">
                              {item.time_start}
                            </span>
                            <span
                              style={{ color: st.ink }}
                              className="mt-1 truncate text-[10px] font-semibold"
                            >
                              {st.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-[#EDF3F1] pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[13.5px] font-bold text-[#111817]">
                  {formatFullIndonesianDate(selectedDateIso)}
                </h3>
                {!selectedDateIsPracticeDay && (
                  <span className="text-[11.5px] font-medium text-[#566562]">· Libur praktik</span>
                )}
              </div>
              <span className="font-uwind-mono text-[11.5px] font-semibold text-[#566562]">
                {selectedDayBookings.length} sesi
              </span>
            </div>

            {selectedDayBookings.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#566562]">Tidak ada sesi di tanggal ini.</p>
            ) : (
              <div className="mt-2.5 flex flex-col gap-2">
                {selectedDayBookings.map((booking) => {
                  const st = getBookingStatusStyle(booking.status);
                  const busy = mutatingId === booking.id;
                  const avatarSrc = getClientAvatarUrl(booking.client_id || booking.client_name);

                  return (
                    <div
                      key={booking.id}
                      className="flex items-center justify-between gap-3 rounded-[13px] border border-[#E5EEEC] bg-[#FAFDFC] px-3 py-2.5 transition-colors hover:border-[#BFD5CD] hover:bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectBooking(booking.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                      >
                        <span
                          style={{ backgroundColor: st.tileBg, color: st.ink }}
                          className="inline-flex h-9 w-[62px] shrink-0 items-center justify-center rounded-[9px] font-uwind-mono text-[12.5px] font-bold"
                        >
                          {booking.time_start}
                        </span>

                        <img
                          src={avatarSrc}
                          alt={booking.client_name}
                          width={34}
                          height={34}
                          className="hidden h-8 w-8 shrink-0 rounded-full border border-[#DCE8E4] bg-[#EFF5F1] object-cover sm:block"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[13.5px] font-bold text-[#111817]">
                              {booking.client_name}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#566562]">
                              <FormatMiniIcon format={booking.format} />
                              <span>{booking.format === 'video' ? 'Video' : 'Chat'}</span>
                            </span>
                          </div>
                          {booking.client_note && (
                            <p className="mt-0.5 truncate text-[12px] text-[#566562]">
                              {booking.client_note}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {booking.status === 'pending' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onQuickConfirm(booking)}
                            className="inline-flex h-8 items-center justify-center rounded-[9px] bg-[#2F5952] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#234A42] disabled:opacity-55"
                          >
                            {busy ? '...' : 'Konfirmasi'}
                          </button>
                        ) : (
                          <span
                            style={{
                              backgroundColor: st.bg,
                              borderColor: st.border,
                              color: st.ink,
                            }}
                            className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold"
                          >
                            <span
                              aria-hidden="true"
                              style={{ backgroundColor: st.dot }}
                              className="h-1.5 w-1.5 rounded-full"
                            />
                            <span>{st.shortLabel}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-4 text-[11px] font-medium text-[#566562]">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#C28A2E]" />
                Menunggu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#2F5952]" />
                Terkonfirmasi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#6A7B77]" />
                Selesai
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Antrean sesi"
          className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 xl:sticky xl:top-20"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <h2 className="text-[16px] font-bold leading-[22px] text-[#111817]">Antrean Sesi</h2>
            <button
              type="button"
              onClick={() => onOpenSessions('all')}
              className="shrink-0 text-[12.5px] font-semibold text-[#2F5952] hover:underline"
            >
              Lihat semua
            </button>
          </div>

          {actionQueue.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#566562]">Tidak ada antrean.</p>
          ) : (
            <div className="flex flex-col divide-y divide-[#EDF3F1]">
              {actionQueue.map((booking) => {
                const isPending = booking.status === 'pending';
                const busy = mutatingId === booking.id;
                const avatarSrc = getClientAvatarUrl(booking.client_id || booking.client_name);

                return (
                  <div
                    key={booking.id}
                    className="flex items-center justify-between gap-2.5 py-3 first:pt-1 last:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectBooking(booking.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/30"
                    >
                      <img
                        src={avatarSrc}
                        alt={booking.client_name}
                        width={36}
                        height={36}
                        className="h-9 w-9 shrink-0 rounded-full border border-[#DCE8E4] bg-[#EFF5F1] object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-[#111817] hover:text-[#2F5952]">
                          {booking.client_name}
                        </p>
                        <p className="truncate font-uwind-mono text-[11px] text-[#566562]">
                          {formatSlotShortDate(booking.session_date)} · {booking.time_start}{' '}
                          {tzLabel} · {booking.format === 'video' ? 'Video' : 'Chat'}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isPending ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onQuickConfirm(booking)}
                          className="inline-flex h-8 items-center justify-center rounded-[9px] bg-[#2F5952] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#234A42] disabled:opacity-55"
                        >
                          {busy ? '...' : 'Konfirmasi'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Lihat detail sesi ${booking.client_name}`}
                          onClick={() => onInspectBooking(booking.id)}
                          className="inline-flex h-8 items-center justify-center rounded-[9px] border border-[#E3ECEA] bg-white px-2.5 text-[12px] font-semibold text-[#4B5B58] transition-colors hover:bg-[#F4F8F6] hover:text-[#111817]"
                        >
                          Detail
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
