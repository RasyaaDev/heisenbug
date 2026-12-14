import { useEffect, useMemo, useRef, useState } from 'react';
import { formatFullIndonesianDate } from '../../utils/dashboardUtils';
import {
  getEventVisualStyle,
  getMentalLoadText,
  hhmmToMinutes,
  parseIsoDateUtc,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import { getTimezoneShortLabel, normalizeHhmm } from '../../utils/onboardingUtils';
import type { KalenderViewMode } from './KalenderLeftSidebar';

interface KalenderDayDetailViewProps {
  selectedDate: string;
  todayIso: string;
  dayEvents: CalendarEventItem[];
  showShutdownLine: boolean;
  workStart: string;
  workEnd: string;
  timezone: string;
  onSelectDate: (iso: string) => void;
  onShiftDay: (deltaDays: number) => void;
  onSwitchView: (next: KalenderViewMode) => void;
  onClickEvent: (event: CalendarEventItem, anchorEl?: HTMLElement | null) => void;
  onAddEventAtTime: (iso: string, startTime: string, anchorEl?: HTMLElement | null) => void;
}

const HOUR_HEIGHT = 56;
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const SHORT_WEEKDAYS_UPPER = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'] as const;

interface PositionedDayEvent {
  event: CalendarEventItem;
  startM: number;
  endM: number;
  col: number;
  totalCols: number;
}

function layoutDayEvents(events: CalendarEventItem[]): PositionedDayEvent[] {
  const sorted = events
    .map((event) => {
      const startM = Math.max(0, Math.min(23 * 60 + 45, hhmmToMinutes(event.startTime)));
      const rawEnd = hhmmToMinutes(event.endTime);
      const endM = Math.max(startM + 20, Math.min(24 * 60, rawEnd > startM ? rawEnd : startM + 30));
      return { event, startM, endM };
    })
    .sort((a, b) => {
      if (a.startM !== b.startM) return a.startM - b.startM;
      return b.endM - a.endM;
    });

  const positioned: PositionedDayEvent[] = [];
  let cluster: Array<{ event: CalendarEventItem; startM: number; endM: number; col: number }> = [];
  let clusterMaxEnd = -1;
  let colEnds: number[] = [];

  function flushCluster() {
    if (cluster.length === 0) return;
    const totalCols = Math.max(1, colEnds.length);
    for (const item of cluster) {
      positioned.push({
        event: item.event,
        startM: item.startM,
        endM: item.endM,
        col: item.col,
        totalCols,
      });
    }
    cluster = [];
    colEnds = [];
    clusterMaxEnd = -1;
  }

  for (const item of sorted) {
    if (cluster.length > 0 && item.startM >= clusterMaxEnd) {
      flushCluster();
    }

    let colIndex = colEnds.findIndex((endTime) => endTime <= item.startM);
    if (colIndex === -1) {
      colIndex = colEnds.length;
      colEnds.push(item.endM);
    } else {
      colEnds[colIndex] = item.endM;
    }

    cluster.push({ ...item, col: colIndex });
    clusterMaxEnd = Math.max(clusterMaxEnd, item.endM);
  }

  flushCluster();
  return positioned;
}

function getCurrentMinutesInTimezone(timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 9);
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
  } catch {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function KalenderDayDetailView({
  selectedDate,
  todayIso,
  dayEvents,
  showShutdownLine,
  workStart,
  workEnd,
  timezone,
  onSelectDate,
  onShiftDay,
  onSwitchView,
  onClickEvent,
  onAddEventAtTime,
}: KalenderDayDetailViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const isToday = selectedDate === todayIso;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutesInTimezone(timezone));

  useEffect(() => {
    setNowMinutes(getCurrentMinutesInTimezone(timezone));
    const timer = window.setInterval(() => {
      setNowMinutes(getCurrentMinutesInTimezone(timezone));
    }, 60000);
    return () => window.clearInterval(timer);
  }, [timezone]);

  const parsedDate = useMemo(() => parseIsoDateUtc(selectedDate), [selectedDate]);
  const shortDayUpper = SHORT_WEEKDAYS_UPPER[parsedDate.getUTCDay()] ?? 'SEN';
  const dayNum = parsedDate.getUTCDate();

  const positionedEvents = useMemo(() => layoutDayEvents(dayEvents), [dayEvents]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const workStartHour = Math.floor(hhmmToMinutes(normalizeHhmm(workStart, '09:00')) / 60);
    const firstEventHour =
      positionedEvents.length > 0 ? Math.floor(positionedEvents[0]!.startM / 60) : workStartHour;
    const targetHour = Math.max(0, Math.min(workStartHour, firstEventHour) - 1);
    container.scrollTop = targetHour * HOUR_HEIGHT;
  }, [selectedDate, workStart, positionedEvents.length]);

  const shutdownTopPx = (hhmmToMinutes(normalizeHhmm(workEnd, '17:00')) / 60) * HOUR_HEIGHT;
  const nowTopPx = (nowMinutes / 60) * HOUR_HEIGHT;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E5EEEC] bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectDate(todayIso)}
            className="inline-flex h-8 items-center rounded-[8px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#EFF5F1]"
          >
            Hari Ini
          </button>
          <button
            type="button"
            aria-label="Hari sebelumnya"
            onClick={() => onShiftDay(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
          >
            &lsaquo;
          </button>
          <button
            type="button"
            aria-label="Hari berikutnya"
            onClick={() => onShiftDay(1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
          >
            &rsaquo;
          </button>
          <h1 className="ml-1 text-[16px] font-bold tracking-[-0.01em] text-[#111817] sm:text-[18px]">
            {formatFullIndonesianDate(selectedDate)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-calendar-trigger="true"
            onClick={(e) =>
              onAddEventAtTime(selectedDate, normalizeHhmm(workStart, '09:00'), e.currentTarget)
            }
            className="inline-flex h-9 items-center rounded-[9px] bg-[#2F5952] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#234A42]"
          >
            + Tambah Acara
          </button>

          <div
            role="tablist"
            aria-label="Mode tampilan kalender"
            className="inline-flex h-10 items-center rounded-[9px] bg-[#EEF4F2] p-1"
          >
            {(
              [
                { id: 'month', label: 'Bulan' },
                { id: 'week', label: 'Minggu' },
                { id: 'day', label: 'Hari' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === 'day'}
                onClick={() => onSwitchView(item.id)}
                className={`inline-flex h-8 items-center rounded-[7px] px-3.5 text-[12.5px] font-semibold transition-colors ${
                  item.id === 'day'
                    ? 'bg-white text-[#111817] shadow-xs'
                    : 'text-[#566562] hover:text-[#111817]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col overflow-hidden rounded-[14px] border border-[#E5EEEC] bg-white">
        <div className="flex items-stretch border-b border-[#E5EEEC] bg-[#FAFDFC]">
          <div className="flex w-16 shrink-0 items-end justify-end pb-2 pr-3">
            <span className="font-uwind-mono text-[10.5px] font-semibold uppercase text-[#5E6E6B]">
              {tzLabel}
            </span>
          </div>

          <div className="flex flex-1 items-center justify-between gap-3 border-l border-[#EEF3F1] px-4 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`font-uwind-mono text-[10.5px] font-bold tracking-[0.06em] ${
                    isToday ? 'text-[#2F5952]' : 'text-[#5E6E6B]'
                  }`}
                >
                  {shortDayUpper}
                </span>
                <span
                  className={`mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-[18px] font-bold tabular-nums ${
                    isToday
                      ? 'bg-[#2F5952] text-white'
                      : 'bg-[#EEF4F2] text-[#111817]'
                  }`}
                >
                  {dayNum}
                </span>
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#111817]">
                  {dayEvents.length > 0
                    ? `${dayEvents.length} jadwal terjadwal`
                    : 'Belum ada jadwal'}
                </p>
                <p className="text-[11.5px] text-[#5E6E6B]">
                  Klik slot jam di bawah untuk menambah acara
                </p>
              </div>
            </div>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="max-h-[calc(100dvh-250px)] min-h-[460px] overflow-y-auto"
        >
          <div className="relative flex" style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}>
            <div className="w-16 shrink-0 select-none bg-white">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT}px` }}
                  className="relative pr-3 text-right"
                >
                  <span
                    className={`font-uwind-mono text-[11px] font-medium text-[#5E6E6B] tabular-nums ${
                      hour === 0 ? 'inline-block pt-1' : 'inline-block -translate-y-2.5'
                    }`}
                  >
                    {String(hour).padStart(2, '0')}:00
                  </span>
                </div>
              ))}
            </div>

            <div className="relative flex-1 border-l border-[#EEF3F1]">
              {HOURS.map((hour) => {
                const hhmm = `${String(hour).padStart(2, '0')}:00`;
                return (
                  <button
                    key={hour}
                    type="button"
                    data-calendar-trigger="true"
                    aria-label={`Tambah acara pukul ${hhmm}`}
                    onClick={(e) => onAddEventAtTime(selectedDate, hhmm, e.currentTarget)}
                    style={{ height: `${HOUR_HEIGHT}px` }}
                    className="group relative block w-full border-b border-[#EEF3F1] text-left transition-colors hover:bg-[#F7FAF9]/90 focus-visible:z-20"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-[#F4F7F6]"
                    />
                    <span className="pointer-events-none ml-3 mt-1 hidden font-uwind-mono text-[10.5px] font-semibold text-[#5E6E6B] group-hover:inline-block">
                      + {hhmm}
                    </span>
                  </button>
                );
              })}

              {showShutdownLine && (
                <div
                  aria-hidden="true"
                  style={{ top: `${shutdownTopPx}px` }}
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-[#D68B6A]"
                >
                  <span className="absolute right-3 -top-2.5 rounded-[5px] bg-[#FDF1EC] px-2 py-0.5 font-uwind-mono text-[10px] font-bold text-[#9A3C22]">
                    Tutup Hari · {workEnd}
                  </span>
                </div>
              )}

              {isToday && (
                <div
                  aria-hidden="true"
                  style={{ top: `${nowTopPx}px` }}
                  className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                >
                  <span className="-ml-[5px] h-2.5 w-2.5 rounded-full bg-[#C44332]" />
                  <span className="h-[2px] flex-1 bg-[#C44332]" />
                </div>
              )}

              {positionedEvents.map(({ event, startM, endM, col, totalCols }) => {
                const topPx = (startM / 60) * HOUR_HEIGHT + 1;
                const rawHeight = ((endM - startM) / 60) * HOUR_HEIGHT - 2;
                const heightPx = Math.max(26, rawHeight);
                const style = getEventVisualStyle(event);
                const leftPct = (col / totalCols) * 100;
                const widthPct = (1 / totalCols) * 100;
                const metaText =
                  event.category === 'rehat'
                    ? 'Rehat Fisik'
                    : event.category === 'care'
                      ? event.subtitleTag || 'Sesi Care'
                      : `${getMentalLoadText(event.mentalLoad)} ${event.mentalLoad}/5`;

                return (
                  <button
                    key={event.id}
                    type="button"
                    data-calendar-trigger="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClickEvent(event, e.currentTarget);
                    }}
                    style={{
                      top: `${topPx}px`,
                      height: `${heightPx}px`,
                      left: `calc(${leftPct}% + 6px)`,
                      width: `calc(${widthPct}% - 12px)`,
                      backgroundColor: style.bg,
                      borderColor: style.border,
                      borderLeftColor: style.accent,
                    }}
                    className="absolute z-10 flex flex-col justify-start overflow-hidden rounded-[9px] border border-l-[3.5px] px-3 py-1.5 text-left shadow-xs transition-shadow hover:z-30 hover:shadow-sm"
                  >
                    {heightPx < 42 ? (
                      <div className="flex items-center gap-2 truncate">
                        <span className="truncate text-[12px] font-bold text-[#111817]">
                          {event.title}
                        </span>
                        <span className="shrink-0 font-uwind-mono text-[10.5px] font-semibold text-[#4B5B58] tabular-nums">
                          {event.startTime} - {event.endTime}
                        </span>
                      </div>
                    ) : (
                      <>
                        <span className="truncate text-[12.5px] font-bold leading-[17px] text-[#111817]">
                          {event.title}
                        </span>
                        <span className="mt-0.5 font-uwind-mono text-[11px] font-semibold text-[#4B5B58] tabular-nums">
                          {event.startTime} - {event.endTime} {tzLabel}
                        </span>
                        {heightPx >= 66 && (
                          <span
                            style={{ color: style.metaColor }}
                            className="mt-0.5 truncate text-[11px] font-semibold"
                          >
                            {metaText}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
