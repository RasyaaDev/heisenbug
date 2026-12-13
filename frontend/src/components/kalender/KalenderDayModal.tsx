import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { MentalLoadLevel, OnboardingProfile, PlanHistoryItem } from '../../types/api';
import { formatFullIndonesianDate } from '../../utils/dashboardUtils';
import {
  checkSlotRhythmSafety,
  getEventVisualStyle,
  getIsoWeekday,
  getMentalLoadText,
  hhmmToMinutes,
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
  todayIso: string;
  workDays: number[];
  workEnd: string;
  timezone: string;
  onboardingProfile: OnboardingProfile | null;
  dayPlan: PlanHistoryItem | null;
  dayEvents: CalendarEventItem[];
  initialEditEvent: CalendarEventItem | null;
  onClose: () => void;
  onSaveEvent: (input: KalenderModalEventInput) => void;
  onDeleteEvent: (eventId: string) => void;
}

const CATEGORY_OPTIONS: Array<{
  id: CalendarCategoryId;
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  idleBg: string;
  idleText: string;
}> = [
  {
    id: 'fokus',
    label: 'Fokus',
    activeBg: '#E4F2EC',
    activeBorder: '#2F5952',
    activeText: '#234A42',
    idleBg: '#F4F8F6',
    idleText: '#2E564F',
  },
  {
    id: 'meeting',
    label: 'Kerja',
    activeBg: '#FBF2DE',
    activeBorder: '#D59C43',
    activeText: '#7A5216',
    idleBg: '#FAF6EB',
    idleText: '#7A5216',
  },
  {
    id: 'rehat',
    label: 'Rehat',
    activeBg: '#E3F2F8',
    activeBorder: '#3B7F97',
    activeText: '#1B4F61',
    idleBg: '#EFF7FA',
    idleText: '#1B576C',
  },
  {
    id: 'care',
    label: 'Care',
    activeBg: '#E4F2EE',
    activeBorder: '#2F5952',
    activeText: '#234A42',
    idleBg: '#F2F7F5',
    idleText: '#2F5952',
  },
];

const LOAD_OPTIONS: Array<{ value: MentalLoadLevel; label: string }> = [
  { value: 1, label: '1 · Santai' },
  { value: 2, label: '2 · Ringan' },
  { value: 3, label: '3 · Sedang' },
  { value: 4, label: '4 · Berat' },
  { value: 5, label: '5 · Sangat Berat' },
];

function createEmptyDraft() {
  return {
    id: undefined as string | undefined,
    title: '',
    startTime: '15:30',
    endTime: '16:15',
    category: 'meeting' as CalendarCategoryId,
    mentalLoad: 3 as MentalLoadLevel,
    note: '',
  };
}

