import {
  formatDdMmYyyy,
  getEventVisualStyle,
  getFullDayNameId,
  getMentalLoadText,
  parseIsoDateUtc,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import type { KalenderViewMode } from './KalenderLeftSidebar';

interface KalenderWeekViewProps {
  weekDates: string[];
  todayIso: string;
  selectedDate: string;
  events: CalendarEventItem[];
  showShutdownLine: boolean;
  workEnd: string;
  timezone: string;
  onShiftWeek: (deltaWeeks: number) => void;
  onSwitchView: (next: KalenderViewMode) => void;
  onOpenAddEvent: () => void;
  onOpenDayDetail: (iso: string) => void;
  onClickEvent: (event: CalendarEventItem) => void;
}

const TIME_MARKERS = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];

export function KalenderWeekView({
  weekDates,
  todayIso,
  selectedDate,
  events,
  showShutdownLine,
  workEnd,
  timezone,
  onShiftWeek,
  onSwitchView,
  onOpenAddEvent,
  onOpenDayDetail,
  onClickEvent,
}: KalenderWeekViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const workColumns = weekDates.slice(0, 5);
  const firstDate = weekDates[0] ?? todayIso;
  const lastDate = weekDates[6] ?? todayIso;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#E5EEEC] bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Minggu sebelumnya"
            onClick={() => onShiftWeek(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] hover:bg-[#EFF5F1]"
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
              aria-selected={item.id === 'week'}
              onClick={() => onSwitchView(item.id)}
              className={`inline-flex h-8 items-center rounded-[9px] px-3.5 text-[12.5px] font-semibold transition-colors ${
                item.id === 'week'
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
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[56px_repeat(5,minmax(0,1fr))] gap-2.5">
            <div className="flex items-center justify-center font-uwind-mono text-[10.5px] font-semibold text-[#6A7B77]">
              GMT+07
            </div>
            {workColumns.map((iso) => {
              const isToday = iso === todayIso;
              const isSelected = iso === selectedDate;
              const dayName = getFullDayNameId(iso);
              const dayNum = parseIsoDateUtc(iso).getUTCDate();
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => onOpenDayDetail(iso)}
                  className={`flex flex-col items-center justify-center rounded-[14px] py-3 text-center transition-colors ${
                    isToday || isSelected
                      ? 'bg-[#E5F2EC] text-[#234A42]'
                      : 'bg-[#F5F8F7] text-[#111817] hover:bg-[#ECF3F0]'
                  }`}
                >
                  <span className="text-[11.5px] font-semibold text-[#4B5B58]">
                    {dayName}
                    {isToday ? ' · Hari Ini' : ''}
                  </span>
                  <span className="mt-0.5 text-[20px] font-bold leading-[24px]">{dayNum}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-[56px_repeat(5,minmax(0,1fr))] gap-2.5">
            <div className="flex flex-col justify-between py-4 text-center font-uwind-mono text-[11px] font-medium text-[#6A7B77]">
              {TIME_MARKERS.map((marker) => (
                <span key={marker}>{marker}</span>
              ))}
            </div>

            {workColumns.map((iso) => {
              const colEvents = events.filter((evt) => evt.date === iso);
              const isToday = iso === todayIso;
              return (
                <div
                  key={iso}
                  className={`flex min-h-[540px] flex-col justify-between gap-2.5 rounded-[16px] border p-2 ${
                    isToday
                      ? 'border-[#CEE3DC] bg-[#FAFDFC]'
                      : 'border-[#EEF3F1] bg-white'
                  }`}
                >
                  <div className="flex flex-col gap-2.5">
                    {colEvents.length === 0 ? (
                      <div className="rounded-[12px] border border-dashed border-[#DCE8E4] px-3 py-5 text-center text-[11.5px] text-[#7A8A87]">
                        Belum ada jadwal
                      </div>
                    ) : (
                      colEvents.map((evt) => {
                        const style = getEventVisualStyle(evt);
                        const metaText =
                          evt.category === 'rehat'
                            ? 'Rehat Fisik'
                            : evt.category === 'care'
                              ? evt.subtitleTag || 'Sesi Care · Privat'
                              : `${getMentalLoadText(evt.mentalLoad)} ${evt.mentalLoad}/5${
                                  evt.subtitleTag ? ` · ${evt.subtitleTag}` : ''
                                }`;

                        return (
                          <button
                            key={evt.id}
                            type="button"
                            onClick={() => onClickEvent(evt)}
                            style={{
                              backgroundColor: style.bg,
                              borderColor: style.border,
                            }}
                            className="flex w-full flex-col rounded-[14px] border p-3 text-left transition-transform hover:-translate-y-0.5"
                          >
                            <span className="text-[12.5px] font-bold leading-[17px] text-[#111817]">
                              {evt.title}
                            </span>
                            <span className="mt-1.5 font-uwind-mono text-[10.5px] font-medium text-[#4B5B58]">
                              {evt.startTime} - {evt.endTime} {tzLabel}
                            </span>
                            <span
                              style={{ color: style.metaColor }}
                              className="mt-1 text-[11px] font-semibold"
                            >
                              {metaText}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {showShutdownLine && (
                    <div className="mt-auto border-t border-dashed border-[#D68B6A] pt-1.5 text-center font-uwind-mono text-[10px] font-semibold text-[#9A3C22]">
                      Batas Tutup Hari · {workEnd}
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
