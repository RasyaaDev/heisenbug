import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';

interface StyledTimePickerProps {
  id: string;
  value: string;
  tzLabel: string;
  onChange: (nextHhmm: string) => void;
  compact?: boolean;
  align?: 'left' | 'right';
  mode?: 'start' | 'end';
  referenceStart?: string;
}

function toMinutes(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

function toHhmm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function formatDurationBadge(diffMinutes: number): string {
  if (diffMinutes <= 0) return '';
  if (diffMinutes < 60) return `${diffMinutes} mnt`;
  const h = Math.floor(diffMinutes / 60);
  const m = diffMinutes % 60;
  return m === 0 ? `${h} jam` : `${h}j ${m}m`;
}

function parseTypedTime(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^\d:]/g, '');
  if (!cleaned) return null;

  let hour = 0;
  let minute = 0;

  if (cleaned.includes(':')) {
    const [hPart = '', mPart = '0'] = cleaned.split(':');
    if (hPart === '') return null;
    hour = Number(hPart);
    minute = Number(mPart.padEnd(2, '0').slice(0, 2));
  } else if (cleaned.length <= 2) {
    hour = Number(cleaned);
    minute = 0;
  } else if (cleaned.length === 3) {
    hour = Number(cleaned.slice(0, 1));
    minute = Number(cleaned.slice(1, 3));
  } else {
    hour = Number(cleaned.slice(0, 2));
    minute = Number(cleaned.slice(2, 4));
  }

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const START_SLOTS = Array.from({ length: 24 * 4 }, (_, idx) => toHhmm(idx * 15));