export function KalenderDayModal({
  openDate,
  todayIso,
  workDays,
  workEnd,
  timezone,
  onboardingProfile,
  dayPlan,
  dayEvents,
  initialEditEvent,
  onClose,
  onSaveEvent,
  onDeleteEvent,
}: KalenderDayModalProps) {
  const scheduledEvents = dayEvents.filter((evt) => evt.source !== 'break');
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState(createEmptyDraft);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!openDate) return;
    setFormError(null);
    if (initialEditEvent && initialEditEvent.source === 'custom') {
      setDraft({
        id: initialEditEvent.id,
        title: initialEditEvent.title,
        startTime: initialEditEvent.startTime,
        endTime: initialEditEvent.endTime,
        category: initialEditEvent.category,
        mentalLoad: initialEditEvent.mentalLoad,
        note: initialEditEvent.note,
      });
      setFormOpen(true);
      return;
    }
    setDraft(createEmptyDraft());
    setFormOpen(scheduledEvents.length === 0);
  }, [openDate, initialEditEvent]);

  useEffect(() => {
    if (!openDate) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      // Let an open time-picker popover dismiss before closing the modal itself.
      if (document.querySelector('[data-time-picker-dialog="true"]')) return;
      onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDate, onClose]);

  if (!openDate) return null;

  const tzLabel = getTimezoneShortLabel(timezone);
  const isToday = openDate === todayIso;
  const isOffDay = !workDays.includes(getIsoWeekday(openDate));
  const isEditing = Boolean(draft.id);
  const slotSafety = checkSlotRhythmSafety(
    draft.startTime,
    draft.endTime,
    onboardingProfile,
    timezone,
  );

  function openNewForm() {
    setDraft(createEmptyDraft());
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(evt: CalendarEventItem) {
    setDraft({
      id: evt.id,
      title: evt.title,
      startTime: evt.startTime,
      endTime: evt.endTime,
      category: evt.category,
      mentalLoad: evt.mentalLoad,
      note: evt.note,
    });
    setFormError(null);
    setFormOpen(true);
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

    onSaveEvent({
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
    setFormOpen(false);
  }

  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111817]/40 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="kalender-day-modal-title"
        className="flex max-h-[90dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-[14px] border border-[#DCE8E4] bg-white shadow-[0_22px_54px_rgba(17,24,23,0.2)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EAF1EF] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="kalender-day-modal-title"
                className="text-[17px] font-bold leading-[22px] tracking-[-0.01em] text-[#111817]"
              >
                {formatFullIndonesianDate(openDate)}
              </h2>
              {isToday && (
                <span className="inline-flex items-center rounded-[6px] bg-[#2F5952] px-2 py-0.5 text-[11px] font-bold text-white">
                  Hari Ini
                </span>
              )}
              {!isToday && isOffDay && (
                <span className="inline-flex items-center rounded-[6px] bg-[#EEF4F2] px-2 py-0.5 text-[11px] font-semibold text-[#4B5B58]">
                  Hari Libur
                </span>
              )}
            </div>
            <p className="mt-1 text-[12.5px] text-[#566562]">
              {scheduledEvents.length > 0
                ? `${scheduledEvents.length} jadwal tercatat · Batas tutup hari ${workEnd} ${tzLabel}`
                : `Belum ada jadwal · Batas tutup hari ${workEnd} ${tzLabel}`}
            </p>
          </div>

          <button
            type="button"
            aria-label="Tutup detail hari"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[#E3ECE9] bg-[#F7FAF9] text-[18px] font-semibold text-[#4B5B58] transition-colors hover:bg-[#EAF2EE] hover:text-[#111817]"
          >
            &times;
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {dayPlan?.ai_summary && (
            <div className="rounded-[8px] border border-[#DCEAE4] bg-[#F2F8F5] px-3.5 py-2.5">
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#2F5952]">
                Ringkasan Plan Hari Ini
              </p>
              <p className="mt-1 text-[12.5px] leading-[18px] text-[#223531]">
                &ldquo;{dayPlan.ai_summary}&rdquo;
              </p>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-bold text-[#111817]">
                Detail Jadwal ({scheduledEvents.length})
              </h3>
              {!formOpen && (
                <button
                  type="button"
                  onClick={openNewForm}
                  className="inline-flex h-9 items-center justify-center rounded-[8px] bg-[#E5B35C] px-3 text-[12.5px] font-bold text-[#1E1608] transition-colors hover:bg-[#DDA84C]"
                >
                  + Tambah Acara
                </button>
              )}
            </div>

            {scheduledEvents.length === 0 ? (
              <div className="mt-2.5 rounded-[8px] border border-dashed border-[#D4E3DE] bg-[#F8FBFA] px-4 py-4 text-center text-[12.5px] text-[#566562]">
                Hari ini masih kosong. Kamu bisa langsung menambahkan acara di bawah.
              </div>
            ) : (
              <div className="mt-2.5 flex flex-col gap-2">
                {scheduledEvents.map((evt) => {
                  const style = getEventVisualStyle(evt);
                  const isBeingEdited = isEditing && draft.id === evt.id;
                  return (
                    <div
                      key={evt.id}
                      style={{
                        backgroundColor: style.bg,
                        borderColor: isBeingEdited ? '#2F5952' : style.border,
                      }}
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-[8px] border px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          style={{ color: style.metaColor }}
                          className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.03em]"
                        >
                          {evt.startTime}-{evt.endTime} {tzLabel} · {getMentalLoadText(evt.mentalLoad)}{' '}
                          {evt.mentalLoad}/5
                          {evt.status === 'done' ? ' · Selesai' : ''}
                        </p>
                        <p className="mt-0.5 truncate text-[13.5px] font-bold text-[#111817]">
                          {evt.title}
                        </p>
                        {evt.note && (
                          <p className="mt-0.5 line-clamp-2 text-[12px] text-[#4B5B58]">{evt.note}</p>
                        )}
                      </div>

                      {evt.source === 'custom' ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(evt)}
                            className="inline-flex h-8 items-center rounded-[6px] bg-white/85 px-2.5 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEvent(evt.id);
                              if (draft.id === evt.id) {
                                setDraft(createEmptyDraft());
                                setFormOpen(scheduledEvents.length <= 1);
                              }
                            }}
                            className="inline-flex h-8 items-center rounded-[6px] bg-white/85 px-2.5 text-[12px] font-semibold text-[#8E3522] transition-colors hover:bg-white"
                          >
                            Hapus
                          </button>
                        </div>
                      ) : evt.source === 'care' ? (
                        <Link
                          to="/care?view=sessions"
                          onClick={onClose}
                          className="inline-flex h-8 shrink-0 items-center rounded-[6px] bg-white/85 px-2.5 text-[12px] font-semibold text-[#234A42] transition-colors hover:bg-white"
                        >
                          Buka Care
                        </Link>
                      ) : (
                        <span
                          style={{ color: style.metaColor }}
                          className="shrink-0 text-[11.5px] font-semibold"
                        >
                          {evt.subtitleTag || 'Plan Harian'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {formOpen && (
            <form
              onSubmit={handleSubmit}
              className="space-y-3.5 rounded-[10px] border border-[#DCE8E4] bg-[#F9FCFB] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-bold text-[#111817]">
                  {isEditing ? 'Edit Acara' : 'Tambah Acara'}
                </h3>
                {scheduledEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(createEmptyDraft());
                      setFormError(null);
                      setFormOpen(false);
                    }}
                    className="text-[12px] font-semibold text-[#566562] hover:text-[#111817]"
                  >
                    Tutup Form
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="kalender-modal-title"
                  className="block text-[12.5px] font-bold text-[#111817]"
                >
                  Judul Acara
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
                  placeholder="Misal: Review rancangan atau sesi fokus tugas"
                  className="mt-1.5 h-11 w-full rounded-[8px] border border-[#BFD2CC] bg-white px-3.5 text-[13.5px] font-medium text-[#111817] placeholder:text-[#7A8A87] focus:border-[#2F5952] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="kalender-modal-start"
                    className="block text-[12.5px] font-bold text-[#111817]"
                  >
                    Jam Mulai
                  </label>
                  <div className="mt-1.5">
                    <StyledTimePicker
                      id="kalender-modal-start"
                      value={draft.startTime}
                      tzLabel={tzLabel}
                      onChange={(startTime) => {
                        setDraft((prev) => ({ ...prev, startTime }));
                        setFormError(null);
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="kalender-modal-end"
                    className="block text-[12.5px] font-bold text-[#111817]"
                  >
                    Jam Selesai
                  </label>
                  <div className="mt-1.5">
                    <StyledTimePicker
                      id="kalender-modal-end"
                      value={draft.endTime}
                      tzLabel={tzLabel}
                      onChange={(endTime) => {
                        setDraft((prev) => ({ ...prev, endTime }));
                        setFormError(null);
                      }}
                    />
                  </div>
                </div>
              </div>

              <p
                className={`rounded-[8px] px-3 py-2 text-[12px] font-medium ${
                  slotSafety.safe
                    ? 'bg-[#E8F3EE] text-[#234A42]'
                    : 'bg-[#FBF2DE] text-[#7A5216]'
                }`}
              >
                {slotSafety.headline} {slotSafety.detail}
              </p>

              <div>
                <p className="text-[12.5px] font-bold text-[#111817]">Kategori</p>
                <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const active = draft.category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraft((prev) => ({ ...prev, category: opt.id }))}
                        style={{
                          backgroundColor: active ? opt.activeBg : opt.idleBg,
                          borderColor: active ? opt.activeBorder : 'transparent',
                          color: active ? opt.activeText : opt.idleText,
                        }}
                        className="flex h-10 items-center justify-center rounded-[8px] border-2 px-2.5 text-[12.5px] font-bold transition-colors"
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[12.5px] font-bold text-[#111817]">Beban Mental</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {LOAD_OPTIONS.map((opt) => {
                    const active = draft.mentalLoad === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraft((prev) => ({ ...prev, mentalLoad: opt.value }))}
                        className={`inline-flex h-9 items-center rounded-[8px] border px-2.5 text-[12px] font-semibold transition-colors ${
                          active
                            ? 'border-[#D59C43] bg-[#FBF2DE] font-bold text-[#7A5216]'
                            : 'border-[#E2ECE9] bg-white text-[#4B5B58] hover:bg-[#EFF5F1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="kalender-modal-note"
                  className="block text-[12.5px] font-bold text-[#111817]"
                >
                  Catatan Singkat (Opsional)
                </label>
                <textarea
                  id="kalender-modal-note"
                  rows={2}
                  maxLength={500}
                  value={draft.note}
                  onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Poin penting atau persiapan singkat..."
                  className="mt-1.5 w-full resize-none rounded-[8px] border border-[#DCE7E4] bg-white px-3 py-2 text-[13px] leading-[19px] text-[#111817] placeholder:text-[#7A8A87] focus:border-[#2F5952] focus:outline-none"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#EABEB4] bg-[#FBECE8] px-3 py-2 text-[12.5px] font-medium text-[#7D3022]"
                >
                  {formError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div>
                  {isEditing && draft.id && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEvent(draft.id!);
                        setDraft(createEmptyDraft());
                        setFormError(null);
                        setFormOpen(scheduledEvents.length <= 1);
                      }}
                      className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#FBECE8] px-3.5 text-[12.5px] font-bold text-[#8E3522] transition-colors hover:bg-[#F7DDD6]"
                    >
                      Hapus Acara
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {scheduledEvents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(createEmptyDraft());
                        setFormError(null);
                        setFormOpen(false);
                      }}
                      className="inline-flex h-10 items-center justify-center rounded-[8px] border border-[#DCE7E4] bg-white px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:bg-[#F3F7F6]"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741]"
                  >
                    {isEditing ? 'Simpan Perubahan' : 'Simpan Acara'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
