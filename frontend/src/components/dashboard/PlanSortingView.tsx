import { useEffect, useState } from 'react';

interface PlanSortingViewProps {
  shortDate: string;
  workEndLabel: string;
  phase?: 'running' | 'finishing';
}

const pikoSorting = '/dashboard/mascots/piko-sorting.png';

const SORTING_STEPS = [
  {
    idx: 1 as const,
    num: '01',
    title: 'Membaca ceritamu',
    detail: 'Menangkap agenda, tenggat, dan nada energimu hari ini.',
  },
  {
    idx: 2 as const,
    num: '02',
    title: 'Menakar beban mental',
    detail: 'Menghitung bobot kognitif & sisa ruang kapasitas kerjamu.',
  },
  {
    idx: 3 as const,
    num: '03',
    title: 'Menyusun 3 Tugas Utama',
    detail: 'Memilih prioritas inti dan memisahkan urusan sampingan.',
  },
];

const CALM_TIPS = [
  'Tugas berat dibatasi maksimal 3 Tugas Utama agar fokusmu tetap aman.',
  'Tarik napas pelan 4 detik sambil Piko merapikan antrean harimu.',
  'Tugas yang belum mendesak otomatis ditaruh ke daftar sampingan opsional.',
];

export function PlanSortingView({
  shortDate,
  workEndLabel,
  phase = 'running',
}: PlanSortingViewProps) {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [progress, setProgress] = useState<number>(12);
  const [tipIndex, setTipIndex] = useState<number>(0);

  useEffect(() => {
    if (phase === 'finishing') {
      setActiveStep(4);
      setProgress(100);
      return;
    }

    const startMs = Date.now();
    setActiveStep(1);
    setProgress(12);

    const t1 = window.setTimeout(() => setActiveStep(2), 1400);
    const t2 = window.setTimeout(() => setActiveStep(3), 3000);

    const progressTimer = window.setInterval(() => {
      const elapsedSec = (Date.now() - startMs) / 1000;
      const eased = Math.min(92, Math.round(12 + 80 * (1 - Math.exp(-elapsedSec / 4.2))));
      setProgress(eased);
    }, 160);

    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % CALM_TIPS.length);
    }, 4400);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearInterval(progressTimer);
      window.clearInterval(tipTimer);
    };
  }, [phase]);

  const isFinishing = phase === 'finishing' || activeStep === 4;
  const currentStepMeta =
    SORTING_STEPS[Math.min(SORTING_STEPS.length - 1, Math.max(0, activeStep - 1))] ??
    SORTING_STEPS[0]!;

  return (
    <div className="mx-auto flex w-full max-w-[840px] flex-1 flex-col items-center px-1 py-4">
      <div className="my-auto w-full rounded-[20px] border border-[#DCE8E4] bg-white p-5 shadow-[0_14px_38px_rgba(23,54,48,0.06)] sm:p-6">
        <div className="relative overflow-hidden rounded-[18px] bg-[linear-gradient(125deg,#EAF4EE_0%,#F2F8F5_55%,#E1F0E9_100%)] px-6 py-7 sm:px-8 sm:py-8">
          <div
            aria-hidden="true"
            className="uwind-ambient-drift pointer-events-none absolute -right-14 -top-16 h-[220px] w-[280px] rounded-full bg-[#BBDCD3] opacity-45 blur-[58px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-12 h-[180px] w-[240px] rounded-full bg-[#F6E4BE] opacity-40 blur-[58px]"
          />

          <div className="relative z-10 flex flex-col items-center gap-7 sm:flex-row sm:items-center">
            <div className="relative flex h-[176px] w-[176px] shrink-0 items-center justify-center sm:h-[196px] sm:w-[196px]">
              <div
                aria-hidden="true"
                className="uwind-breath-halo pointer-events-none absolute left-1/2 top-1/2 h-[146px] w-[146px] rounded-full bg-[#C6E4D8]/75 blur-[14px]"
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 180 180"
                className="uwind-orbit-slow pointer-events-none absolute inset-0 h-full w-full"
              >
                <circle
                  cx="90"
                  cy="90"
                  r="80"
                  fill="none"
                  stroke="#356059"
                  strokeOpacity="0.22"
                  strokeWidth="1.5"
                  strokeDasharray="6 8"
                />
                <circle cx="90" cy="10" r="4.5" fill="#E5B35C" />
                <circle cx="170" cy="90" r="3.5" fill="#356059" fillOpacity="0.65" />
              </svg>

              <span
                aria-hidden="true"
                className="uwind-sort-chip absolute -left-1 top-3 rounded-[10px] border border-[#CFE2DB] bg-white/95 px-2 py-1 font-uwind-mono text-[10.5px] font-bold text-[#234A42] shadow-xs"
              >
                #1 Prioritas
              </span>
              <span
                aria-hidden="true"
                style={{ animationDelay: '0.9s' }}
                className="uwind-sort-chip absolute -right-2 bottom-5 rounded-[10px] border border-[#EBD6A8] bg-[#FFFBF2]/95 px-2 py-1 font-uwind-mono text-[10.5px] font-bold text-[#7A5216] shadow-xs"
              >
                Beban 1-5
              </span>

              <img
                src={pikoSorting}
                alt="Piko sedang memilah rencana harianmu"
                width={154}
                height={154}
                className="uwind-piko-bob-calm relative z-10 h-[136px] w-[136px] object-contain sm:h-[154px] sm:w-[154px]"
              />
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="inline-flex items-center gap-2 rounded-[10px] bg-white/85 px-3 py-1">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="uwind-beacon-ring absolute inline-flex h-full w-full rounded-full bg-[#356059]" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#356059]" />
                </span>
                <span className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#234A42]">
                  PIKO MENYUSUN PLAN · {shortDate}
                </span>
              </div>

              <h1 className="mt-3 text-[22px] font-bold leading-[30px] tracking-[-0.02em] text-[#111817] sm:text-[26px] sm:leading-[34px]">
                Bentar ya, Piko pilah pelan-pelan biar harimu nggak berasa penuh.
              </h1>

              <p className="mt-2 text-[13.5px] leading-[21px] text-[#4B5B58]">
                {currentStepMeta.detail} Batas kerja aman sampai jam{' '}
                <span className="font-uwind-mono font-semibold text-[#234A42]">{workEndLabel}</span>.
              </p>

              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#234A42]">
                    <span>{isFinishing ? 'Rencana siap dibuka' : currentStepMeta.title}</span>
                    {!isFinishing && (
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span
                          className="uwind-dot-wave h-1.5 w-1.5 rounded-full bg-[#356059]"
                          style={{ animationDelay: '0ms' }}
                        />
                        <span
                          className="uwind-dot-wave h-1.5 w-1.5 rounded-full bg-[#356059]"
                          style={{ animationDelay: '240ms' }}
                        />
                        <span
                          className="uwind-dot-wave h-1.5 w-1.5 rounded-full bg-[#356059]"
                          style={{ animationDelay: '480ms' }}
                        />
                      </span>
                    )}
                  </span>
                  <span className="font-uwind-mono font-bold text-[#2F5952]">{progress}%</span>
                </div>

                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/90">
                  <div
                    className="relative h-full overflow-hidden rounded-full bg-[linear-gradient(90deg,#2F5952_0%,#457B71_100%)] transition-[width] duration-500 ease-out"
                    style={{ width: `${progress}%` }}
                  >
                    <div
                      aria-hidden="true"
                      className="uwind-shimmer-sweep absolute inset-y-0 left-0 w-1/2 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.45)_50%,transparent_100%)]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SORTING_STEPS.map((step) => {
            const isDone = step.idx < activeStep;
            const isCurrent = step.idx === activeStep;
            return (
              <div
                key={step.num}
                className={`flex min-h-[88px] flex-col justify-center rounded-[16px] border px-4 py-3.5 transition-all duration-300 ${
                  isDone
                    ? 'border-[#C9E2D8] bg-[#E8F4EE]'
                    : isCurrent
                      ? 'border-[#E7CE97] bg-[#FBF3E2] shadow-[0_6px_18px_rgba(213,156,67,0.12)]'
                      : 'border-[#EAF0EE] bg-[#F8FBFA]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.04em] ${
                      isDone
                        ? 'text-[#234A42]'
                        : isCurrent
                          ? 'text-[#7A5216]'
                          : 'text-[#6A7B77]'
                    }`}
                  >
                    {step.num} · {isDone ? 'SELESAI' : isCurrent ? 'PROSES' : 'BERIKUTNYA'}
                  </p>
                  {isDone ? (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2F5952] text-[10px] font-bold text-white">
                      ✓
                    </span>
                  ) : isCurrent ? (
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="uwind-beacon-ring absolute inline-flex h-full w-full rounded-full bg-[#D59C43]" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#C48224]" />
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-[14px] font-bold text-[#111817]">{step.title}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-2.5 rounded-[12px] border border-[#EAF0EE] bg-[#F7FAF9] px-4 py-3 text-[13px] text-[#4B5B58]">
          <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#356059]" />
          <span key={tipIndex} className="uwind-enter">
            {CALM_TIPS[tipIndex]}
          </span>
        </div>
      </div>
    </div>
  );
}
