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

function getWorkloadBadge(weeklyCapacity: number): {
  label: string;
  className: string;
} {
  if (weeklyCapacity <= 12) {
    return {
      label: 'Ringan',
      className: 'border-[#CBE0D8] bg-[#E4F2EC] text-[#234A42]',
    };
  }
  if (weeklyCapacity <= 28) {
    return {
      label: 'Seimbang',
      className: 'border-[#CBE1E6] bg-[#E6F2F4] text-[#1B4F61]',
    };
  }
  return {
    label: 'Padat',
    className: 'border-[#E7CE97] bg-[#FBF2E0] text-[#7A5216]',
  };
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
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
  const workloadBadge = getWorkloadBadge(weeklyCapacity);
  const videoActive = formats.includes('video');
  const chatActive = formats.includes('chat');
  const activeBarHeight = Math.max(24, Math.min(54, 16 + slots.length * 4));

  return (
    <div className="flex w-full flex-col gap-5">
      <section
        className="relative overflow-hidden rounded-[22px] border border-[#D8E7E1] px-5 py-5 sm:px-7 sm:py-6"
        style={{
          background: 'linear-gradient(120deg, #E8F4EE 0%, #EDF6F2 55%, #D5EAE2 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-[180px] w-[250px] rounded-full bg-[#B9DCD2] opacity-45 blur-[55px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[24px]">
                Atur ritme &amp; <span className="text-[#2F5952]">jadwal praktikmu.</span>
              </h1>
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#CBE0D8] bg-white/85 px-3 font-uwind-mono text-[12px] font-bold text-[#234A42]">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#2F5952]" />
                <span>{weeklyCapacity} sesi/pekan</span>
              </span>
            </div>
            <p className="mt-1.5 max-w-[560px] text-[13.5px] leading-[1.5] text-[#4E605C]">
              Pilih hari aktif, format sesi, dan jam konseling 50 menit sesuai kapasitas energimu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 sm:flex-nowrap">
            <img
              src="/kalender/mascots/piko-reminder.png"
              alt="Piko mengatur jadwal praktik"
              className="hidden h-[72px] w-auto object-contain sm:block"
            />
            <button
              type="button"
              role="switch"
              aria-checked={acceptingBookings}
              aria-label="Status penerimaan booking"
              onClick={() => {
                clearFeedback();
                setAcceptingBookings((prev) => !prev);
              }}
              className={`inline-flex min-h-[48px] shrink-0 items-center gap-3.5 rounded-[16px] border border-[#D4E4DE] bg-white/90 px-4 py-2.5 text-left shadow-xs transition-colors hover:bg-white ${FOCUS_RING_CLASS}`}
            >
              <span className="flex flex-col">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#566562]">
                  Status Direktori
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#111817]">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      acceptingBookings ? 'bg-[#2F5952]' : 'bg-[#8A9B97]'
                    }`}
                  />
                  <span>{acceptingBookings ? 'Menerima Booking' : 'Booking Dijeda'}</span>
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  acceptingBookings ? 'bg-[#2F5952]' : 'bg-[#C4D4CE]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    acceptingBookings ? 'translate-x-[24px]' : 'translate-x-[4px]'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_330px] xl:items-start">
        <div className="space-y-5">
          <section className="rounded-[20px] border border-[#E3ECEA] bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#111817]">Hari praktik aktif</h2>
                <p className="mt-0.5 text-[12.5px] leading-[18.5px] text-[#566562]">
                  Ketuk hari untuk membuka atau meliburkan jadwal sesi konseling 50 menit.
                </p>
              </div>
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

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {PRACTICE_DAY_OPTIONS.map((day) => {
                const active = days.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    aria-label={day.full}
                    aria-pressed={active}
                    onClick={() => toggleDay(day.id)}
                    className={`flex min-h-[104px] flex-col justify-between rounded-[16px] border p-3 text-left transition-all ${FOCUS_RING_CLASS} ${
                      active
                        ? 'border-[#2F5952] bg-[#2F5952] text-white shadow-xs hover:bg-[#234A42]'
                        : 'border-[#DDE8E4] bg-[#F8FBFA] text-[#4B5B58] hover:border-[#BFD5CD] hover:bg-white'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="text-[15px] font-bold leading-none">{day.short}</span>
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'border border-[#C9DBD4] bg-white text-transparent'
                        }`}
                      >
                        {active && <CheckMiniIcon />}
                      </span>
                    </div>

                    <div className="mt-2">
                      <p
                        className={`text-[11px] font-medium ${
                          active ? 'text-[#D5EAE2]' : 'text-[#5E6E6B]'
                        }`}
                      >
                        {day.full}
                      </p>
                      <span
                        className={`mt-1.5 inline-flex items-center rounded-full px-2 py-0.5 font-uwind-mono text-[10.5px] font-semibold ${
                          active
                            ? 'bg-white/15 text-[#E8F4EE]'
                            : 'bg-[#EEF4F2] text-[#566562]'
                        }`}
                      >
                        {active ? `${slots.length} slot` : 'Libur'}
                      </span>
                    </div>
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
            <div>
              <h2 className="text-[15.5px] font-bold text-[#111817]">Format sesi tersedia</h2>
              <p className="mt-0.5 text-[12.5px] leading-[18.5px] text-[#566562]">
                Minimal satu format harus aktif agar klien dapat memilih cara konseling yang nyaman.
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={videoActive}
                onClick={() => toggleFormat('video')}
                className={`flex min-h-[44px] flex-col justify-between rounded-[16px] border p-4 text-left transition-all ${FOCUS_RING_CLASS} ${
                  videoActive
                    ? 'border-[#2F5952] bg-[#EFF7F3]/80 shadow-xs'
                    : 'border-[#DDE8E4] bg-[#F8FBFA] hover:border-[#BFD5CD] hover:bg-white'
                }`}
              >
                <div>
                  <div className="flex w-full items-start justify-between gap-3">
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${
                        videoActive ? 'bg-[#2F5952] text-white' : 'bg-[#E8F0ED] text-[#566562]'
                      }`}
                    >
                      <FormatIcon format="video" />
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                        videoActive
                          ? 'bg-[#E4F2EC] text-[#234A42]'
                          : 'bg-[#EEF4F2] text-[#566562]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          videoActive ? 'bg-[#2F5952]' : 'bg-[#8A9B97]'
                        }`}
                      />
                      <span>{videoActive ? 'Aktif' : 'Nonaktif'}</span>
                    </span>
                  </div>

                  <p className="mt-3.5 text-[14.5px] font-bold text-[#111817]">
                    Online · Video Call
                  </p>
                  <p className="mt-1 text-[12.5px] leading-[18.5px] text-[#4B5B58]">
                    Sesi tatap muka privat melalui ruang video terenkripsi. Kamera klien bersifat
                    opsional.
                  </p>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-[#DCE8E4] bg-white/90 px-2.5 py-0.5 font-uwind-mono text-[11px] font-semibold text-[#354643]">
                    50 mnt
                  </span>
                  <span className="rounded-full border border-[#DCE8E4] bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#354643]">
                    Kamera opsional
                  </span>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={chatActive}
                onClick={() => toggleFormat('chat')}
                className={`flex min-h-[44px] flex-col justify-between rounded-[16px] border p-4 text-left transition-all ${FOCUS_RING_CLASS} ${
                  chatActive
                    ? 'border-[#2F5952] bg-[#EFF7F3]/80 shadow-xs'
                    : 'border-[#DDE8E4] bg-[#F8FBFA] hover:border-[#BFD5CD] hover:bg-white'
                }`}
              >
                <div>
                  <div className="flex w-full items-start justify-between gap-3">
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${
                        chatActive ? 'bg-[#2F5952] text-white' : 'bg-[#E8F0ED] text-[#566562]'
                      }`}
                    >
                      <FormatIcon format="chat" />
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                        chatActive
                          ? 'bg-[#E4F2EC] text-[#234A42]'
                          : 'bg-[#EEF4F2] text-[#566562]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          chatActive ? 'bg-[#2F5952]' : 'bg-[#8A9B97]'
                        }`}
                      />
                      <span>{chatActive ? 'Aktif' : 'Nonaktif'}</span>
                    </span>
                  </div>

                  <p className="mt-3.5 text-[14.5px] font-bold text-[#111817]">
                    Online · Chat Terstruktur
                  </p>
                  <p className="mt-1 text-[12.5px] leading-[18.5px] text-[#4B5B58]">
                    Sesi berbasis teks real-time untuk klien yang lebih tenang bercerita lewat
                    tulisan.
                  </p>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-[#DCE8E4] bg-white/90 px-2.5 py-0.5 font-uwind-mono text-[11px] font-semibold text-[#354643]">
                    50 mnt
                  </span>
                  <span className="rounded-full border border-[#DCE8E4] bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#354643]">
                    Teks real-time
                  </span>
                </div>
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
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#111817]">
                  Slot jam praktik ({tzLabel})
                </h2>
                <p className="mt-0.5 text-[12.5px] leading-[18.5px] text-[#566562]">
                  Setiap sesi berdurasi 50 menit dengan jeda 10 menit antar sesi.
                </p>
              </div>
              <span className="inline-flex h-7 items-center rounded-full border border-[#CBE0D8] bg-[#EFF5F1] px-3 font-uwind-mono text-[12px] font-bold text-[#234A42]">
                {slots.length} slot aktif
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {SLOT_PERIOD_GROUPS.map((group) => {
                const theme = PERIOD_THEME[group.id];
                const allActive = group.slots.every((slot) => slots.includes(slot));
                return (
                  <div
                    key={group.id}
                    className="flex flex-col rounded-[16px] border border-[#E3ECEA] bg-[#F8FBFA] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          style={{ backgroundColor: theme.iconBg, color: theme.iconInk }}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                        >
                          <PeriodIcon period={group.id} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-[13.5px] font-bold text-[#111817]">
                            {group.label}
                          </h3>
                          <p className="font-uwind-mono text-[11px] text-[#566562]">{group.hint}</p>
                        </div>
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
                            className={`flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border px-3 py-2 text-left transition-all ${FOCUS_RING_CLASS} ${
                              active
                                ? 'border-[#2F5952] bg-[#EFF7F3] text-[#111817] shadow-xs hover:bg-[#E4F2EC]'
                                : 'border-[#E1ECE8] bg-white text-[#4B5B58] hover:border-[#BFD5CD] hover:bg-[#F7FAF9]'
                            }`}
                          >
                            <span className="font-uwind-mono text-[12.5px] font-bold">
                              {slot} - {addFiftyMinutes(slot)}
                            </span>
                            {active ? (
                              <span
                                aria-hidden="true"
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F5952] text-white"
                              >
                                <CheckMiniIcon />
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#5E6E6B]">
                                Tutup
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[13.5px] font-bold text-[#111817]">Slot Tambahan</h3>
                    <p className="text-[11.5px] text-[#566562]">
                      Slot kustom yang tersimpan pada jadwal praktikmu.
                    </p>
                  </div>
                  <span className="font-uwind-mono text-[11.5px] font-semibold text-[#566562]">
                    {customSlots.filter((slot) => slots.includes(slot)).length}/{customSlots.length}{' '}
                    aktif
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {customSlots.map((slot) => {
                    const active = slots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSlot(slot)}
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border px-3 py-2 text-left transition-all ${FOCUS_RING_CLASS} ${
                          active
                            ? 'border-[#2F5952] bg-[#EFF7F3] text-[#111817] shadow-xs hover:bg-[#E4F2EC]'
                            : 'border-[#E1ECE8] bg-white text-[#4B5B58] hover:border-[#BFD5CD] hover:bg-[#F7FAF9]'
                        }`}
                      >
                        <span className="font-uwind-mono text-[12.5px] font-bold">
                          {slot} - {addFiftyMinutes(slot)}
                        </span>
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F5952] text-white"
                          >
                            <CheckMiniIcon />
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#5E6E6B]">Tutup</span>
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
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#4E605C]">
                Kapasitas Mingguan
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${workloadBadge.className}`}
              >
                {workloadBadge.label}
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-uwind-mono text-[38px] font-bold leading-none tracking-[-0.03em] text-[#111817] tabular-nums">
                {weeklyCapacity}
              </span>
              <span className="text-[13px] font-semibold text-[#4B5B58]">sesi / pekan</span>
            </div>
          </div>

          <div className="rounded-[14px] border border-[#E3ECEA] bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#111817]">Ritme 7 Hari</span>
              <span className="font-uwind-mono text-[11px] font-semibold text-[#566562]">
                {days.length} hari aktif
              </span>
            </div>

            <div
              aria-label={`Visualisasi ritme praktik: ${days.length} hari aktif dengan ${slots.length} slot per hari`}
              className="mt-3 grid grid-cols-7 gap-1.5"
            >
              {PRACTICE_DAY_OPTIONS.map((day) => {
                const active = days.includes(day.id);
                return (
                  <div key={day.id} className="flex flex-col items-center gap-1.5">
                    <div className="flex h-[56px] w-full items-end justify-center rounded-[10px] bg-[#F5F9F7] px-1.5 pb-1.5">
                      <span
                        style={{ height: `${active ? activeBarHeight : 10}px` }}
                        className={`w-full rounded-full transition-all duration-200 ${
                          active ? 'bg-[#2F5952]' : 'bg-[#E5EEEC]'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[10.5px] font-semibold ${
                        active ? 'text-[#111817]' : 'text-[#5E6E6B]'
                      }`}
                    >
                      {day.short}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[#EAF0EE] border-y border-[#EAF0EE] text-[13px]">
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[#566562]">Status direktori</span>
              <span
                className={`font-semibold ${
                  acceptingBookings ? 'text-[#234A42]' : 'text-[#566562]'
                }`}
              >
                {acceptingBookings ? 'Tampil di Care' : 'Dijeda'}
              </span>
            </div>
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
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center rounded-full border border-[#E7CE97] bg-[#FBF2E0] px-3 py-1 text-[11.5px] font-semibold text-[#7A5216]">
                  Perubahan belum disimpan
                </span>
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

          <p className="text-[12px] leading-[18px] text-[#566562]">
            Perubahan jadwal hanya memengaruhi permintaan booking baru; sesi terkonfirmasi tetap
            aman.
          </p>
        </aside>
      </div>
    </div>
  );
}
