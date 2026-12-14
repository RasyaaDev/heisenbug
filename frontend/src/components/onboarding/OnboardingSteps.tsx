import {
  DAY_ITEMS,
  computeBreakDurationMinutes,
  formatActiveHoursLabel,
  formatFirstNudgeTime,
  formatWorkDaysSummary,
  getTimePeriodBadge,
  hhmmToMinutes,
  shiftHhmm,
  type DayKey,
  type OnboardingDraft,
  type OnboardingRoleChoice,
  type StretchFrequency,
} from '../../utils/onboardingUtils';

interface StepProps {
  draft: OnboardingDraft;
  tzLabel: string;
  onUpdate: (patch: Partial<OnboardingDraft>) => void;
}

export function RoleStep({ draft, onUpdate }: StepProps) {
  const options: {
    id: OnboardingRoleChoice;
    title: string;
    description: string;
    focus: string;
  }[] = [
    {
      id: 'worker',
      title: 'Pekerja / Profesional',
      description:
        'Kerja kantoran, remote, shift, atau freelance yang pengen beresin target tanpa burnout.',
      focus: 'Fokus: Batas jam kerja & jeda peregangan',
    },
    {
      id: 'student',
      title: 'Mahasiswa / Pelajar',
      description:
        'Kuliah, skripsi, organisasi, atau persiapan ujian dengan ritme belajar yang manusiawi.',
      focus: 'Fokus: Pecah tugas besar & anti begadang',
    },
  ];

  const isHybrid = draft.roleChoice === 'hybrid';

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-[15px] sm:grid-cols-2">
        {options.map((opt) => {
          const selected = draft.roleChoice === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdate({ roleChoice: opt.id })}
              aria-pressed={selected}
              className={`flex min-h-[164px] flex-col justify-between rounded-[16px] p-5 text-left transition-colors ${
                selected
                  ? 'border-[1.5px] border-[#356059] bg-[#F4F9F7]'
                  : 'border border-[#DDE7E4] bg-white hover:border-[#BFD3CD] hover:bg-[#FAFDFC]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[17px] font-bold leading-[23px] text-[#111817]">
                    {opt.title}
                  </span>
                  {selected && (
                    <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[#E5F2EC] px-2.5 text-[11px] font-semibold text-[#234A42]">
                      Dipilih
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-[13px] leading-[20px] text-[#566562]">{opt.description}</p>
              </div>
              <p
                className={`mt-4 text-[12px] font-medium leading-[16px] ${
                  selected ? 'text-[#356059]' : 'text-[#566562]'
                }`}
              >
                {opt.focus}
              </p>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onUpdate({ roleChoice: 'hybrid' })}
        aria-pressed={isHybrid}
        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[12px] px-4 py-3 text-left transition-colors ${
          isHybrid
            ? 'border-[1.5px] border-[#356059] bg-[#F4F9F7]'
            : 'border border-[#DDE7E4] bg-[#F7FAF9] hover:border-[#BFD3CD]'
        }`}
      >
        <span className="text-[14px] font-medium leading-[19px] text-[#111817]">
          Keduanya? Aku kuliah sambil kerja / magang
        </span>
        {isHybrid ? (
          <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[#E5F2EC] px-2.5 text-[11px] font-semibold text-[#234A42]">
            Dipilih
          </span>
        ) : (
          <span className="shrink-0 text-[13px] font-semibold leading-[18px] text-[#356059]">
            Pilih
          </span>
        )}
      </button>
    </div>
  );
}

const DAY_PRESETS: {
  id: OnboardingDraft['workDaysPreset'];
  label: string;
  days: DayKey[];
}[] = [
  { id: 'weekdays', label: 'Senin \u2013 Jumat (Standar)', days: ['mon', 'tue', 'wed', 'thu', 'fri'] },
  { id: 'mon_sat', label: 'Senin \u2013 Sabtu', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] },
  {
    id: 'flexible',
    label: 'Shift / Fleksibel',
    days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  },
];

export function WorkDaysStep({ draft, onUpdate }: StepProps) {
  function applyPreset(preset: (typeof DAY_PRESETS)[number]) {
    onUpdate({ workDaysPreset: preset.id, workDays: preset.days });
  }

  function toggleDay(dayKey: DayKey) {
    const exists = draft.workDays.includes(dayKey);
    if (exists && draft.workDays.length <= 1) return;
    const next = exists
      ? draft.workDays.filter((d) => d !== dayKey)
      : DAY_ITEMS.map((d) => d.key).filter((k) => k === dayKey || draft.workDays.includes(k));

    let matchedPreset: OnboardingDraft['workDaysPreset'] = 'flexible';
    if (next.length === 5 && !next.includes('sat') && !next.includes('sun')) {
      matchedPreset = 'weekdays';
    } else if (next.length === 6 && !next.includes('sun')) {
      matchedPreset = 'mon_sat';
    }
    onUpdate({ workDays: next, workDaysPreset: matchedPreset });
  }

  const summary = formatWorkDaysSummary(draft.workDays);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {DAY_PRESETS.map((preset) => {
          const active = draft.workDaysPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              aria-pressed={active}
              className={`inline-flex h-9 items-center rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                active
                  ? 'bg-[#356059] text-white'
                  : 'bg-[#F2F7F5] text-[#111817] hover:bg-[#E5EEEC]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-7">
        {DAY_ITEMS.map((day) => {
          const active = draft.workDays.includes(day.key);
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => toggleDay(day.key)}
              aria-pressed={active}
              className={`flex h-[84px] flex-col items-center justify-center gap-1 rounded-[14px] transition-colors sm:h-[92px] ${
                active
                  ? 'bg-[#356059] text-white'
                  : 'border border-[#DDE7E4] bg-[#F7FAF9] text-[#111817] hover:border-[#BFD3CD]'
              }`}
            >
              <span className="text-[14px] font-bold leading-[19px]">{day.shortLabel}</span>
              <span
                className={`text-[11.5px] font-medium leading-[15px] ${
                  active ? 'text-white/85' : 'text-[#566562]'
                }`}
              >
                {active ? 'Aktif' : 'Santai'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#EAF0EE] bg-[#F7FAF9] px-4 py-2.5">
        <span className="text-[13px] font-semibold leading-[18px] text-[#111817]">{summary.left}</span>
        <span className="text-[13px] font-semibold leading-[18px] text-[#356059]">
          {summary.right}
        </span>
      </div>
    </div>
  );
}

const HOUR_PRESETS = [
  { start: '08:00', end: '16:00', label: '08:00\u201316:00' },
  { start: '09:00', end: '17:00', label: '09:00\u201317:00' },
  { start: '10:00', end: '18:00', label: '10:00\u201318:00' },
];

export function WorkHoursStep({ draft, tzLabel, onUpdate }: StepProps) {
  const startMin = hhmmToMinutes(draft.workStart);
  const endMin = hhmmToMinutes(draft.workEnd);
  const startBadge = getTimePeriodBadge(draft.workStart);
  const endBadge = getTimePeriodBadge(draft.workEnd);

  const leftPct = Math.max(0, Math.min(100, (startMin / 1440) * 100));
  const widthPct = Math.max(4, Math.min(100 - leftPct, ((endMin - startMin) / 1440) * 100));

  function adjustStart(delta: number) {
    const nextStart = shiftHhmm(draft.workStart, delta, 4 * 60, Math.max(4 * 60, endMin - 120));
    onUpdate({ workStart: nextStart });
  }

  function adjustEnd(delta: number) {
    const nextEnd = shiftHhmm(draft.workEnd, delta, Math.min(23 * 60 + 30, startMin + 120), 23 * 60 + 30);
    onUpdate({ workEnd: nextEnd });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-4">
        <div className="rounded-[16px] border border-[#DDE7E4] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
              MULAI AKTIVITAS
            </span>
            <span
              className="inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-semibold"
              style={{ backgroundColor: startBadge.bg, color: startBadge.ink }}
            >
              {startBadge.label}
            </span>
          </div>

          <div className="mt-3.5 flex items-baseline gap-1.5">
            <span className="font-uwind-mono text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#111817]">
              {draft.workStart}
            </span>
            <span className="text-[12.5px] font-medium text-[#566562]">{tzLabel}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => adjustStart(-30)}
              className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#F2F7F5] text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E5EEEC]"
            >
              &minus; 30m
            </button>
            <button
              type="button"
              onClick={() => adjustStart(30)}
              className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#F2F7F5] text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E5EEEC]"
            >
              + 30m
            </button>
          </div>
        </div>

        <span className="text-center text-[13px] font-medium text-[#566562]">s/d</span>

        <div className="rounded-[16px] border border-[#DDE7E4] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
              BATAS SELESAI
            </span>
            <span
              className="inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-semibold"
              style={{ backgroundColor: endBadge.bg, color: endBadge.ink }}
            >
              {endBadge.label}
            </span>
          </div>

          <div className="mt-3.5 flex items-baseline gap-1.5">
            <span className="font-uwind-mono text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#111817]">
              {draft.workEnd}
            </span>
            <span className="text-[12.5px] font-medium text-[#566562]">{tzLabel}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => adjustEnd(-30)}
              className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#F2F7F5] text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E5EEEC]"
            >
              &minus; 30m
            </button>
            <button
              type="button"
              onClick={() => adjustEnd(30)}
              className="inline-flex h-9 items-center justify-center rounded-[10px] bg-[#F2F7F5] text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E5EEEC]"
            >
              + 30m
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {HOUR_PRESETS.map((preset) => {
          const active = draft.workStart === preset.start && draft.workEnd === preset.end;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onUpdate({ workStart: preset.start, workEnd: preset.end })}
              aria-pressed={active}
              className={`inline-flex h-[34px] items-center rounded-full px-3.5 font-uwind-mono text-[12px] font-semibold transition-colors ${
                active
                  ? 'bg-[#356059] text-white'
                  : 'bg-[#F2F7F5] text-[#111817] hover:bg-[#E5EEEC]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-[12px] border border-[#EAF0EE] bg-[#F7FAF9] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 text-[13px] leading-[18px]">
          <span className="text-[#566562]">Ritme harian aktif</span>
          <span className="font-semibold text-[#356059]">
            {formatActiveHoursLabel(draft.workStart, draft.workEnd)}
          </span>
        </div>
        <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E5EEEC]">
          <div
            className="absolute top-0 h-full rounded-full bg-[#356059] transition-all duration-200"
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

const BREAK_PRESETS = [
  { start: '11:30', end: '12:30', label: '11:30\u201312:30' },
  { start: '12:00', end: '13:00', label: '12:00\u201313:00' },
  { start: '12:30', end: '13:30', label: '12:30\u201313:30' },
];

const STRETCH_OPTIONS: { minutes: StretchFrequency; title: string; subtitle: string }[] = [
  { minutes: 90, title: 'Tiap 90 mnt', subtitle: 'Untuk deep work' },
  { minutes: 60, title: 'Tiap 60 mnt', subtitle: 'Seimbang & pas' },
  { minutes: 45, title: 'Tiap 45 mnt', subtitle: 'Lebih sering gerak' },
];

export function BreakTimeStep({ draft, tzLabel, onUpdate }: StepProps) {
  const durationMinutes = computeBreakDurationMinutes(draft.breakStart, draft.breakEnd);
  const matchesPreset = BREAK_PRESETS.some(
    (p) => p.start === draft.breakStart && p.end === draft.breakEnd,
  );
  const customActive = draft.customBreakOpen || !matchesPreset;

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-[16px] border border-[#DDE7E4] bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
            ISTIRAHAT UTAMA (MAKAN &amp; RECHARGE)
          </span>
          <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[#E4F3F7] px-2.5 text-[11.5px] font-semibold text-[#1B4F61]">
            {durationMinutes} Menit
          </span>
        </div>

        <p className="mt-3 font-uwind-mono text-[24px] font-bold leading-[30px] tracking-[-0.01em] text-[#111817]">
          {draft.breakStart} &ndash; {draft.breakEnd} {tzLabel}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {BREAK_PRESETS.map((preset) => {
            const active =
              !draft.customBreakOpen &&
              draft.breakStart === preset.start &&
              draft.breakEnd === preset.end;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onUpdate({
                    breakStart: preset.start,
                    breakEnd: preset.end,
                    customBreakOpen: false,
                  })
                }
                aria-pressed={active}
                className={`inline-flex h-8 items-center rounded-full px-3 font-uwind-mono text-[11.5px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#356059] text-white'
                    : 'bg-[#F2F7F5] text-[#111817] hover:bg-[#E5EEEC]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onUpdate({ customBreakOpen: !draft.customBreakOpen })}
            aria-expanded={customActive}
            className={`inline-flex h-8 items-center rounded-full px-3 text-[12px] font-medium transition-colors ${
              customActive
                ? 'border border-[#356059] bg-[#F4F9F7] text-[#234A42]'
                : 'border border-[#DDE7E4] bg-white text-[#566562] hover:border-[#BFD3CD]'
            }`}
          >
            Atur sendiri
          </button>
        </div>

        {customActive && (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EAF0EE] pt-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-[#566562]">Mulai istirahat</span>
              <input
                type="time"
                value={draft.breakStart}
                onChange={(e) => onUpdate({ breakStart: e.target.value, customBreakOpen: true })}
                className="h-10 rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 font-uwind-mono text-[13px] text-[#111817] focus:border-[#356059] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-[#566562]">Selesai istirahat</span>
              <input
                type="time"
                value={draft.breakEnd}
                onChange={(e) => onUpdate({ breakEnd: e.target.value, customBreakOpen: true })}
                className="h-10 rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 font-uwind-mono text-[13px] text-[#111817] focus:border-[#356059] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
              />
            </label>
          </div>
        )}
      </div>

      <div>
        <p className="text-[14px] font-semibold leading-[19px] text-[#111817]">
          Frekuensi pengingat peregangan 3 menit
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STRETCH_OPTIONS.map((opt) => {
            const selected = draft.stretchFrequency === opt.minutes;
            return (
              <button
                key={opt.minutes}
                type="button"
                onClick={() => onUpdate({ stretchFrequency: opt.minutes })}
                aria-pressed={selected}
                className={`flex min-h-[70px] flex-col justify-center rounded-[14px] px-4 py-3 text-left transition-colors ${
                  selected
                    ? 'border-[1.5px] border-[#356059] bg-[#F4F9F7]'
                    : 'border border-[#DDE7E4] bg-white hover:border-[#BFD3CD]'
                }`}
              >
                <span className="text-[14px] font-bold leading-[19px] text-[#111817]">
                  {opt.title}
                </span>
                <span className="mt-0.5 text-[12px] leading-[16px] text-[#566562]">
                  {opt.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function NotificationStep({ draft, tzLabel, onUpdate }: StepProps) {
  const firstNudgeTime = formatFirstNudgeTime(draft.workStart, draft.stretchFrequency);

  return (
    <div className="flex flex-col gap-3.5">
      <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#566562]">
        CONTOH PENGINGAT YANG MUNCUL
      </p>

      <div className="rounded-[14px] border border-[#EAF0EE] bg-[#F7FAF9] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-[21px] items-center rounded-full bg-[#E4F3F7] px-2.5 font-uwind-mono text-[10.5px] font-semibold uppercase text-[#1B4F61]">
            REHAT
          </span>
          <span className="font-uwind-mono text-[11.5px] text-[#566562]">
            {firstNudgeTime} {tzLabel}
          </span>
        </div>
        <p className="mt-2.5 text-[14.5px] font-bold leading-[20px] text-[#111817]">
          Waktunya rehat bahu 3 menit
        </p>
        <p className="mt-1 text-[13px] leading-[20px] text-[#566562]">
          Sudah {draft.stretchFrequency} menit fokus. Yuk minum air dan renggangin bahu sebentar.
        </p>
      </div>

      <div className="rounded-[14px] border border-[#EAF0EE] bg-[#F7FAF9] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-[21px] items-center rounded-full bg-[#E5F2EC] px-2.5 font-uwind-mono text-[10.5px] font-semibold uppercase text-[#234A42]">
            TUTUP HARI
          </span>
          <span className="font-uwind-mono text-[11.5px] text-[#566562]">
            {draft.workEnd} {tzLabel}
          </span>
        </div>
        <p className="mt-2.5 text-[14.5px] font-bold leading-[20px] text-[#111817]">
          Jam kerja selesai, waktunya tutup laptop
        </p>
        <p className="mt-1 text-[13px] leading-[20px] text-[#566562]">
          Beresin sisa hari dalam 1 menit biar besok pagi bisa mulai lebih ringan.
        </p>
      </div>

      <div className="mt-0.5 flex min-h-[54px] items-center justify-between gap-4 rounded-[14px] border border-[#DDE7E4] bg-white px-4 py-3">
        <span className="text-[14px] font-medium leading-[19px] text-[#111817]">
          Aktifkan pengingat pelan untuk rehat &amp; tutup hari
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={draft.nudgesEnabled}
          aria-label="Aktifkan pengingat pelan untuk rehat dan tutup hari"
          onClick={() => onUpdate({ nudgesEnabled: !draft.nudgesEnabled })}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
            draft.nudgesEnabled ? 'bg-[#356059]' : 'bg-[#D2DFDB]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
              draft.nudgesEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
