import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import type { MentalLoadLevel, OnboardingProfile, PlanHistoryItem } from '../../types/api';
import { formatFullIndonesianDate } from '../../utils/dashboardUtils';
import {
  getEventVisualStyle,
  getIsoWeekday,
  getMentalLoadText,
  hhmmToMinutes,
  minutesToHhmm,
  type CalendarCategoryId,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { StyledTimePicker } from './KalenderDateTimePickers';

export interface KalenderModalEventInput {
  id?: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: CalendarCategoryId;
  mentalLoad: MentalLoadLevel;
  note: string;
}

interface KalenderDayModalProps {
  openDate: string | null;
  anchorEl: HTMLElement | null;
  todayIso: string;
  workDays: number[];
  workEnd: string;
  timezone: string;
  onboardingProfile: OnboardingProfile | null;
  dayPlan: PlanHistoryItem | null;
  dayEvents: CalendarEventItem[];
  initialFocusedEvent: CalendarEventItem | null;
  initialEditEvent: CalendarEventItem | null;
  initialCreateMode?: boolean;
  initialStartTime?: string | null;
  onClose: () => void;
  onSaveEvent: (input: KalenderModalEventInput) => CalendarEventItem | void;
  onDeleteEvent: (eventId: string) => void;
  onOpenFullDayView?: (iso: string) => void;
}

type PopoverMode = 'event' | 'day-list' | 'form';
type CaretPlacement = 'top' | 'bottom' | 'left' | 'right' | 'none';

interface PopoverCoords {
  top: number;
  left: number;
  caretPlacement: CaretPlacement;
  caretOffset: number;
  centered: boolean;
}

const CATEGORY_OPTIONS: Array<{
  id: CalendarCategoryId;
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}> = [
  {
    id: 'fokus',
    label: 'Fokus',
    activeBg: '#E6F3EE',
    activeBorder: '#2F5952',
    activeText: '#1F443D',
  },
  {
    id: 'rehat',
    label: 'Rehat',
    activeBg: '#E5F3F8',
    activeBorder: '#2B85A4',
    activeText: '#1B4F61',
  },
  {
    id: 'care',
    label: 'Care',
    activeBg: '#EFEDFA',
    activeBorder: '#6854CE',
    activeText: '#44358F',
  },
];

function getLoadTone(level: MentalLoadLevel) {
  if (level >= 4) {
    return { dot: '#C44332', bg: '#FBECE8', text: '#8E3522' };
  }
  if (level === 3) {
    return { dot: '#D59C43', bg: '#FBF2DE', text: '#7A5216' };
  }
  return { dot: '#356059', bg: '#E5F2EC', text: '#234A42' };
}

const LOAD_OPTIONS: Array<{ value: MentalLoadLevel; short: string; label: string }> = [
  { value: 1, short: '1', label: 'Santai' },
  { value: 2, short: '2', label: 'Ringan' },
  { value: 3, short: '3', label: 'Sedang' },
  { value: 4, short: '4', label: 'Berat' },
  { value: 5, short: '5', label: 'Sangat Berat' },
];

function getCategoryLabel(category: CalendarCategoryId): string {
  if (category === 'fokus') return 'Fokus';
  if (category === 'meeting') return 'Kerja';
  if (category === 'rehat') return 'Rehat';
  return 'Care';
}

function getEventSourceLabel(evt: CalendarEventItem): string {
  if (evt.source === 'custom') return 'Kalender Pribadi';
  if (evt.source === 'care') return 'Sesi Care · Privat';
  if (evt.source === 'break') return 'Ritme Istirahat';
  return evt.subtitleTag || 'Plan Harian';
}

function createEmptyDraft(startTime?: string | null) {
  const start = startTime || '15:30';
  const duration = startTime ? 60 : 45;
  const endM = Math.min(23 * 60 + 55, hhmmToMinutes(start) + duration);
  return {
    id: undefined as string | undefined,
    title: '',
    startTime: start,
    endTime: minutesToHhmm(endM),
    category: 'fokus' as CalendarCategoryId,
    mentalLoad: 3 as MentalLoadLevel,
    note: '',
  };
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(val, min), max);
}

