import { useEffect, useMemo, useRef, useState } from 'react';
import { formatFullIndonesianDate } from '../../utils/dashboardUtils';
import {
  buildMonthGridDates,
  formatMonthYearId,
  parseIsoDateUtc,
} from '../../utils/kalenderStorage';

interface StyledDatePickerProps {
  id: string;
  value: string;
  todayIso: string;
  onChange: (nextIso: string) => void;
}

interface StyledTimePickerProps {
  id: string;
  value: string;
  tzLabel: string;
  onChange: (nextHhmm: string) => void;
}

const WEEKDAYS_SHORT = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];
const HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, idx) => String(idx * 5).padStart(2, '0'));
const QUICK_TIMES = ['09:00', '10:30', '13:30', '15:30', '16:30'];

function usePopoverDismiss(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return containerRef;
}

export function StyledDatePicker({ id, value, todayIso, onChange }: StyledDatePickerProps) {
  const parsed = useMemo(() => parseIsoDateUtc(value || todayIso), [value, todayIso]);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(parsed.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState<number>(parsed.getUTCMonth());

  const containerRef = usePopoverDismiss(open, () => setOpen(false));

  useEffect(() => {
    if (open) {
      const current = parseIsoDateUtc(value || todayIso);
      setViewYear(current.getUTCFullYear());
      setViewMonth(current.getUTCMonth());
    }
  }, [open, value, todayIso]);

  const gridDates = useMemo(
    () => buildMonthGridDates(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  function shiftMonth(delta: number) {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  }

  return (
    <div ref={containerRef} className="relative mt-2">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-[12px] border px-3.5 text-left text-[13.5px] font-semibold text-[#111817] transition-colors ${
          open
            ? 'border-[#2F5952] bg-white ring-2 ring-[#2F5952]/15'
            : 'border-[#DDE7E4] bg-[#F7FAF9] hover:border-[#8DA5A0] hover:bg-white'
        }`}
      >
        <span className="truncate">{formatFullIndonesianDate(value || todayIso)}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0 text-[#356059]"
        >
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 3.2V6.5M16 3.2V6.5M3.5 9.8H20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pilih tanggal acara"
          className="absolute left-0 top-[calc(100%+8px)] z-50 w-[292px] rounded-[18px] border border-[#D4E4DF] bg-white p-4 shadow-[0_18px_40px_rgba(17,24,23,0.14)]"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => shiftMonth(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1]"
            >
              &lsaquo;
            </button>
            <span className="text-[13.5px] font-bold text-[#111817]">
              {formatMonthYearId(viewYear, viewMonth)}
            </span>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => shiftMonth(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#E5EEEC] text-[14px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1]"
            >
              &rsaquo;
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS_SHORT.map((day) => (
              <span key={day} className="py-1 text-[11px] font-semibold text-[#566562]">
                {day}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {gridDates.map((iso) => {
              const dt = parseIsoDateUtc(iso);
              const inMonth = dt.getUTCMonth() === viewMonth;
              const isSelected = iso === value;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-[10px] text-[12px] font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#2F5952] text-white'
                      : isToday
                        ? 'border border-[#2F5952] bg-[#EFF6F3] text-[#234A42]'
                        : inMonth
                          ? 'text-[#111817] hover:bg-[#EFF5F1]'
                          : 'text-[#8FA09C] hover:bg-[#F5F9F8]'
                  }`}
                >
                  {dt.getUTCDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#EDF3F1] pt-2.5">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="inline-flex h-8 items-center rounded-[9px] bg-[#E5F2EC] px-3 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-[#D7EBE2]"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-8 items-center rounded-[9px] px-2.5 text-[12px] font-semibold text-[#566562] hover:bg-[#F3F7F6] hover:text-[#111817]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function StyledTimePicker({ id, value, tzLabel, onChange }: StyledTimePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = usePopoverDismiss(open, () => setOpen(false));

  const [rawHour = '09', rawMinute = '00'] = (value || '09:00').split(':');
  const selectedHour = rawHour.padStart(2, '0');
  const selectedMinute = rawMinute.padStart(2, '0');

  function handleSelectHour(hour: string) {
    onChange(`${hour}:${selectedMinute}`);
  }

  function handleSelectMinute(minute: string) {
    onChange(`${selectedHour}:${minute}`);
  }

  return (
    <div ref={containerRef} className="relative mt-2">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-[12px] border px-3.5 text-left font-uwind-mono text-[13.5px] font-semibold text-[#111817] transition-colors ${
          open
            ? 'border-[#2F5952] bg-white ring-2 ring-[#2F5952]/15'
            : 'border-[#DDE7E4] bg-[#F7FAF9] hover:border-[#8DA5A0] hover:bg-white'
        }`}
      >
        <span>
          {selectedHour}:{selectedMinute} {tzLabel}
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0 text-[#356059]"
        >
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 7.5V12L15 13.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pilih jam acara"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[292px] rounded-[18px] border border-[#D4E4DF] bg-white p-3.5 shadow-[0_18px_40px_rgba(17,24,23,0.14)] sm:left-0 sm:right-auto"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#111817]">Pilih Waktu ({tzLabel})</span>
            <span className="rounded-[8px] bg-[#E5F2EC] px-2 py-0.5 font-uwind-mono text-[11.5px] font-bold text-[#234A42]">
              {selectedHour}:{selectedMinute}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_TIMES.map((preset) => {
              const active = `${selectedHour}:${selectedMinute}` === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onChange(preset);
                    setOpen(false);
                  }}
                  className={`inline-flex h-7 items-center rounded-[8px] px-2 font-uwind-mono text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#2F5952] text-white'
                      : 'bg-[#F3F7F6] text-[#4B5B58] hover:bg-[#E5F2EC] hover:text-[#234A42]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#EDF3F1] pt-2.5">
            <div>
              <p className="mb-1.5 text-center font-uwind-mono text-[10.5px] font-semibold uppercase text-[#566562]">
                Jam
              </p>
              <div className="flex max-h-[168px] flex-col gap-1 overflow-y-auto pr-1">
                {HOURS.map((hour) => {
                  const active = hour === selectedHour;
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => handleSelectHour(hour)}
                      className={`flex h-8 shrink-0 items-center justify-center rounded-[9px] font-uwind-mono text-[12.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#2F5952] text-white'
                          : 'text-[#111817] hover:bg-[#EFF5F1]'
                      }`}
                    >
                      {hour}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-center font-uwind-mono text-[10.5px] font-semibold uppercase text-[#566562]">
                Menit
              </p>
              <div className="flex max-h-[168px] flex-col gap-1 overflow-y-auto pr-1">
                {MINUTES.map((minute) => {
                  const active = minute === selectedMinute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      onClick={() => handleSelectMinute(minute)}
                      className={`flex h-8 shrink-0 items-center justify-center rounded-[9px] font-uwind-mono text-[12.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#2F5952] text-white'
                          : 'text-[#111817] hover:bg-[#EFF5F1]'
                      }`}
                    >
                      {minute}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex justify-end border-t border-[#EDF3F1] pt-2.5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-8 items-center rounded-[9px] bg-[#2F5952] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
