import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BreakTimeStep,
  NotificationStep,
  RoleStep,
  WorkDaysStep,
  WorkHoursStep,
} from '../components/onboarding/OnboardingSteps';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, getOnboarding, saveOnboarding } from '../lib/api';
import {
  clampBreakWithinWorkHours,
  dayKeysToIsoNumbers,
  DEFAULT_ONBOARDING_DRAFT,
  getTimezoneShortLabel,
  hhmmToMinutes,
  inferWorkDaysPreset,
  isoNumbersToDayKeys,
  loadOnboardingDraft,
  mapRoleChoiceToApi,
  normalizeHhmm,
  normalizeStretchFrequency,
  saveOnboardingDraft,
  type OnboardingDraft,
} from '../utils/onboardingUtils';

const uwindMark = '/brand/uwind-mark.png';

const STEP_META = [
  {
    step: 1,
    title: 'Sekarang kesibukan utamamu apa?',
    mascot: '/onboarding/mascots/step1-role.png',
    mascotAlt: 'Piko menyapa untuk memilih kesibukan utama',
  },
  {
    step: 2,
    title: 'Hari apa saja kamu kerja / aktif?',
    mascot: '/onboarding/mascots/step2-days.png',
    mascotAlt: 'Piko membantu memilih hari aktif mingguan',
  },
  {
    step: 3,
    title: 'Dari jam berapa sampai jam berapa?',
    mascot: '/onboarding/mascots/step3-hours.png',
    mascotAlt: 'Piko membantu menentukan jam kerja harian',
  },
  {
    step: 4,
    title: 'Jam berapa kamu biasa istirahat?',
    mascot: '/onboarding/mascots/step4-breaks.png',
    mascotAlt: 'Piko membantu menentukan jadwal istirahat utama',
  },
  {
    step: 5,
    title: 'Boleh Uwind kirim pengingat pelan?',
    mascot: '/onboarding/mascots/step5-notif.png',
    mascotAlt: 'Piko menawarkan pengingat rehat dan tutup hari',
  },
] as const;