function computePopoverCoords(
  anchorRect: DOMRect | null,
  popWidth: number,
  popHeight: number,
): PopoverCoords {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 12;
  const gap = 10;

  if (!anchorRect || (anchorRect.width === 0 && anchorRect.height === 0)) {
    return {
      top: Math.max(margin, Math.round((vh - popHeight) / 2)),
      left: Math.max(margin, Math.round((vw - popWidth) / 2)),
      caretPlacement: 'none',
      caretOffset: 0,
      centered: true,
    };
  }

  const ax = anchorRect.left + anchorRect.width / 2;
  const ay = anchorRect.top + anchorRect.height / 2;

  // Prefer placing directly above the clicked cell/event (matching calendar popover convention).
  if (anchorRect.top - gap - popHeight >= margin) {
    const left = clamp(ax - popWidth / 2, margin, vw - popWidth - margin);
    return {
      top: Math.round(anchorRect.top - gap - popHeight),
      left: Math.round(left),
      caretPlacement: 'bottom',
      caretOffset: Math.round(clamp(ax - left, 22, popWidth - 22)),
      centered: false,
    };
  }

  // Next, try below the clicked element.
  if (anchorRect.bottom + gap + popHeight <= vh - margin) {
    const left = clamp(ax - popWidth / 2, margin, vw - popWidth - margin);
    return {
      top: Math.round(anchorRect.bottom + gap),
      left: Math.round(left),
      caretPlacement: 'top',
      caretOffset: Math.round(clamp(ax - left, 22, popWidth - 22)),
      centered: false,
    };
  }

  // On wider viewports, try beside the clicked element so we don't cover it.
  if (vw >= 768) {
    if (anchorRect.right + gap + popWidth <= vw - margin) {
      const top = clamp(ay - popHeight / 2, margin, vh - popHeight - margin);
      return {
        top: Math.round(top),
        left: Math.round(anchorRect.right + gap),
        caretPlacement: 'left',
        caretOffset: Math.round(clamp(ay - top, 22, popHeight - 22)),
        centered: false,
      };
    }

    if (anchorRect.left - gap - popWidth >= margin) {
      const top = clamp(ay - popHeight / 2, margin, vh - popHeight - margin);
      return {
        top: Math.round(top),
        left: Math.round(anchorRect.left - gap - popWidth),
        caretPlacement: 'right',
        caretOffset: Math.round(clamp(ay - top, 22, popHeight - 22)),
        centered: false,
      };
    }
  }

  // Tight viewport fallback: clamp cleanly within viewport bounds.
  const spaceAbove = anchorRect.top - margin;
  const spaceBelow = vh - anchorRect.bottom - margin;
  const rawTop =
    spaceAbove >= spaceBelow
      ? anchorRect.top - gap - popHeight
      : anchorRect.bottom + gap;
  const clampedTop = clamp(rawTop, margin, vh - popHeight - margin);
  const left = clamp(ax - popWidth / 2, margin, vw - popWidth - margin);

  return {
    top: Math.round(clampedTop),
    left: Math.round(left),
    caretPlacement: 'none',
    caretOffset: 0,
    centered: false,
  };
}

