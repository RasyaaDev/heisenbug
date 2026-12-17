import { useEffect, useMemo, useState } from 'react';
import type {
  CareSessionFormat,
  PsychologistProfileDto,
  UpdatePsychologistProfilePayload,
} from '../../types/api';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import {
  PRACTICE_DAY_OPTIONS,
  PRACTICE_SLOT_PRESETS,
  SLOT_PERIOD_GROUPS,
  addFiftyMinutes,
} from './psychologistHelpers';

interface PsychologistAvailabilityViewProps {
  profile: PsychologistProfileDto;
  timezone: string;
  saving: boolean;
  onSave: (payload: UpdatePsychologistProfilePayload) => Promise<void>;
}

const FOCUS_RING_CLASS =
  'focus:outline-none focus-visible:border-[#2F5952] focus-visible:ring-2 focus-visible:ring-[#356059]/30';

const DAY_RHYTHM_PRESETS: Array<{ id: string; label: string; days: number[] }> = [
  { id: 'weekdays', label: 'Sen - Jum', days: [1, 2, 3, 4, 5] },
  { id: 'mon_sat', label: 'Sen - Sab', days: [1, 2, 3, 4, 5, 6] },
  { id: 'weekend', label: 'Akhir Pekan', days: [6, 7] },
];

const PERIOD_THEME: Record<
  'pagi' | 'siang' | 'sore_malam',
  { iconBg: string; iconInk: string }
> = {
  pagi: { iconBg: '#FBF2E0', iconInk: '#7A5216' },
  siang: { iconBg: '#E8F3EE', iconInk: '#234A42' },
  sore_malam: { iconBg: '#E6F2F4', iconInk: '#1B4F61' },
};

function normalizeNumbers(values: number[]): string {
  return Array.from(new Set(values))
    .sort((a, b) => a - b)
    .join(',');
}

function normalizeStrings(values: string[]): string {
  return Array.from(new Set(values))
    .sort()
    .join('|');
}

