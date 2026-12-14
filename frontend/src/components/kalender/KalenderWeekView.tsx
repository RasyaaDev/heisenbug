import {
  formatDdMmYyyy,
  getEventVisualStyle,
  getFullDayNameId,
  getMentalLoadText,
  parseIsoDateUtc,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import type { KalenderViewMode } from './KalenderLeftSidebar';

interface KalenderWeekViewProps {
  weekDates: string[];
  todayIso: string;
  selectedDate: string;
  activePopupDate?: string | null;
  events: CalendarEventItem[];
  showShutdownLine: boolean;
  workEnd: string;
  timezone: string;
  onShiftWeek: (deltaWeeks: number) => void;
  onSwitchView: (next: KalenderViewMode) => void;
  onOpenDayDetail: (iso: string, anchorEl?: HTMLElement | null) => void;
  onAddEventForDate?: (iso: string, anchorEl?: HTMLElement | null) => void;
  onClickEvent: (event: CalendarEventItem, anchorEl?: HTMLElement | null) => void;
}

export function KalenderWeekView({
  weekDates,
  todayIso,
  selectedDate,
  activePopupDate = null,
  events,
  showShutdownLine,
  workEnd,
  onShiftWeek,
  onSwitchView,
  onOpenDayDetail,
  onAddEventForDate,
  onClickEvent,
}: KalenderWeekViewProps) {
  const weekColumns = weekDates;
  const firstDate = weekColumns[0] ?? todayIso;
  const lastDate = weekColumns[weekColumns.length - 1] ?? todayIso;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E5EEEC] bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Minggu sebelumnya"
            onClick={() => onShiftWeek(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
          >
            &lsaquo;
          </button>
          <h1 className="text-[16px] font-bold tracking-[-0.01em] text-[#111817] sm:text-[18px]">
            {formatDdMmYyyy(firstDate)} - {formatDdMmYyyy(lastDate)}
          </h1>
          <button
            type="button"
            aria-label="Minggu berikutnya"
            onClick={() => onShiftWeek(1)}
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
              aria-selected={item.id === 'week'}
              onClick={() => onSwitchView(item.id)}
              className={`inline-flex h-8 items-center rounded-[7px] px-3.5 text-[12.5px] font-semibold transition-colors ${
                item.id === 'week'
                  ? 'bg-white text-[#111817] shadow-xs'
                  : 'text-[#566562] hover:text-[#111817]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-[14px] border border-[#E5EEEC] bg-white p-3.5 sm:p-4">
        <div className="min-w-[780px]">
          <div className="grid grid-cols-7 gap-2">
            {weekColumns.map((iso, idx) => {
              const isToday = iso === todayIso;
              const isSelected = iso === selectedDate;
              const isWeekend = idx >= 5;
              const dayName = getFullDayNameId(iso);
              const dayNum = parseIsoDateUtc(iso).getUTCDate();
              return (
                <button
                  key={iso}
                  type="button"
                  data-calendar-trigger="true"
                  onClick={(e) => onOpenDayDetail(iso, e.currentTarget)}
                  className={`flex flex-col items-center justify-center rounded-[8px] px-1.5 py-2.5 text-center transition-colors ${
                    isToday || isSelected
                      ? 'bg-[#E5F2EC] text-[#234A42]'
                      : isWeekend
                        ? 'bg-[#F8FAF9] text-[#4B5B58] hover:bg-[#EDF3F1]'
                        : 'bg-[#F5F8F7] text-[#111817] hover:bg-[#ECF3F0]'
                  }`}
                >
                  <span className="truncate text-[11px] font-semibold text-[#4B5B58]">
                    {dayName}
                  </span>
                  <span className="mt-0.5 text-[18px] font-bold leading-[22px] tabular-nums">{dayNum}</span>
                  {isToday && (
                    <span className="mt-0.5 rounded-[6px] bg-[#2F5952] px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-white">
                      Hari Ini
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-7 gap-2">
            {weekColumns.map((iso, idx) => {
              const colEvents = events.filter((evt) => evt.date === iso);
              const isToday = iso === todayIso;
              const isWeekend = idx >= 5;
              const isPopupActive = iso === activePopupDate;
              const triggerAdd = (anchor: HTMLElement) => {
                if (onAddEventForDate) {
                  onAddEventForDate(iso, anchor);
                } else {
                  onOpenDayDetail(iso, anchor);
                }
              };
              return (
                <div
                  key={iso}
                  data-week-col={iso}
                  data-calendar-trigger="true"
                  onClick={(e) => triggerAdd(e.currentTarget)}
                  className={`group flex min-h-[var(--uwind-cal-week-col-min-h)] cursor-pointer flex-col justify-between gap-2 rounded-[10px] border p-1.5 transition-colors ${
                    isPopupActive
                      ? 'border-[#2F5952] bg-white ring-2 ring-[#2F5952]/20'
                      : isToday
                        ? 'border-[#CEE3DC] bg-[#FAFDFC] hover:border-[#9EC4B8]'
                        : isWeekend
                          ? 'border-[#F0F4F3] bg-[#FCFDFD] hover:border-[#D2E2DC]'
                          : 'border-[#EEF3F1] bg-white hover:border-[#CBE0D8]'
                  }`}
                >
                  <div className="flex flex-col gap-2">
                    {colEvents.length === 0 ? (
                      <button
                        type="button"
                        data-calendar-trigger="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          const col = e.currentTarget.closest('[data-week-col]') as HTMLElement | null;
                          triggerAdd(col ?? e.currentTarget);
                        }}
                        className="rounded-[8px] border border-dashed border-[#DCE8E4] px-2 py-5 text-center text-[11px] font-medium text-[#566562] transition-colors hover:border-[#2F5952] hover:bg-[#F7FAF9] hover:text-[#234A42]"
                      >
                        + Tambah
                      </button>
                    ) : (
                      <>
                        {colEvents.map((evt) => {
                          const style = getEventVisualStyle(evt);
                          const metaText =
                            evt.category === 'rehat'
                              ? 'Rehat Fisik'
                              : evt.category === 'care'
                                ? evt.subtitleTag || 'Sesi Care'
                                : `${getMentalLoadText(evt.mentalLoad)} ${evt.mentalLoad}/5`;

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
                                borderColor: style.border,
                                borderLeftColor: style.accent,
                              }}
                              className="flex w-full flex-col rounded-[8px] border border-l-[3px] p-2.5 text-left transition-transform hover:-translate-y-0.5"
                            >
                              <span className="line-clamp-2 text-[12px] font-bold leading-[16px] text-[#111817]">
                                {evt.title}
                              </span>
                              <span className="mt-1 font-uwind-mono text-[10px] font-medium text-[#4B5B58]">
                                {evt.startTime}-{evt.endTime}
                              </span>
                              <span
                                style={{ color: style.metaColor }}
                                className="mt-1 truncate text-[10.5px] font-semibold"
                              >
                                {metaText}
                              </span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          data-calendar-trigger="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerAdd(e.currentTarget);
                          }}
                          className="inline-flex h-8 w-full items-center justify-center rounded-[7px] border border-dashed border-[#DCE8E4] text-[11px] font-semibold text-[#566562] opacity-80 transition-colors hover:border-[#2F5952] hover:bg-[#F4FAF7] hover:text-[#234A42] group-hover:opacity-100"
                        >
                          + Tambah
                        </button>
                      </>
                    )}
                  </div>

                  {showShutdownLine && (
                    <div className="mt-auto border-t border-dashed border-[#D68B6A] pt-1.5 text-center font-uwind-mono text-[9.5px] font-semibold text-[#9A3C22]">
                      Tutup · {workEnd}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
