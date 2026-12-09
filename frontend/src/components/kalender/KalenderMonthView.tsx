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
  workDays: number[];
  events: CalendarEventItem[];
  onShiftMonth: (deltaMonths: number) => void;
  onSwitchView: (next: KalenderViewMode) => void;
  onOpenAddEvent: () => void;
  onOpenDayDetail: (iso: string) => void;
}

const WEEKDAY_HEADERS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function KalenderMonthView({
  year,
  monthIndex,
  todayIso,
  workDays,
  events,
  onShiftMonth,
  onSwitchView,
  onOpenAddEvent,
  onOpenDayDetail,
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#E5EEEC] bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => onShiftMonth(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
          >
            &rsaquo;
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Mode tampilan kalender"
          className="inline-flex h-10 items-center rounded-[12px] bg-[#EEF4F2] p-1"
        >
          {(
            [
              { id: 'week', label: 'Minggu' },
              { id: 'month', label: 'Bulan' },
              { id: 'day', label: 'Detail Hari' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === 'month'}
              onClick={() => onSwitchView(item.id)}
              className={`inline-flex h-8 items-center rounded-[9px] px-3.5 text-[12.5px] font-semibold transition-colors ${
                item.id === 'month'
                  ? 'bg-white text-[#111817] shadow-xs'
                  : 'text-[#566562] hover:text-[#111817]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenAddEvent}
          className="inline-flex h-10 items-center justify-center rounded-[12px] bg-[#FBE78B] px-4 text-[13px] font-bold text-[#111817] transition-colors hover:bg-[#F3DC74]"
        >
          + Tambah Acara
        </button>
      </div>

      <div className="overflow-x-auto rounded-[22px] border border-[#E5EEEC] bg-white p-4">
        <div className="min-w-[740px]">
          <div className="grid grid-cols-7 gap-2 pb-2.5 text-center">
            {WEEKDAY_HEADERS.map((day, idx) => (
              <span
                key={day}
                className={`text-[12px] font-semibold ${
                  idx === 1 ? 'text-[#111817]' : 'text-[#5E6E6B]'
                }`}
              >
                {day}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {gridDates.map((iso) => {
              const dt = parseIsoDateUtc(iso);
              const inMonth = dt.getUTCMonth() === monthIndex;
              const isToday = iso === todayIso;
              const dayNum = dt.getUTCDate();
              const isOffDay = !workDaySet.has(getIsoWeekday(iso));
              const dayEvents = eventsByDate.get(iso) ?? [];
              const dateTag = inMonth
                ? String(dayNum)
                : `${dayNum} ${SHORT_MONTHS[dt.getUTCMonth()] ?? ''}`;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => onOpenDayDetail(iso)}
                  className={`flex min-h-[112px] flex-col items-start rounded-[14px] border p-2.5 text-left transition-colors ${
                    isToday
                      ? 'border-[#2F5952] bg-[#F2F8F5]'
                      : 'border-[#EDF3F1] bg-[#FAFDFC] hover:border-[#CBE0D8] hover:bg-white'
                  }`}
                >
                  {isToday ? (
                    <span className="inline-flex items-center rounded-full bg-[#2F5952] px-2.5 py-0.5 text-[11px] font-bold text-white">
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

                  <div className="mt-2 flex w-full flex-col gap-1">
                    {dayEvents.length === 0 && isOffDay && inMonth ? (
                      <span className="text-[11px] text-[#839491]">Hari libur santai</span>
                    ) : (
                      dayEvents.slice(0, 2).map((evt) => {
                        const style = getEventVisualStyle(evt);
                        return (
                          <span
                            key={evt.id}
                            style={{
                              backgroundColor: style.bg,
                              color: style.metaColor,
                            }}
                            className="block w-full truncate rounded-[7px] px-2 py-1 text-[11px] font-semibold"
                          >
                            {evt.title}
                          </span>
                        );
                      })
                    )}
                    {dayEvents.length > 2 && (
                      <span className="px-1 text-[10.5px] font-semibold text-[#4B5B58]">
                        +{dayEvents.length - 2} lainnya
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