function parseStepParam(raw: string | null): number {
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 5) return num;
  return 1;
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, initializingSession, setOnboardingProfile } = useAuth();

  const [step, setStep] = useState<number>(() => parseStepParam(searchParams.get('step')));
  const [draft, setDraft] = useState<OnboardingDraft>(() => loadOnboardingDraft());
  const [timezone, setTimezone] = useState<string>(
    () => user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromQuery = parseStepParam(searchParams.get('step'));
    if (searchParams.get('step') !== null && fromQuery !== step) {
      setStep(fromQuery);
    }
  }, [searchParams, step]);

  useEffect(() => {
    if (user?.account_role === 'psychologist') {
      navigate('/psikolog', { replace: true });
    }
  }, [user?.account_role, navigate]);

  useEffect(() => {
    if (!user || user.account_role === 'psychologist') return;
    let active = true;

    async function hydrateFromApi() {
      try {
        const res = await getOnboarding();
        if (!active) return;
        const profile = res.data.profile;
        if (profile.timezone) {
          setTimezone(profile.timezone);
        }
        setDraft((prev) => {
          const firstBreak = profile.breaks[0];
          const hydratedDays =
            Array.isArray(profile.work_days) && profile.work_days.length > 0
              ? isoNumbersToDayKeys(profile.work_days)
              : prev.workDays;
          const hydratedStretch =
            profile.stretch_interval_minutes === 45 ||
            profile.stretch_interval_minutes === 60 ||
            profile.stretch_interval_minutes === 90
              ? profile.stretch_interval_minutes
              : prev.stretchFrequency;
          return {
            ...prev,
            roleChoice:
              profile.role === 'worker' ||
              profile.role === 'student' ||
              profile.role === 'hybrid'
                ? profile.role
                : prev.roleChoice,
            workDays: hydratedDays,
            workDaysPreset: inferWorkDaysPreset(hydratedDays),
            workStart: normalizeHhmm(profile.work_start, prev.workStart),
            workEnd: normalizeHhmm(profile.work_end, prev.workEnd),
            breakStart: normalizeHhmm(firstBreak?.start, prev.breakStart),
            breakEnd: normalizeHhmm(firstBreak?.end, prev.breakEnd),
            stretchFrequency: hydratedStretch,
            nudgesEnabled: profile.nudges_enabled,
          };
        });
      } catch {
        return;
      }
    }

    void hydrateFromApi();
    return () => {
      active = false;
    };
  }, [user]);

  function updateDraft(patch: Partial<OnboardingDraft>) {
    setError(null);
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      saveOnboardingDraft(next);
      return next;
    });
  }

  function validateCurrentStep(): boolean {
    if (step === 3) {
      if (hhmmToMinutes(draft.workEnd) - hhmmToMinutes(draft.workStart) < 60) {
        setError('Durasi aktivitas harian minimal 1 jam agar rencana harian bisa disusun.');
        return false;
      }
    }
    if (step === 4) {
      const ws = hhmmToMinutes(draft.workStart);
      const we = hhmmToMinutes(draft.workEnd);
      const bs = hhmmToMinutes(draft.breakStart);
      const be = hhmmToMinutes(draft.breakEnd);
      if (be <= bs) {
        setError('Jam selesai istirahat harus lebih lambat dari jam mulai istirahat.');
        return false;
      }
      if (bs < ws || be > we) {
        setError(
          `Jam istirahat harus berada di dalam jam aktif (${draft.workStart} - ${draft.workEnd}).`,
        );
        return false;
      }
      if (we - ws - (be - bs) < 60) {
        setError('Sisa jam kerja efektif setelah dikurangi istirahat minimal 60 menit.');
        return false;
      }
    }
    return true;
  }

  function goToStep(nextStep: number) {
    const clamped = Math.max(1, Math.min(5, nextStep));
    setError(null);
    setStep(clamped);
    setSearchParams({ step: String(clamped) });
  }

  function handleStepBarClick(targetStep: number) {
    if (targetStep <= step) {
      goToStep(targetStep);
      return;
    }
    if (targetStep === step + 1 && validateCurrentStep()) {
      goToStep(targetStep);
    }
  }

  function handlePrev() {
    if (step === 1) {
      navigate('/dashboard');
      return;
    }
    goToStep(step - 1);
  }

  function handleSkip() {
    saveOnboardingDraft(draft);
    navigate('/dashboard');
  }

  async function handleNextOrFinish() {
    setError(null);
    if (!validateCurrentStep()) {
      return;
    }

    if (step < 5) {
      goToStep(step + 1);
      return;
    }

    saveOnboardingDraft(draft);

    if (
      draft.nudgesEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'default'
    ) {
      try {
        void window.Notification.requestPermission();
      } catch {
        setError(null);
      }
    }

    if (!user) {
      navigate('/login', { replace: true });
      return;
    }

    setSaving(true);
    try {
      const safeWorkStart = normalizeHhmm(draft.workStart, DEFAULT_ONBOARDING_DRAFT.workStart);
      const safeWorkEnd = normalizeHhmm(draft.workEnd, DEFAULT_ONBOARDING_DRAFT.workEnd);
      const safeBreakStart = normalizeHhmm(draft.breakStart, DEFAULT_ONBOARDING_DRAFT.breakStart);
      const safeBreakEnd = normalizeHhmm(draft.breakEnd, DEFAULT_ONBOARDING_DRAFT.breakEnd);
      const safeBreak = clampBreakWithinWorkHours(
        safeWorkStart,
        safeWorkEnd,
        safeBreakStart,
        safeBreakEnd,
      );

      const saved = await saveOnboarding({
        work_start: safeWorkStart,
        work_end: safeWorkEnd,
        breaks: safeBreak
          ? [{ start: safeBreak.start, end: safeBreak.end, label: 'Istirahat utama' }]
          : [],
        work_days: dayKeysToIsoNumbers(draft.workDays),
        stretch_interval_minutes: normalizeStretchFrequency(draft.stretchFrequency),
        role: mapRoleChoiceToApi(draft.roleChoice),
        timezone: timezone || 'Asia/Jakarta',
        nudges_enabled: Boolean(draft.nudgesEnabled),
      });

      setOnboardingProfile(saved.data.profile);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        const fieldMessages = err.details?.fieldErrors
          ? Object.entries(err.details.fieldErrors)
              .filter(([, msgs]) => msgs.length > 0)
              .map(([field, msgs]) => `${field}: ${msgs.join(', ')}`)
          : [];
        const formMessages = err.details?.formErrors ?? [];
        const extra = [...formMessages, ...fieldMessages].join(' | ');
        setError(extra ? `${err.message} (${extra})` : err.message);
      } else {
        setError('Gagal menyimpan preferensi onboarding. Coba lagi sebentar.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (initializingSession) {
    return null;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.account_role === 'psychologist') {
    return <Navigate to="/psikolog" replace />;
  }

  const currentMeta = STEP_META[step - 1] ?? STEP_META[0];
  const tzLabel = getTimezoneShortLabel(timezone);

  return (
    <div className="flex min-h-dvh flex-col bg-white font-manrope text-[#111817]">
      <header className="sticky top-0 z-20 border-b border-[#EAF0EE] bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-4 px-5 lg:px-10">
          <Link to="/" aria-label="Beranda Uwind" className="inline-flex items-center gap-2 select-none">
            <span className="relative inline-block h-9 w-9 shrink-0 rounded-full bg-[#3F615C]">
              <img
                src={uwindMark}
                alt="Uwind"
                className="absolute left-2 top-2 h-5 w-5 object-contain"
              />
            </span>
            <span className="font-manrope text-[20px] font-bold leading-[25px] tracking-[-0.015em] text-[#111817]">
              wind
            </span>
          </Link>

          <div className="flex flex-1 items-center justify-center gap-3 sm:max-w-[400px]">
            <div className="flex flex-1 items-center gap-1.5 sm:max-w-[340px]">
              {[1, 2, 3, 4, 5].map((index) => {
                const filled = index <= step;
                const canJump = index <= step || index === step + 1;
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={!canJump}
                    aria-current={index === step ? 'step' : undefined}
                    aria-label={`Langkah ${index} dari 5`}
                    onClick={() => handleStepBarClick(index)}
                    className={`group flex flex-1 items-center rounded-full py-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059] ${
                      canJump ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-full rounded-full transition-colors ${
                        filled ? 'bg-[#356059]' : 'bg-[#E5EEEC] group-hover:bg-[#D2DFDB]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <span className="shrink-0 font-uwind-mono text-[12px] font-medium tabular-nums text-[#566562]">
              {step} / 5
            </span>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex h-11 shrink-0 items-center rounded-[10px] px-3 text-[13.5px] font-medium text-[#566562] transition-colors hover:bg-[#F7FAF9] hover:text-[#111817]"
          >
            Nanti dulu
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-center px-5 py-10 sm:px-0">
        <div className="flex items-center gap-4">
          <img
            src={currentMeta.mascot}
            alt={currentMeta.mascotAlt}
            className="h-12 w-12 shrink-0 object-contain"
          />
          <h1 className="font-manrope text-[23px] font-bold leading-[30px] tracking-[-0.018em] text-[#111817] sm:text-[28px] sm:leading-[36px]">
            {currentMeta.title}
          </h1>
        </div>

        <div className="mt-6">
          {step === 1 && <RoleStep draft={draft} tzLabel={tzLabel} onUpdate={updateDraft} />}
          {step === 2 && <WorkDaysStep draft={draft} tzLabel={tzLabel} onUpdate={updateDraft} />}
          {step === 3 && <WorkHoursStep draft={draft} tzLabel={tzLabel} onUpdate={updateDraft} />}
          {step === 4 && <BreakTimeStep draft={draft} tzLabel={tzLabel} onUpdate={updateDraft} />}
          {step === 5 && (
            <NotificationStep draft={draft} tzLabel={tzLabel} onUpdate={updateDraft} />
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-[#EABEB4] bg-[#FBECE8] px-4 py-3 text-[13px] font-medium text-[#7D3022]"
          >
            {error}
          </div>
        )}

        <footer
          className={`mt-7 flex gap-3 ${
            step === 5
              ? 'flex-col-reverse sm:flex-row sm:items-center sm:justify-between'
              : 'items-center justify-between'
          }`}
        >
          <button
            type="button"
            onClick={handlePrev}
            disabled={saving}
            className={`inline-flex h-11 items-center justify-center whitespace-nowrap rounded-[12px] border border-[#DDE7E4] bg-white px-4 text-[13.5px] font-medium text-[#111817] transition-colors hover:bg-[#F7FAF9] disabled:opacity-60 ${
              step === 5 ? 'w-full sm:w-auto' : ''
            }`}
          >
            {step === 1 ? '\u2190 Kembali ke Beranda' : '\u2190 Sebelumnya'}
          </button>

          <button
            type="button"
            onClick={() => void handleNextOrFinish()}
            disabled={saving}
            className={`inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[12px] bg-[#356059] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#2B4F49] disabled:opacity-60 ${
              step === 5 ? 'w-full sm:w-auto' : ''
            }`}
          >
            {saving
              ? 'Menyimpan...'
              : step === 5
                ? draft.nudgesEnabled
                  ? 'Aktifkan & Mulai Curhat \u2192'
                  : 'Simpan & Mulai Curhat \u2192'
                : 'Lanjut \u2192'}
          </button>
        </footer>
      </main>
    </div>
  );
}