export function StyledTimePicker({
  id,
  value,
  tzLabel,
  onChange,
  compact = false,
  align = 'left',
  mode = 'start',
  referenceStart,
}: StyledTimePickerProps) {
  const normalizedValue = useMemo(() => {
    const [rawH = '09', rawM = '00'] = (value || '09:00').split(':');
    return `${rawH.padStart(2, '0')}:${rawM.padStart(2, '0')}`;
  }, [value]);

  const [open, setOpen] = useState(false);
  const [textDraft, setTextDraft] = useState(normalizedValue);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTextDraft(normalizedValue);
  }, [normalizedValue]);

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const slots = useMemo(() => {
    if (mode === 'end' && referenceStart) {
      const startM = toMinutes(referenceStart);
      const items: Array<{ hhmm: string; hint: string }> = [];
      for (let m = startM + 15; m <= 23 * 60 + 55; m += 15) {
        items.push({ hhmm: toHhmm(m), hint: formatDurationBadge(m - startM) });
      }
      if (items.length === 0) {
        items.push({ hhmm: '23:55', hint: formatDurationBadge(23 * 60 + 55 - startM) });
      }
      return items;
    }
    return START_SLOTS.map((hhmm) => ({ hhmm, hint: '' }));
  }, [mode, referenceStart]);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = mode === 'end' ? 212 : Math.max(176, Math.round(rect.width));
    const estHeight = 252;
    const openUpward = window.innerHeight - rect.bottom < estHeight && rect.top > estHeight;
    const rawTop = openUpward ? rect.top - estHeight - 6 : rect.bottom + 6;
    const top = Math.max(8, Math.min(window.innerHeight - estHeight - 8, rawTop));
    const rawLeft = align === 'right' ? rect.right - menuWidth : rect.left;
    const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rawLeft));
    setMenuPos({ top: Math.round(top), left: Math.round(left), width: menuWidth });
  }, [align, mode]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    updateMenuPosition();
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open || !menuPos || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>('[data-active-slot="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'center' });
    } else if (mode === 'start') {
      const targetIdx = Math.max(0, Math.floor(toMinutes(normalizedValue) / 15) - 2);
      const fallback = listRef.current.children[targetIdx] as HTMLElement | undefined;
      fallback?.scrollIntoView({ block: 'start' });
    }
  }, [open, menuPos, mode, normalizedValue]);

  function openDropdown() {
    setOpen(true);
  }

  function commitText() {
    const parsed = parseTypedTime(textDraft);
    if (parsed) {
      onChange(parsed);
      setTextDraft(parsed);
    } else {
      setTextDraft(normalizedValue);
    }
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitText();
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      const nextM = Math.min(23 * 60 + 45, toMinutes(normalizedValue) + 15);
      onChange(toHhmm(nextM));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevM = Math.max(0, toMinutes(normalizedValue) - 15);
      onChange(toHhmm(prevM));
    }
  }

  return (
    <div ref={triggerRef} className="relative">
      <div
        className={`flex w-full items-center rounded-[9px] border bg-white transition-colors ${
          compact ? 'h-9 px-2.5' : 'h-10 px-3'
        } ${
          open
            ? 'border-[#2F5952] ring-2 ring-[#2F5952]/15'
            : 'border-[#DCE8E4] hover:border-[#8DA5A0] focus-within:border-[#2F5952] focus-within:ring-2 focus-within:ring-[#2F5952]/15'
        }`}
      >
        <input
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={5}
          aria-label={mode === 'start' ? 'Jam mulai (JJ:MM)' : 'Jam selesai (JJ:MM)'}
          value={textDraft}
          onChange={(e) => setTextDraft(e.target.value)}
          onFocus={(e) => {
            e.currentTarget.select();
            openDropdown();
          }}
          onBlur={commitText}
          onKeyDown={handleInputKeyDown}
          placeholder="09:00"
          className="min-w-0 flex-1 bg-transparent font-uwind-mono text-[12.5px] font-semibold text-[#111817] tabular focus:outline-none"
        />

        <span className="mr-1 shrink-0 font-uwind-mono text-[10px] font-medium text-[#5C6E6A]">
          {tzLabel}
        </span>

        <button
          type="button"
          aria-label={open ? 'Tutup daftar waktu' : 'Buka daftar waktu'}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openDropdown())}
          className="inline-flex h-6 w-5 shrink-0 items-center justify-center rounded-[5px] text-[#566562] transition-colors hover:bg-[#EFF5F1] hover:text-[#2F5952]"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          >
            <path
              d="M6 9L12 15L18 9"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {open &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Pilih slot waktu"
            data-time-picker-dialog="true"
            style={{
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
            }}
            className="fixed z-[80] overflow-hidden rounded-[12px] border border-[#D4E4DF] bg-white shadow-[0_16px_36px_rgba(17,24,23,0.16)]"
          >
            <div className="flex items-center justify-between border-b border-[#EEF3F1] bg-[#F8FBFA] px-3 py-1.5">
              <span className="text-[11px] font-semibold text-[#566562]">
                {mode === 'end' ? 'Durasi & Selesai' : `Waktu (${tzLabel})`}
              </span>
              <span className="font-uwind-mono text-[11px] font-bold text-[#2F5952]">
                {normalizedValue}
              </span>
            </div>

            <div ref={listRef} className="max-h-[212px] overflow-y-auto p-1">
              {slots.map((slot) => {
                const active = slot.hhmm === normalizedValue;
                return (
                  <button
                    key={slot.hhmm}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-active-slot={active ? 'true' : undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onChange(slot.hhmm);
                      setTextDraft(slot.hhmm);
                      setOpen(false);
                    }}
                    className={`flex h-8 w-full items-center justify-between rounded-[7px] px-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[#E5F2EC] font-bold text-[#234A42]'
                        : 'text-[#111817] hover:bg-[#F3F8F6]'
                    }`}
                  >
                    <span className="font-uwind-mono text-[12.5px] tabular">{slot.hhmm}</span>
                    {slot.hint ? (
                      <span
                        className={`text-[11px] ${
                          active ? 'font-semibold text-[#234A42]' : 'text-[#5C6E6A]'
                        }`}
                      >
                        {slot.hint}
                      </span>
                    ) : (
                      active && (
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path
                            d="M3.5 8.2L6.5 11.2L12.5 5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