export function KalenderDayModal({
  openDate,
  anchorEl,
  todayIso,
  workDays,
  workEnd,
  timezone,
  onboardingProfile: _onboardingProfile,
  dayPlan,
  dayEvents,
  initialFocusedEvent,
  initialEditEvent,
  initialCreateMode = false,
  initialStartTime = null,
  onClose,
  onSaveEvent,
  onDeleteEvent,
  onOpenFullDayView,
}: KalenderDayModalProps) {
  const scheduledEvents = dayEvents.filter((evt) => evt.source !== 'break');
  const [mode, setMode] = useState<PopoverMode>('event');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [draft, setDraft] = useState(createEmptyDraft);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loadMenuOpen, setLoadMenuOpen] = useState(false);

  const popoverRef = useRef<HTMLDivElement>(null);
  const loadMenuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = window.setTimeout(() => setConfirmDeleteId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmDeleteId]);

  useEffect(() => {
    setConfirmDeleteId(null);
    setLoadMenuOpen(false);
  }, [openDate, mode, selectedEventId]);

  useEffect(() => {
    if (!loadMenuOpen) return;
    function handleOutside(event: MouseEvent) {
      if (loadMenuRef.current && !loadMenuRef.current.contains(event.target as Node)) {
        setLoadMenuOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setLoadMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [loadMenuOpen]);

  // Sync mode only when opening a new date/target from parent.
  useEffect(() => {
    if (!openDate) {
      setCoords(null);
      return;
    }
    setFormError(null);

    if (initialEditEvent && initialEditEvent.source === 'custom') {
      setDraft({
        id: initialEditEvent.id,
        title: initialEditEvent.title,
        startTime: initialEditEvent.startTime,
        endTime: initialEditEvent.endTime,
        category: initialEditEvent.category === 'meeting' ? 'fokus' : initialEditEvent.category,
        mentalLoad: initialEditEvent.mentalLoad,
        note: initialEditEvent.note,
      });
      setSelectedEventId(initialEditEvent.id);
      setMode('form');
      return;
    }

    if (initialFocusedEvent) {
      setSelectedEventId(initialFocusedEvent.id);
      setMode('event');
      return;
    }

    if (initialCreateMode) {
      setDraft(createEmptyDraft(initialStartTime));
      setSelectedEventId(null);
      setMode('form');
      return;
    }

    setDraft(createEmptyDraft(initialStartTime));
    if (scheduledEvents.length === 0) {
      setSelectedEventId(null);
      setMode('form');
    } else if (scheduledEvents.length === 1 && scheduledEvents[0]) {
      setSelectedEventId(scheduledEvents[0].id);
      setMode('event');
    } else {
      setSelectedEventId(null);
      setMode('day-list');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openDate, initialEditEvent, initialFocusedEvent, initialCreateMode, initialStartTime, anchorEl]);

  const updatePosition = useCallback(() => {
    const el = popoverRef.current;
    if (!el || !openDate) return;
    const popRect = el.getBoundingClientRect();
    const popWidth = popRect.width || Math.min(388, window.innerWidth - 24);
    const popHeight = popRect.height || 260;
    const anchorRect =
      anchorEl && anchorEl.isConnected ? anchorEl.getBoundingClientRect() : null;
    setCoords(computePopoverCoords(anchorRect, popWidth, popHeight));
  }, [anchorEl, openDate]);

  useLayoutEffect(() => {
    if (!openDate) return;
    updatePosition();
  }, [openDate, mode, selectedEventId, formError, scheduledEvents.length, updatePosition]);

  useEffect(() => {
    if (!openDate) return;
    const el = popoverRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updatePosition());
      observer.observe(el);
    }
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [openDate, updatePosition]);

  useEffect(() => {
    if (!openDate) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (document.querySelector('[data-time-picker-dialog="true"]')) return;
      onClose();
    }

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('[data-time-picker-dialog="true"]')) return;
      // Let clicking another calendar date/event trigger re-anchor directly without flicker.
      if (target.closest('[data-calendar-trigger="true"]')) return;
      onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [openDate, onClose]);

  if (!openDate) return null;

  const tzLabel = getTimezoneShortLabel(timezone);
  const isToday = openDate === todayIso;
  const isOffDay = !workDays.includes(getIsoWeekday(openDate));
  const isEditing = Boolean(draft.id);

  const activeEvent =
    dayEvents.find((evt) => evt.id === selectedEventId) ??
    scheduledEvents[0] ??
    null;

  function openNewForm() {
    setDraft(createEmptyDraft());
    setFormError(null);
    setMode('form');
  }

  function openEditForm(evt: CalendarEventItem) {
    setDraft({
      id: evt.id,
      title: evt.title,
      startTime: evt.startTime,
      endTime: evt.endTime,
      category: evt.category === 'meeting' ? 'fokus' : evt.category,
      mentalLoad: evt.mentalLoad,
      note: evt.note,
    });
    setFormError(null);
    setMode('form');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!openDate) return;
    const cleanedTitle = draft.title.trim();
    if (cleanedTitle.length < 2) {
      setFormError('Judul acara minimal 2 karakter ya.');
      return;
    }
    if (hhmmToMinutes(draft.endTime) <= hhmmToMinutes(draft.startTime)) {
      setFormError('Jam selesai harus lebih lambat dari jam mulai.');
      return;
    }

    const saved = onSaveEvent({
      id: draft.id,
      title: cleanedTitle,
      date: openDate,
      startTime: draft.startTime,
      endTime: draft.endTime,
      category: draft.category,
      mentalLoad: draft.mentalLoad,
      note: draft.note.trim(),
    });
    setDraft(createEmptyDraft());
    setFormError(null);
    if (saved && saved.id) {
      setSelectedEventId(saved.id);
      setMode('event');
    } else if (scheduledEvents.length > 0) {
      setMode('day-list');
    } else {
      onClose();
    }
  }

  function renderCaret() {
    if (!coords || coords.caretPlacement === 'none') return null;
    if (coords.caretPlacement === 'bottom') {
      return (
        <span
          aria-hidden="true"
          style={{ left: `${coords.caretOffset - 6}px` }}
          className="pointer-events-none absolute -bottom-[6px] h-3 w-3 rotate-45 border-b border-r border-[#DCE8E4] bg-white"
        />
      );
    }
    if (coords.caretPlacement === 'top') {
      return (
        <span
          aria-hidden="true"
          style={{ left: `${coords.caretOffset - 6}px` }}
          className="pointer-events-none absolute -top-[6px] h-3 w-3 rotate-45 border-l border-t border-[#DCE8E4] bg-white"
        />
      );
    }
    if (coords.caretPlacement === 'left') {
      return (
        <span
          aria-hidden="true"
          style={{ top: `${coords.caretOffset - 6}px` }}
          className="pointer-events-none absolute -left-[6px] h-3 w-3 rotate-45 border-b border-l border-[#DCE8E4] bg-white"
        />
      );
    }
    return (
      <span
        aria-hidden="true"
        style={{ top: `${coords.caretOffset - 6}px` }}
        className="pointer-events-none absolute -right-[6px] h-3 w-3 rotate-45 border-r border-t border-[#DCE8E4] bg-white"
      />
    );
  }

  const activeLoadMeta =
    LOAD_OPTIONS.find((item) => item.value === draft.mentalLoad) ?? {
      value: 3 as MentalLoadLevel,
      short: '3',
      label: 'Sedang',
    };

  return (
    <>
      {coords?.centered && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[#0F1716]/25 backdrop-blur-[1px]"
        />
      )}
      <div
        ref={popoverRef}
        role="dialog"
        aria-modal={coords?.centered ? 'true' : 'false'}
        aria-labelledby="kalender-popover-title"
        style={
          coords
            ? { top: `${coords.top}px`, left: `${coords.left}px` }
            : { top: '-9999px', left: '-9999px', visibility: 'hidden' }
        }
        className="fixed z-50 flex max-h-[calc(100dvh-24px)] w-[min(388px,calc(100vw-24px))] flex-col rounded-[14px] border border-[#DCE8E4] bg-white shadow-[0_18px_44px_rgba(17,24,23,0.14),0_4px_12px_rgba(17,24,23,0.06)]"
      >
        {renderCaret()}

      {mode === 'event' && activeEvent && (() => {
        const style = getEventVisualStyle(activeEvent);
        return (
          <div>
            <div className="flex items-start justify-between gap-2.5 px-4 pb-3 pt-3.5">
              <div className="flex min-w-0 items-stretch gap-2.5">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: style.accent }}
                  className="w-[3.5px] shrink-0 rounded-full"
                />
                <div className="min-w-0">
                  {scheduledEvents.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMode('day-list')}
                      className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#356059] hover:underline"
                    >
                      &lsaquo; Semua jadwal ({scheduledEvents.length})
                    </button>
                  )}
                  <h2
                    id="kalender-popover-title"
                    className="break-words text-[15px] font-bold leading-[20px] text-[#111817]"
                  >
                    {activeEvent.title}
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[17px] text-[#566562]">
                    {activeEvent.note || activeEvent.subtitleTag || 'Jadwal terencana'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {activeEvent.source === 'custom' && (
                  <button
                    type="button"
                    aria-label={confirmDeleteId === activeEvent.id ? 'Konfirmasi hapus acara' : 'Hapus acara'}
                    onClick={() => {
                      if (confirmDeleteId !== activeEvent.id) {
                        setConfirmDeleteId(activeEvent.id);
                        return;
                      }
                      setConfirmDeleteId(null);
                      onDeleteEvent(activeEvent.id);
                      if (scheduledEvents.length <= 1) {
                        onClose();
                      } else {
                        setMode('day-list');
                      }
                    }}
                    className={`inline-flex h-8 items-center justify-center rounded-[8px] transition-colors ${
                      confirmDeleteId === activeEvent.id
                        ? 'bg-[#8E3522] px-2.5 text-[11px] font-bold text-white hover:bg-[#752B1B]'
                        : 'w-8 bg-[#FBECE8] text-[#8E3522] hover:bg-[#F5DCD5]'
                    }`}
                  >
                    {confirmDeleteId === activeEvent.id ? (
                      <span>Hapus?</span>
                    ) : (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Tutup pop up"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[17px] font-semibold text-[#566562] transition-colors hover:bg-[#F3F7F6] hover:text-[#111817]"
                >
                  &times;
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#EEF3F1] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-[#4B5B58]">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0 text-[#566562]"
                >
                  <rect
                    x="3.5"
                    y="4.5"
                    width="17"
                    height="16"
                    rx="2.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M8 2.5v3M16 2.5v3M3.5 9.5h17"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="truncate">{formatFullIndonesianDate(activeEvent.date)}</span>
              </div>
              <span className="shrink-0 font-uwind-mono text-[12px] font-bold text-[#111817] tabular">
                {activeEvent.startTime} - {activeEvent.endTime} {tzLabel}
              </span>
            </div>

            <div className="space-y-2 border-t border-[#EEF3F1] px-4 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#566562]">Kategori</span>
                <span
                  style={{ backgroundColor: style.bg, color: style.metaColor }}
                  className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-[11.5px] font-semibold"
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: style.accent }}
                    className="h-1.5 w-1.5 rounded-full"
                  />
                  {getCategoryLabel(activeEvent.category)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#566562]">Beban &amp; Sumber</span>
                <span className="text-right text-[12px] font-semibold text-[#111817]">
                  {getMentalLoadText(activeEvent.mentalLoad)} ({activeEvent.mentalLoad}/5) &middot;{' '}
                  {getEventSourceLabel(activeEvent)}
                  {activeEvent.status === 'done' ? ' · Selesai' : ''}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-[#EEF3F1] px-3.5 py-2.5">
              {activeEvent.source === 'custom' ? (
                <button
                  type="button"
                  onClick={() => openEditForm(activeEvent)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F8F7]"
                >
                  <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Edit Acara
                </button>
              ) : activeEvent.source === 'care' ? (
                <Link
                  to="/care?view=sessions"
                  onClick={onClose}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#234A42] transition-colors hover:bg-[#F5F8F7]"
                >
                  Buka Care
                </Link>
              ) : onOpenFullDayView ? (
                <button
                  type="button"
                  onClick={() => onOpenFullDayView(activeEvent.date)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F8F7]"
                >
                  Buka Mode Hari
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F8F7]"
                >
                  Tutup
                </button>
              )}

              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F8F7]"
              >
                <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
                  <path
                    d="M12 8.5v7M8.5 12h7"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
                Tambah Acara
              </button>
            </div>
          </div>
        );
      })()}

      {mode === 'day-list' && (
        <div>
          <div className="flex items-start justify-between gap-2 px-4 pb-3 pt-3.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2
                  id="kalender-popover-title"
                  className="text-[14.5px] font-bold leading-[20px] text-[#111817]"
                >
                  {formatFullIndonesianDate(openDate)}
                </h2>
                {isToday && (
                  <span className="inline-flex items-center rounded-[5px] bg-[#2F5952] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    Hari Ini
                  </span>
                )}
                {!isToday && isOffDay && (
                  <span className="inline-flex items-center rounded-[5px] bg-[#EEF4F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5B58]">
                    Libur
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] text-[#566562]">
                {scheduledEvents.length} jadwal &middot; Tutup hari {workEnd} {tzLabel}
              </p>
            </div>

            <button
              type="button"
              aria-label="Tutup pop up"
              onClick={onClose}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[17px] font-semibold text-[#566562] transition-colors hover:bg-[#F3F7F6] hover:text-[#111817]"
            >
              &times;
            </button>
          </div>

          {dayPlan?.ai_summary && (
            <div className="border-t border-[#EEF3F1] bg-[#F7FAF9] px-4 py-2 text-[11.5px] leading-[16px] text-[#354643]">
              <span className="font-semibold text-[#234A42]">Piko:</span> &ldquo;
              {dayPlan.ai_summary}&rdquo;
            </div>
          )}

          <div className="max-h-[216px] divide-y divide-[#F1F5F3] overflow-y-auto border-t border-[#EEF3F1]">
            {scheduledEvents.map((evt) => {
              const style = getEventVisualStyle(evt);
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => {
                    setSelectedEventId(evt.id);
                    setMode('event');
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-[#F7FAF9]"
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: style.accent }}
                    className="h-7 w-[3px] shrink-0 rounded-full"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-[#111817]">{evt.title}</p>
                    <p className="mt-0.5 truncate font-uwind-mono text-[11px] text-[#566562] tabular">
                      {evt.startTime}-{evt.endTime} &middot; {getCategoryLabel(evt.category)} &middot;{' '}
                      {getMentalLoadText(evt.mentalLoad)}
                    </p>
                  </div>
                  <span aria-hidden="true" className="text-[15px] font-semibold text-[#5C6E6A]">
                    &rsaquo;
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-[#EEF3F1] px-3.5 py-2.5">
            {onOpenFullDayView ? (
              <button
                type="button"
                onClick={() => onOpenFullDayView(openDate)}
                className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F8F7]"
              >
                Buka Mode Hari
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F8F7]"
              >
                Tutup
              </button>
            )}
            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-[9px] bg-[#2F5952] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              + Tambah Acara
            </button>
          </div>
        </div>
      )}

      {mode === 'form' && (() => {
        const loadTone = getLoadTone(draft.mentalLoad);

        return (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <h2
                id="kalender-popover-title"
                className="text-[14.5px] font-bold leading-[20px] tracking-[-0.01em] text-[#111817]"
              >
                {isEditing ? 'Edit Acara' : 'Tambah Acara'}
              </h2>

              <div className="flex shrink-0 items-center gap-1">
                {isEditing && draft.id && (
                  <button
                    type="button"
                    aria-label={confirmDeleteId === draft.id ? 'Konfirmasi hapus acara' : 'Hapus acara'}
                    onClick={() => {
                      if (confirmDeleteId !== draft.id) {
                        setConfirmDeleteId(draft.id!);
                        return;
                      }
                      setConfirmDeleteId(null);
                      onDeleteEvent(draft.id!);
                      if (scheduledEvents.length <= 1) {
                        onClose();
                      } else {
                        setDraft(createEmptyDraft());
                        setFormError(null);
                        setMode('day-list');
                      }
                    }}
                    className={`inline-flex h-8 items-center justify-center rounded-[8px] transition-colors ${
                      confirmDeleteId === draft.id
                        ? 'bg-[#8E3522] px-2.5 text-[11px] font-bold text-white hover:bg-[#752B1B]'
                        : 'w-8 bg-[#FBECE8] text-[#8E3522] hover:bg-[#F5DCD5]'
                    }`}
                  >
                    {confirmDeleteId === draft.id ? (
                      <span>Hapus?</span>
                    ) : (
                      <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Tutup pop up"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[#566562] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </div>

            <div className="max-h-[calc(100dvh-150px)] overflow-y-auto border-t border-[#EEF3F1] px-4 py-3">
              <div className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-2.5">
                <label
                  htmlFor="kalender-modal-title"
                  className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#566562]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <path
                      d="M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Judul</span>
                </label>
                <input
                  id="kalender-modal-title"
                  type="text"
                  maxLength={120}
                  value={draft.title}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, title: e.target.value }));
                    setFormError(null);
                  }}
                  placeholder="Review tugas..."
                  className="h-9 w-full rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[13px] font-semibold text-[#111817] placeholder:font-normal placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/20"
                />

                <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#566562]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                  <span>Kategori</span>
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const active = draft.category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraft((prev) => ({ ...prev, category: opt.id }))}
                        style={
                          active
                            ? {
                                backgroundColor: opt.activeBg,
                                borderColor: opt.activeBorder,
                                color: opt.activeText,
                              }
                            : undefined
                        }
                        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] border text-[12px] transition-colors ${
                          active
                            ? 'font-semibold'
                            : 'border-[#DCE8E4] bg-white font-medium text-[#4B5B58] hover:bg-[#F7FAF9] hover:text-[#111817]'
                        }`}
                      >
                        {opt.id === 'fokus' && (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
                            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
                          </svg>
                        )}
                        {opt.id === 'rehat' && (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path
                              d="M5 12h11a4 4 0 0 1 0 8H8a3 3 0 0 1-3-3v-5Zm11 2h2a2 2 0 0 1 0 4h-2"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                        {opt.id === 'care' && (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path
                              d="M12 20s-7-4.4-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.6 12 20 12 20Z"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#566562]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
                    <path d="M8 3v4M16 3v4M3.5 9.5h17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                  <span>Tanggal</span>
                </span>
                <div className="flex h-9 items-center justify-between gap-2 rounded-[9px] border border-[#DCE8E4] bg-[#FAFDFC] px-3 text-[12.5px] font-medium text-[#111817]">
                  <span className="truncate">{formatFullIndonesianDate(openDate)}</span>
                  {(isToday || isOffDay) && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isToday ? 'bg-[#2F5952] text-white' : 'bg-[#EEF4F2] text-[#4B5B58]'
                      }`}
                    >
                      {isToday ? 'Hari Ini' : 'Libur'}
                    </span>
                  )}
                </div>

                <label
                  htmlFor="kalender-modal-start"
                  className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#566562]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
                    <path d="M12 7.5V12l3 1.8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                  <span>Waktu</span>
                </label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
                  <StyledTimePicker
                    id="kalender-modal-start"
                    value={draft.startTime}
                    tzLabel={tzLabel}
                    compact
                    align="left"
                    mode="start"
                    onChange={(startTime) => {
                      setDraft((prev) => {
                        const prevDuration = Math.max(
                          15,
                          hhmmToMinutes(prev.endTime) - hhmmToMinutes(prev.startTime),
                        );
                        const nextStartM = hhmmToMinutes(startTime);
                        const nextEndTime = minutesToHhmm(
                          Math.min(23 * 60 + 55, nextStartM + prevDuration),
                        );
                        return { ...prev, startTime, endTime: nextEndTime };
                      });
                      setFormError(null);
                    }}
                  />

                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#5C6E6A]"
                  >
                    <path
                      d="M3 8H13M13 8L9.5 4.5M13 8L9.5 11.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>

                  <StyledTimePicker
                    id="kalender-modal-end"
                    value={draft.endTime}
                    tzLabel={tzLabel}
                    compact
                    align="right"
                    mode="end"
                    referenceStart={draft.startTime}
                    onChange={(endTime) => {
                      setDraft((prev) => ({ ...prev, endTime }));
                      setFormError(null);
                    }}
                  />
                </div>

                <label
                  htmlFor="kalender-modal-note"
                  className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#566562]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                  <span>Catatan</span>
                </label>
                <input
                  id="kalender-modal-note"
                  type="text"
                  maxLength={500}
                  value={draft.note}
                  onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Tambah catatan..."
                  className="h-9 w-full rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12.5px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/20"
                />

                <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#566562]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <path
                      d="M12 4a8 8 0 0 0-8 8c0 2.1.8 4 2.1 5.4M12 4a8 8 0 0 1 8 8c0 2.1-.8 4-2.1 5.4M12 12l3.5-3.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Beban</span>
                </span>
                <div ref={loadMenuRef} className="relative flex items-center">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={loadMenuOpen}
                    onClick={() => setLoadMenuOpen((prev) => !prev)}
                    className="inline-flex h-8.5 items-center gap-2 rounded-[9px] border border-[#DCE8E4] bg-white px-3 text-[12px] font-semibold text-[#111817] transition-colors hover:border-[#8DA5A0]"
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: loadTone.dot }}
                      className="h-2 w-2 rounded-full"
                    />
                    <span>
                      {activeLoadMeta.short} &middot; {activeLoadMeta.label}
                    </span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      className={`text-[#566562] transition-transform duration-150 ${
                        loadMenuOpen ? 'rotate-180' : ''
                      }`}
                    >
                      <path
                        d="M6 9L12 15L18 9"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>

                  {loadMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Pilih beban mental"
                      className="absolute bottom-[calc(100%+6px)] left-0 z-30 w-[184px] rounded-[11px] border border-[#D4E4DF] bg-white p-1 shadow-[0_14px_32px_rgba(17,24,23,0.16)]"
                    >
                      {LOAD_OPTIONS.map((opt) => {
                        const active = draft.mentalLoad === opt.value;
                        const optTone = getLoadTone(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setDraft((prev) => ({ ...prev, mentalLoad: opt.value }));
                              setLoadMenuOpen(false);
                            }}
                            className={`flex h-8 w-full items-center justify-between rounded-[7px] px-2.5 text-left text-[12px] transition-colors ${
                              active
                                ? 'bg-[#E5F2EC] font-bold text-[#234A42]'
                                : 'font-medium text-[#111817] hover:bg-[#F3F8F6]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: optTone.dot }}
                                className="h-2 w-2 rounded-full"
                              />
                              <span>
                                {opt.short} &middot; {opt.label}
                              </span>
                            </span>
                            {active && (
                              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path
                                  d="M3.5 8.2L6.5 11.2L12.5 5"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mt-2.5 rounded-[8px] border border-[#EABEB4] bg-[#FBECE8] px-3 py-1.5 text-[12px] font-medium text-[#7D3022]"
                >
                  {formError}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#EEF3F1] px-4 py-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraft(createEmptyDraft());
                  setFormError(null);
                  if (scheduledEvents.length > 0) {
                    setMode(
                      scheduledEvents.length === 1 || (isEditing && activeEvent)
                        ? 'event'
                        : 'day-list',
                    );
                  } else {
                    onClose();
                  }
                }}
                className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#DCE8E4] bg-white px-3.5 text-[12.5px] font-semibold text-[#4B5B58] transition-colors hover:bg-[#F2F7F5] hover:text-[#111817]"
              >
                {scheduledEvents.length > 0 ? 'Batal' : 'Tutup'}
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center rounded-[9px] bg-[#2F5952] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
              >
                Simpan
              </button>
            </div>
          </form>
        );
      })()}
      </div>
    </>
  );
}
