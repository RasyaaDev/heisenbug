import { useEffect, useMemo, useState } from 'react';
import { ApiClientError, saveOnboarding } from '../../lib/api';
import type { OnboardingProfile, StretchIntervalMinutes, WorkBreak } from '../../types/api';
import {
  getTimezoneShortLabel,
  normalizeHhmm,
  normalizeRoleChoice,
  normalizeStretchFrequency,
  normalizeWorkDays,
} from '../../utils/onboardingUtils';

interface SettingsScheduleTabProps {
  profile: OnboardingProfile | null;
  fallbackTimezone: string;
  onProfileSaved: (next: OnboardingProfile) => void;
}

const DAY_OPTIONS = [
  { id: 1, label: 'Sen' },
  { id: 2, label: 'Sel' },
  { id: 3, label: 'Rab' },
  { id: 4, label: 'Kam' },
  { id: 5, label: 'Jum' },
  { id: 6, label: 'Sab' },
  { id: 7, label: 'Min' },
] as const;

const WORK_START_OPTIONS = [
  '06:00',
  '06:30',
  '07:00',
  '07:30',
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
];

const WORK_END_OPTIONS = [
  '14:00',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
];

const BREAK_PRESETS = [
  { key: '11:30-12:30', start: '11:30', end: '12:30' },
  { key: '12:00-13:00', start: '12:00', end: '13:00' },
  { key: '12:30-13:30', start: '12:30', end: '13:30' },
  { key: '13:00-14:00', start: '13:00', end: '14:00' },
  { key: 'none', start: '', end: '' },
];

const STRETCH_OPTIONS: Array<{ value: StretchIntervalMinutes; label: string }> = [
  { value: 45, label: '45m' },
  { value: 60, label: '60m' },
  { value: 90, label: '90m' },
];

function getTimezoneOffsetDisplay(timezone: string): string {
  const shortLabel = getTimezoneShortLabel(timezone);
  if (timezone === 'Asia/Makassar') return `${shortLabel} (UTC+8)`;
  if (timezone === 'Asia/Jayapura') return `${shortLabel} (UTC+9)`;
  if (timezone === 'Asia/Jakarta') return `${shortLabel} (UTC+7)`;
  return timezone;
}