function FormatIcon({ format }: { format: CareSessionFormat }) {
  if (format === 'video') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="3"
          y="6.5"
          width="13"
          height="11"
          rx="2.5"
          stroke="currentColor"
          strokeWidth="1.9"
        />
        <path
          d="M16 10.2L21 7.5V16.5L16 13.8V10.2Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4H16.5A2.5 2.5 0 0 1 19 6.5V13.5A2.5 2.5 0 0 1 16.5 16H10L6 19.5V16H7.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PeriodIcon({ period }: { period: 'pagi' | 'siang' | 'sore_malam' }) {
  if (period === 'pagi') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 4V6.5M5.6 9.6L7.4 11.4M18.4 9.6L16.6 11.4M4 17H20"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M8 17A4 4 0 0 1 16 17"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (period === 'siang') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.9" />
        <path
          d="M12 3.5V5.5M12 18.5V20.5M3.5 12H5.5M18.5 12H20.5M6 6L7.5 7.5M16.5 16.5L18 18M18 6L16.5 7.5M7.5 16.5L6 18"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19 14.5A7.5 7.5 0 0 1 9.5 5A7.5 7.5 0 1 0 19 14.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckMiniIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 12.5L10 17L18.5 8"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PsychologistAvailabilityView({
  profile,
  timezone,
  saving,
  onSave,
}: PsychologistAvailabilityViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const [acceptingBookings, setAcceptingBookings] = useState(profile.is_accepting_bookings);
  const [days, setDays] = useState<number[]>(() => [...profile.availability.days]);
  const [slots, setSlots] = useState<string[]>(() => [...profile.availability.slots]);
  const [formats, setFormats] = useState<CareSessionFormat[]>(() => [...profile.formats]);
  const [dayNotice, setDayNotice] = useState<string | null>(null);
  const [formatNotice, setFormatNotice] = useState<string | null>(null);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setAcceptingBookings(profile.is_accepting_bookings);
    setDays([...profile.availability.days]);
    setSlots([...profile.availability.slots]);
    setFormats([...profile.formats]);
    setDayNotice(null);
    setFormatNotice(null);
    setSlotNotice(null);
    setLocalError(null);
  }, [profile]);

  const presetSlotSet = useMemo(() => new Set<string>(PRACTICE_SLOT_PRESETS), []);

  const customSlots = useMemo(() => {
    const extras = new Set<string>();
    for (const slot of profile.availability.slots) {
      if (!presetSlotSet.has(slot)) {
        extras.add(slot);
      }
    }
    for (const slot of slots) {
      if (!presetSlotSet.has(slot)) {
        extras.add(slot);
      }
    }
    return Array.from(extras).sort();
  }, [profile.availability.slots, slots, presetSlotSet]);

  const isDirty = useMemo(() => {
    if (acceptingBookings !== profile.is_accepting_bookings) return true;
    if (normalizeNumbers(days) !== normalizeNumbers(profile.availability.days)) return true;
    if (normalizeStrings(slots) !== normalizeStrings(profile.availability.slots)) return true;
    if (normalizeStrings(formats) !== normalizeStrings(profile.formats)) return true;
    return false;
  }, [acceptingBookings, days, slots, formats, profile]);

  const activeFormatSummary = useMemo(() => {
    if (formats.includes('video') && formats.includes('chat')) {
      return 'Video & Chat';
    }
    if (formats.includes('chat')) {
      return 'Chat Terstruktur';
    }
    return 'Video Call';
  }, [formats]);

  const normalizedDaysKey = useMemo(() => normalizeNumbers(days), [days]);

  function clearFeedback() {
    setDayNotice(null);
    setFormatNotice(null);
    setSlotNotice(null);
    setLocalError(null);
  }

  function applyDayPreset(presetDays: number[]) {
    clearFeedback();
    setDays([...presetDays]);
  }

  function toggleDay(dayId: number) {
    setLocalError(null);
    setFormatNotice(null);
    setSlotNotice(null);
    if (days.includes(dayId)) {
      if (days.length <= 1) {
        setDayNotice('Minimal 1 hari praktik harus tetap aktif.');
        return;
      }
      setDayNotice(null);
      setDays((prev) => prev.filter((d) => d !== dayId));
      return;
    }
    setDayNotice(null);
    setDays((prev) => [...prev, dayId].sort((a, b) => a - b));
  }

  function toggleFormat(fmt: CareSessionFormat) {
    setLocalError(null);
    setDayNotice(null);
    setSlotNotice(null);
    if (formats.includes(fmt)) {
      if (formats.length <= 1) {
        setFormatNotice('Minimal 1 format konseling harus tetap aktif.');
        return;
      }
      setFormatNotice(null);
      setFormats((prev) => prev.filter((f) => f !== fmt));
      return;
    }
    setFormatNotice(null);
    setFormats((prev) => [...prev, fmt]);
  }

  function toggleSlot(slot: string) {
    setLocalError(null);
    setDayNotice(null);
    setFormatNotice(null);
    if (slots.includes(slot)) {
      if (slots.length <= 1) {
        setSlotNotice('Minimal 1 slot jam praktik harus tetap aktif.');
        return;
      }
      setSlotNotice(null);
      setSlots((prev) => prev.filter((s) => s !== slot));
      return;
    }
    if (slots.length >= 12) {
      setSlotNotice('Maksimal 12 slot jam praktik per hari.');
      return;
    }
    setSlotNotice(null);
    setSlots((prev) => [...prev, slot].sort());
  }

  function togglePeriodGroup(groupSlots: string[]) {
    setLocalError(null);
    setDayNotice(null);
    setFormatNotice(null);
    const allActive = groupSlots.every((slot) => slots.includes(slot));
    if (allActive) {
      const remaining = slots.filter((slot) => !groupSlots.includes(slot));
      if (remaining.length === 0) {
        setSlotNotice('Minimal 1 slot jam praktik harus tetap aktif.');
        return;
      }
      setSlotNotice(null);
      setSlots(remaining);
      return;
    }
    const merged = Array.from(new Set([...slots, ...groupSlots])).sort();
    if (merged.length > 12) {
      setSlotNotice('Maksimal 12 slot jam praktik per hari.');
      return;
    }
    setSlotNotice(null);
    setSlots(merged);
  }

  function handleReset() {
    setAcceptingBookings(profile.is_accepting_bookings);
    setDays([...profile.availability.days]);
    setSlots([...profile.availability.slots]);
    setFormats([...profile.formats]);
    clearFeedback();
  }

  async function handleSave() {
    if (days.length === 0 || slots.length === 0 || formats.length === 0) {
      setLocalError('Pilih minimal 1 hari praktik, 1 slot jam, dan 1 format konseling.');
      return;
    }
    clearFeedback();
    await onSave({
      is_accepting_bookings: acceptingBookings,
      formats,
      availability: { days, slots },
    });
  }

  const weeklyCapacity = days.length * slots.length;
  const videoActive = formats.includes('video');
  const chatActive = formats.includes('chat');

  return (
    <div className="flex w-full flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#111817]">Jadwal Praktik</h1>

        <button
          type="button"
          role="switch"
          aria-checked={acceptingBookings}
          aria-label="Status penerimaan booking"
          onClick={() => {
            clearFeedback();
            setAcceptingBookings((prev) => !prev);
          }}
          className={`inline-flex min-h-[44px] h-11 shrink-0 items-center gap-2.5 rounded-full border px-4 text-[13px] font-semibold transition-colors lg:hidden ${FOCUS_RING_CLASS} ${
            acceptingBookings
              ? 'border-[#CBE0D8] bg-[#E8F3EE] text-[#234A42] hover:bg-[#DCECE4]'
              : 'border-[#DCE8E4] bg-[#F7FAF9] text-[#566562] hover:bg-[#EFF5F1]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              acceptingBookings ? 'bg-[#2F5952]' : 'bg-[#8A9B97]'
            }`}
          />
          <span>{acceptingBookings ? 'Menerima Booking' : 'Booking Dijeda'}</span>
          <span
            aria-hidden="true"
            className={`relative ml-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              acceptingBookings ? 'bg-[#2F5952]' : 'bg-[#C4D4CE]'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                acceptingBookings ? 'translate-x-[19px]' : 'translate-x-[3px]'
              }`}
            />
          </span>
        </button>
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="space-y-5">
          <section className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[15.5px] font-bold text-[#111817]">Hari praktik aktif</h2>

              <div className="flex flex-wrap items-center gap-1.5">
                {DAY_RHYTHM_PRESETS.map((preset) => {
                  const presetActive = normalizedDaysKey === normalizeNumbers(preset.days);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={presetActive}
                      onClick={() => applyDayPreset(preset.days)}
                      className={`inline-flex h-9 items-center rounded-full border px-3 text-[12px] font-semibold transition-colors ${FOCUS_RING_CLASS} ${
                        presetActive
                          ? 'border-[#2F5952] bg-[#E8F3EE] text-[#1D4A40]'
                          : 'border-[#DCE8E4] bg-[#F7FAF9] text-[#354643] hover:bg-[#EFF5F1]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
              {PRACTICE_DAY_OPTIONS.map((day) => {
                const active = days.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    aria-label={day.full}
                    aria-pressed={active}
                    onClick={() => toggleDay(day.id)}
                    className={`inline-flex min-h-[48px] h-12 items-center justify-center gap-1.5 rounded-[12px] border px-2 text-[13.5px] font-semibold transition-colors ${FOCUS_RING_CLASS} ${
                      active
                        ? 'border-[#2F5952] bg-[#2F5952] text-white hover:bg-[#234A42]'
                        : 'border-[#DDE8E4] bg-[#F8FBFA] text-[#354643] hover:border-[#BFD5CD] hover:bg-white'
                    }`}
                  >
                    {active && <CheckMiniIcon />}
                    <span>{day.short}</span>
                  </button>
                );
              })}
            </div>

            {dayNotice && (
              <p
                role="status"
                aria-live="polite"
                className="mt-3.5 rounded-[12px] border border-[#E7CE97] bg-[#FBF2E0] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7A5216]"
              >
                {dayNotice}
              </p>
            )}
          </section>

          <section className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <h2 className="text-[15.5px] font-bold text-[#111817]">Format sesi</h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={videoActive}
                onClick={() => toggleFormat('video')}
                className={`flex min-h-[44px] items-center justify-between gap-3 rounded-[16px] border p-4 text-left transition-colors ${FOCUS_RING_CLASS} ${
                  videoActive
                    ? 'border-[#2F5952] bg-[#EFF7F3]/80'
                    : 'border-[#DDE8E4] bg-[#F8FBFA] hover:border-[#BFD5CD] hover:bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${
                      videoActive ? 'bg-[#2F5952] text-white' : 'bg-[#E8F0ED] text-[#566562]'
                    }`}
                  >
                    <FormatIcon format="video" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111817]">Video Call</p>
                    <p className="mt-0.5 text-[12.5px] text-[#4B5B58]">Tatap muka privat, 50 mnt</p>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                    videoActive ? 'bg-[#E4F2EC] text-[#234A42]' : 'bg-[#EEF4F2] text-[#566562]'
                  }`}
                >
                  {videoActive ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={chatActive}
                onClick={() => toggleFormat('chat')}
                className={`flex min-h-[44px] items-center justify-between gap-3 rounded-[16px] border p-4 text-left transition-colors ${FOCUS_RING_CLASS} ${
                  chatActive
                    ? 'border-[#2F5952] bg-[#EFF7F3]/80'
                    : 'border-[#DDE8E4] bg-[#F8FBFA] hover:border-[#BFD5CD] hover:bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${
                      chatActive ? 'bg-[#2F5952] text-white' : 'bg-[#E8F0ED] text-[#566562]'
                    }`}
                  >
                    <FormatIcon format="chat" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111817]">Chat Terstruktur</p>
                    <p className="mt-0.5 text-[12.5px] text-[#4B5B58]">Berbasis teks, 50 mnt</p>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                    chatActive ? 'bg-[#E4F2EC] text-[#234A42]' : 'bg-[#EEF4F2] text-[#566562]'
                  }`}
                >
                  {chatActive ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>
            </div>

            {formatNotice && (
              <p
                role="status"
                aria-live="polite"
                className="mt-3.5 rounded-[12px] border border-[#E7CE97] bg-[#FBF2E0] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7A5216]"
              >
                {formatNotice}
              </p>
            )}
          </section>

          <section className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <h2 className="text-[15.5px] font-bold text-[#111817]">
              Slot jam praktik ({tzLabel})
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {SLOT_PERIOD_GROUPS.map((group) => {
                const theme = PERIOD_THEME[group.id];
                const allActive = group.slots.every((slot) => slots.includes(slot));
                return (
                  <div
                    key={group.id}
                    className="flex flex-col rounded-[16px] border border-[#E3ECEA] bg-[#F8FBFA] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          style={{ backgroundColor: theme.iconBg, color: theme.iconInk }}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                        >
                          <PeriodIcon period={group.id} />
                        </span>
                        <h3 className="truncate text-[13.5px] font-bold text-[#111817]">
                          {group.label}
                        </h3>
                      </div>

                      <button
                        type="button"
                        aria-label={`${allActive ? 'Reset' : 'Aktifkan semua'} ${group.label}`}
                        onClick={() => togglePeriodGroup(group.slots)}
                        className={`inline-flex h-8 shrink-0 items-center rounded-full border border-[#D4E4DE] bg-white px-2.5 text-[11px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] ${FOCUS_RING_CLASS}`}
                      >
                        {allActive ? 'Reset' : 'Semua'}
                      </button>
                    </div>

                    <div className="mt-3 flex flex-col gap-2">
                      {group.slots.map((slot) => {
                        const active = slots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleSlot(slot)}
                            className={`flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border px-3 py-2 text-left transition-colors ${FOCUS_RING_CLASS} ${
                              active
                                ? 'border-[#2F5952] bg-[#EFF7F3] text-[#111817] hover:bg-[#E4F2EC]'
                                : 'border-[#E1ECE8] bg-white text-[#4B5B58] hover:border-[#BFD5CD] hover:bg-[#F7FAF9]'
                            }`}
                          >
                            <span className="font-uwind-mono text-[12.5px] font-bold">
                              {slot} - {addFiftyMinutes(slot)}
                            </span>
                            {active && (
                              <span
                                aria-hidden="true"
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F5952] text-white"
                              >
                                <CheckMiniIcon />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {customSlots.length > 0 && (
              <div className="mt-3.5 rounded-[16px] border border-[#E3ECEA] bg-[#F8FBFA] p-3.5">
                <h3 className="text-[13.5px] font-bold text-[#111817]">Slot Tambahan</h3>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {customSlots.map((slot) => {
                    const active = slots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSlot(slot)}
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border px-3 py-2 text-left transition-colors ${FOCUS_RING_CLASS} ${
                          active
                            ? 'border-[#2F5952] bg-[#EFF7F3] text-[#111817] hover:bg-[#E4F2EC]'
                            : 'border-[#E1ECE8] bg-white text-[#4B5B58] hover:border-[#BFD5CD] hover:bg-[#F7FAF9]'
                        }`}
                      >
                        <span className="font-uwind-mono text-[12.5px] font-bold">
                          {slot} - {addFiftyMinutes(slot)}
                        </span>
                        {active && (
                          <span
                            aria-hidden="true"
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F5952] text-white"
                          >
                            <CheckMiniIcon />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {slotNotice && (
              <p
                role="status"
                aria-live="polite"
                className="mt-3.5 rounded-[12px] border border-[#E7CE97] bg-[#FBF2E0] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7A5216]"
              >
                {slotNotice}
              </p>
            )}

            {localError && (
              <div
                role="alert"
                className="mt-3.5 rounded-[12px] border border-[#F0D4CE] bg-[#FBECE8] px-3.5 py-2.5 text-[13px] font-medium text-[#8E3522]"
              >
                {localError}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4 rounded-[20px] border border-[#D8E7E1] bg-gradient-to-b from-[#F5FAF7] to-white p-5 xl:sticky xl:top-20">
          <div>
            <h2 className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#4E605C]">
              Kapasitas Mingguan
            </h2>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-uwind-mono text-[38px] font-bold leading-none tracking-[-0.03em] text-[#111817] tabular-nums">
                {weeklyCapacity}
              </span>
              <span className="text-[13px] font-semibold text-[#4B5B58]">sesi / pekan</span>
            </div>
          </div>

          <div className="divide-y divide-[#EAF0EE] border-y border-[#EAF0EE] text-[13px]">
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#566562]">Hari aktif</span>
              <span className="font-uwind-mono font-bold text-[#111817]">
                {days.length} hari / pekan
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#566562]">Slot per hari</span>
              <span className="font-uwind-mono font-bold text-[#111817]">{slots.length} slot</span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#566562]">Format aktif</span>
              <span className="font-semibold text-[#111817]">{activeFormatSummary}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {isDirty && (
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[#7A5216]">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#C28A2E]" />
                <span>Belum disimpan</span>
              </div>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className={`inline-flex min-h-[44px] h-11 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#234A42] disabled:opacity-55 ${FOCUS_RING_CLASS}`}
            >
              {saving ? 'Menyimpan jadwal...' : 'Simpan Jadwal Praktik'}
            </button>

            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={handleReset}
                className={`inline-flex min-h-[44px] h-10 w-full items-center justify-center rounded-[11px] border border-[#D4E4DE] bg-white px-4 text-[13px] font-semibold text-[#234A42] transition-colors hover:bg-[#EFF5F1] disabled:opacity-55 ${FOCUS_RING_CLASS}`}
              >
                Kembalikan
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
