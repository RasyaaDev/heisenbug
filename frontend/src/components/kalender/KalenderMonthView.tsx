import {
  buildMonthGridDates,
  formatMonthYearId,
  getEventVisualStyle,
  getIsoWeekday,
  parseIsoDateUtc,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import type { KalenderViewMode } from './KalenderLeftSidebar';

interface KalenderMonthViewProps {
  year: number;
  monthIndex: number;
  todayIso: string;
  selectedDate: string;
  activePopupDate?: string | null;
  workDays: number[];
  events: CalendarEventItem[];
  onShiftMonth: (deltaMonths: number) => void;
  onSwitchView: (next: KalenderViewMode) => void;
  onOpenDayDetail: (iso: string, anchorEl?: HTMLElement | null) => void;
  onClickEvent: (event: CalendarEventItem, anchorEl?: HTMLElement | null) => void;
}

const WEEKDAY_HEADERS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function KalenderMonthView({
  year,
  monthIndex,
  todayIso,
  selectedDate,
  activePopupDate,
  workDays,
  events,
  onShiftMonth,
  onSwitchView,
  onOpenDayDetail,
  onClickEvent,
}: KalenderMonthViewProps) {
  const gridDates = buildMonthGridDates(year, monthIndex);
  const workDaySet = new Set(workDays);

  const eventsByDate = new Map<string, CalendarEventItem[]>();
  for (const evt of events) {
    if (evt.source === 'break') continue;
    const list = eventsByDate.get(evt.date);
    if (list) list.push(evt);
    else eventsByDate.set(evt.date, [evt]);
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E5EEEC] bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => onShiftMonth(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
          >
            &lsaquo;
          </button>
          <h1 className="text-[18px] font-bold tracking-[-0.01em] text-[#111817]">
            {formatMonthYearId(year, monthIndex)}
          </h1>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => onShiftMonth(1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
          >
            &rsaquo;
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Mode tampilan kalender"
          className="inline-flex h-10 items-center rounded-[9px] bg-[#EEF4F2] p-1"
        >
          {(
            [
              { id: 'month', label: 'Bulan' },
              { id: 'week', label: 'Minggu' },
              { id: 'day', label: 'Detail Hari' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === 'month'}
              onClick={() => onSwitchView(item.id)}
              className={`inline-flex h-8 items-center rounded-[7px] px-3.5 text-[12.5px] font-semibold transition-colors ${
                item.id === 'month'
                  ? 'bg-white text-[#111817] shadow-xs'
                  : 'text-[#566562] hover:text-[#111817]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-[14px] border border-[#E5EEEC] bg-white p-4">
        <div className="min-w-[740px]">
          <div className="grid grid-cols-7 gap-2 pb-2.5 text-center">
            {WEEKDAY_HEADERS.map((day, idx) => {
              const todayWeekdayIdx = getIsoWeekday(todayIso) - 1;
              return (
                <span
                  key={day}
                  className={`text-[12px] font-semibold ${
                    idx === todayWeekdayIdx ? 'text-[#111817]' : 'text-[#5E6E6B]'
                  }`}
                >
                  {day}
                </span>
              );
            })}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {gridDates.map((iso) => {
              const dt = parseIsoDateUtc(iso);
              const inMonth = dt.getUTCMonth() === monthIndex;
              const isToday = iso === todayIso;
              const isSelected = iso === selectedDate && !isToday;
              const dayNum = dt.getUTCDate();
              const isOffDay = !workDaySet.has(getIsoWeekday(iso));
              const dayEvents = eventsByDate.get(iso) ?? [];
              const dateTag = inMonth
                ? String(dayNum)
                : `${dayNum} ${SHORT_MONTHS[dt.getUTCMonth()] ?? ''}`;

              const isPopupActive = iso === activePopupDate;

              return (
                <div
                  key={iso}
                  data-day-cell={iso}
                  data-calendar-trigger="true"
                  onClick={(e) => onOpenDayDetail(iso, e.currentTarget)}
                  className={`flex min-h-[var(--uwind-cal-cell-min-h)] cursor-pointer flex-col items-start rounded-[8px] border p-2.5 text-left transition-colors ${
                    isPopupActive
                      ? 'border-[#2F5952] bg-white ring-2 ring-[#2F5952]/20'
                      : isToday
                        ? 'border-[#2F5952] bg-[#F2F8F5]'
                        : isSelected
                          ? 'border-[#8FB3A8] bg-white'
                          : 'border-[#E6EFEC] bg-[#FAFDFC] hover:border-[#CBE0D8] hover:bg-white'
                  }`}
                >
                  <button
                    type="button"
                    data-calendar-trigger="true"
                    aria-label={`Buka jadwal tanggal ${dayNum} ${formatMonthYearId(dt.getUTCFullYear(), dt.getUTCMonth())}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const cell = e.currentTarget.closest('[data-day-cell]') as HTMLElement | null;
                      onOpenDayDetail(iso, cell ?? e.currentTarget);
                    }}
                    className="text-left tabular-nums"
                  >
                    {isToday ? (
                      <span className="inline-flex items-center rounded-[6px] bg-[#2F5952] px-2 py-0.5 text-[11px] font-bold text-white">
                        {dayNum} · Hari Ini
                      </span>
                    ) : (
                      <span
                        className={`text-[12.5px] font-bold ${
                          inMonth ? 'text-[#111817]' : 'text-[#8FA09D]'
                        }`}
                      >
                        {dateTag}
                      </span>
                    )}
                  </button>

                  <div className="mt-2 flex w-full flex-col gap-1">
                    {dayEvents.length === 0 && isOffDay && inMonth ? (
                      <span className="text-[11px] text-[#839491]">Hari libur santai</span>
                    ) : (
                      dayEvents.slice(0, 2).map((evt) => {
                        const style = getEventVisualStyle(evt);
                        return (
                          <button
                            key={evt.id}
                            type="button"
                            data-calendar-trigger="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              onClickEvent(evt, e.currentTarget);
                            }}
                            style={{
                              backgroundColor: style.bg,
                              borderLeftColor: style.accent,
                              color: style.metaColor,
                            }}
                            className="block w-full truncate rounded-[5px] border-l-[3px] px-2 py-1 text-left text-[11px] font-semibold transition-opacity hover:opacity-85"
                          >
                            {evt.title}
                          </button>
                        );
                      })
                    )}
                    {dayEvents.length > 2 && (
                      <button
                        type="button"
                        data-calendar-trigger="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          const cell = e.currentTarget.closest('[data-day-cell]') as HTMLElement | null;
                          onOpenDayDetail(iso, cell ?? e.currentTarget);
                        }}
                        className="px-1 text-left text-[10.5px] font-semibold text-[#4B5B58] hover:text-[#111817]"
                      >
                        +{dayEvents.length - 2} lainnya
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
