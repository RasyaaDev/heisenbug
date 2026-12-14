import { useEffect, useRef, useState } from 'react';

interface StyledTimePickerProps {
  id: string;
  value: string;
  tzLabel: string;
  onChange: (nextHhmm: string) => void;
  compact?: boolean;
  align?: 'left' | 'right';
}

const HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, idx) => String(idx * 5).padStart(2, '0'));
const QUICK_TIMES = ['09:00', '10:30', '13:30', '15:30', '16:30'];

function usePopoverDismiss(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onCloseRef.current();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return containerRef;
}

export function StyledTimePicker({
  id,
  value,
  tzLabel,
  onChange,
  compact = false,
  align = 'left',
}: StyledTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = usePopoverDismiss(open, () => setOpen(false));

  function handleToggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setOpenUpward(window.innerHeight - rect.bottom < 320 && rect.top > 320);
      }
      return next;
    });
  }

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
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggle}
        className={`flex w-full items-center justify-between gap-1.5 rounded-[8px] border text-left font-uwind-mono font-semibold text-[#111817] transition-colors ${
          compact ? 'h-9 px-2.5 text-[12px]' : 'h-11 px-3.5 text-[13px]'
        } ${
          open
            ? 'border-[#2F5952] bg-white ring-2 ring-[#2F5952]/15'
            : 'border-[#DCE7E4] bg-white hover:border-[#8DA5A0]'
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
          data-time-picker-dialog="true"
          className={`absolute z-[70] rounded-[12px] border border-[#D4E4DF] bg-white p-3 shadow-[0_18px_40px_rgba(17,24,23,0.16)] ${
            openUpward ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'
          } ${compact ? 'w-[236px]' : 'w-[280px]'} ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#111817]">Pilih Waktu ({tzLabel})</span>
            <span className="rounded-[6px] bg-[#E5F2EC] px-2 py-0.5 font-uwind-mono text-[11.5px] font-bold text-[#234A42]">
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
                  className={`inline-flex h-7 items-center rounded-[6px] px-2 font-uwind-mono text-[11px] font-semibold transition-colors ${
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
              <div className="flex max-h-[160px] flex-col gap-1 overflow-y-auto pr-1">
                {HOURS.map((hour) => {
                  const active = hour === selectedHour;
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => handleSelectHour(hour)}
                      className={`flex h-8 shrink-0 items-center justify-center rounded-[6px] font-uwind-mono text-[12.5px] font-semibold transition-colors ${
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
              <div className="flex max-h-[160px] flex-col gap-1 overflow-y-auto pr-1">
                {MINUTES.map((minute) => {
                  const active = minute === selectedMinute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      onClick={() => handleSelectMinute(minute)}
                      className={`flex h-8 shrink-0 items-center justify-center rounded-[6px] font-uwind-mono text-[12.5px] font-semibold transition-colors ${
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
              className="inline-flex h-8 items-center rounded-[6px] bg-[#2F5952] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