export function SettingsScheduleTab({
  profile,
  fallbackTimezone,
  onProfileSaved,
}: SettingsScheduleTabProps) {
  const timezone = profile?.timezone || fallbackTimezone || 'Asia/Jakarta';
  const tzLabel = getTimezoneShortLabel(timezone);

  const [workDays, setWorkDays] = useState<number[]>(() =>
    normalizeWorkDays(profile?.work_days),
  );
  const [workStart, setWorkStart] = useState<string>(() =>
    normalizeHhmm(profile?.work_start, '09:00'),
  );
  const [workEnd, setWorkEnd] = useState<string>(() =>
    normalizeHhmm(profile?.work_end, '17:00'),
  );
  const [breakKey, setBreakKey] = useState<string>(() => {
    const first = profile?.breaks?.[0];
    if (!first) return '12:00-13:00';
    return `${normalizeHhmm(first.start, '12:00')}-${normalizeHhmm(first.end, '13:00')}`;
  });
  const [stretchMinutes, setStretchMinutes] = useState<StretchIntervalMinutes>(() =>
    normalizeStretchFrequency(profile?.stretch_interval_minutes),
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setWorkDays(normalizeWorkDays(profile.work_days));
    setWorkStart(normalizeHhmm(profile.work_start, '09:00'));
    setWorkEnd(normalizeHhmm(profile.work_end, '17:00'));
    const first = profile.breaks[0];
    setBreakKey(
      first
        ? `${normalizeHhmm(first.start, '12:00')}-${normalizeHhmm(first.end, '13:00')}`
        : 'none',
    );
    setStretchMinutes(normalizeStretchFrequency(profile.stretch_interval_minutes));
  }, [profile]);

  const startOptions = useMemo(() => {
    return WORK_START_OPTIONS.includes(workStart)
      ? WORK_START_OPTIONS
      : [workStart, ...WORK_START_OPTIONS].sort();
  }, [workStart]);

  const endOptions = useMemo(() => {
    return WORK_END_OPTIONS.includes(workEnd)
      ? WORK_END_OPTIONS
      : [...WORK_END_OPTIONS, workEnd].sort();
  }, [workEnd]);

  const breakOptions = useMemo(() => {
    const exists = BREAK_PRESETS.some((item) => item.key === breakKey);
    if (exists || breakKey === 'none') return BREAK_PRESETS;
    const [start = '12:00', end = '13:00'] = breakKey.split('-');
    return [{ key: breakKey, start, end }, ...BREAK_PRESETS];
  }, [breakKey]);

  function toggleWorkDay(dayId: number) {
    setErrorMessage(null);
    setSavedMessage(null);
    setWorkDays((prev) => {
      if (prev.includes(dayId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== dayId);
      }
      return [...prev, dayId].sort((a, b) => a - b);
    });
  }

  async function handleSave() {
    setSaving(true);
    setErrorMessage(null);
    setSavedMessage(null);

    const nextBreaks: WorkBreak[] = [];
    if (breakKey !== 'none') {
      const [start = '12:00', end = '13:00'] = breakKey.split('-');
      nextBreaks.push({
        start: normalizeHhmm(start, '12:00'),
        end: normalizeHhmm(end, '13:00'),
        label: profile?.breaks?.[0]?.label || 'Istirahat Utama Siang',
      });
    }

    try {
      const res = await saveOnboarding({
        work_start: normalizeHhmm(workStart, '09:00'),
        work_end: normalizeHhmm(workEnd, '17:00'),
        breaks: nextBreaks,
        work_days: normalizeWorkDays(workDays),
        stretch_interval_minutes: normalizeStretchFrequency(stretchMinutes),
        role: normalizeRoleChoice(profile?.role),
        timezone,
        nudges_enabled: profile?.nudges_enabled ?? true,
      });
      onProfileSaved(res.data.profile);
      setSavedMessage('Jadwal & ritme berhasil disimpan.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        const fieldMessages = err.details?.fieldErrors
          ? Object.values(err.details.fieldErrors).flat().filter(Boolean)
          : [];
        const detail = fieldMessages[0] ?? err.details?.formErrors?.[0];
        setErrorMessage(detail ? `${err.message} (${detail})` : err.message);
      } else {
        setErrorMessage('Gagal menyimpan jadwal. Coba lagi sebentar ya.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">
        <div>
          <p className="text-[14px] font-semibold text-[#111817]">Hari Kerja Aktif</p>
          <p className="mt-0.5 text-[12.5px] text-[#566562]">
            {workDays.length} hari dipilih. Hari libur otomatis senyap dari pengingat kerja.
          </p>

          <div className="mt-3.5 grid grid-cols-7 gap-2">
            {DAY_OPTIONS.map((day) => {
              const active = workDays.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleWorkDay(day.id)}
                  className={`inline-flex h-10 items-center justify-center rounded-[10px] text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#2F5952] text-white'
                      : 'border border-[#E3ECE9] bg-[#F8FBFA] text-[#4B5B58] hover:border-[#2F5952] hover:text-[#111817]'
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-work-start"
              className="block text-[12.5px] font-medium text-[#4B5B58]"
            >
              Jam Mulai Kerja
            </label>
            <div className="relative mt-1.5">
              <select
                id="settings-work-start"
                value={workStart}
                onChange={(e) => {
                  setWorkStart(e.target.value);
                  setSavedMessage(null);
                  setErrorMessage(null);
                }}
                className="h-11 w-full appearance-none rounded-[11px] border border-[#9DB3AE] bg-white pl-3.5 pr-9 font-uwind-mono text-[13.5px] font-semibold text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              >
                {startOptions.map((item) => (
                  <option key={item} value={item}>
                    {item} {tzLabel}
                  </option>
                ))}
              </select>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4B5B58]"
              >
                <path
                  d="M6 9L12 15L18 9"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#566562]">
              Sapaan curhat pagi muncul di jam ini.
            </p>
          </div>

          <div>
            <label
              htmlFor="settings-work-end"
              className="block text-[12.5px] font-medium text-[#4B5B58]"
            >
              Batas Selesai Kerja
            </label>
            <div className="relative mt-1.5">
              <select
                id="settings-work-end"
                value={workEnd}
                onChange={(e) => {
                  setWorkEnd(e.target.value);
                  setSavedMessage(null);
                  setErrorMessage(null);
                }}
                className="h-11 w-full appearance-none rounded-[11px] border border-[#9DB3AE] bg-white pl-3.5 pr-9 font-uwind-mono text-[13.5px] font-semibold text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              >
                {endOptions.map((item) => (
                  <option key={item} value={item}>
                    {item} {tzLabel}
                  </option>
                ))}
              </select>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4B5B58]"
              >
                <path
                  d="M6 9L12 15L18 9"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#566562]">
              Ritual Tutup Hari muncul lembut di batas ini.
            </p>
          </div>
        </div>

        <div className="my-5 h-px bg-[#EAF0EE]" />

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[14px] font-semibold text-[#111817]">Istirahat Utama Siang</p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Blok otomatis terkunci di Kalender agar tidak terisi rapat.
            </p>
          </div>
          <div className="relative sm:w-[216px]">
            <select
              aria-label="Istirahat Utama Siang"
              value={breakKey}
              onChange={(e) => {
                setBreakKey(e.target.value);
                setSavedMessage(null);
                setErrorMessage(null);
              }}
              className="h-11 w-full appearance-none rounded-[11px] border border-[#9DB3AE] bg-white pl-3.5 pr-9 font-uwind-mono text-[13px] font-semibold text-[#111817] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            >
              {breakOptions.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.key === 'none'
                    ? 'Tanpa istirahat tetap'
                    : `${item.start} - ${item.end} ${tzLabel}`}
                </option>
              ))}
            </select>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4B5B58]"
            >
              <path
                d="M6 9L12 15L18 9"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <div className="my-5 h-px bg-[#EAF0EE]" />

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[14px] font-semibold text-[#111817]">
              Frekuensi Pengingat Stretch &amp; Air
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Berlaku selama jam kerja aktif saja.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Frekuensi pengingat stretch"
            className="inline-flex h-10 items-center rounded-[10px] bg-[#F2F7F5] p-1"
          >
            {STRETCH_OPTIONS.map((opt) => {
              const active = stretchMinutes === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setStretchMinutes(opt.value);
                    setSavedMessage(null);
                  }}
                  className={`inline-flex h-8 min-w-[66px] items-center justify-center rounded-[8px] px-3 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-white text-[#111817] shadow-sm'
                      : 'text-[#566562] hover:text-[#111817]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="my-5 h-px bg-[#EAF0EE]" />

        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] font-semibold text-[#111817]">Zona waktu perangkat</p>
          <span className="font-uwind-mono text-[13px] font-medium text-[#2F5952]">
            {getTimezoneOffsetDisplay(timezone)}
          </span>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-3.5 py-2.5 text-[12.5px] font-medium text-[#7D3022]"
          >
            {errorMessage}
          </div>
        )}

        {savedMessage && (
          <div
            role="status"
            className="mt-4 rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-3.5 py-2.5 text-[12.5px] font-medium text-[#234A42]"
          >
            {savedMessage}
          </div>
        )}
      </div>

      <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-t border-[#EAF0EE] bg-white px-6 sm:px-7">
        <p className="text-[12.5px] text-[#566562]">
          Diterapkan otomatis ke jadwal kalender mingguanmu.
        </p>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:opacity-55"
        >
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </div>
  );
}
