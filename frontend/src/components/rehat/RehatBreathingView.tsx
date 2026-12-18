import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BotanicalAmbientEngine, type BotanicalCueKind } from '../../utils/ambientAudio';

interface RehatBreathingViewProps {
  focusReturnControl?: ReactNode;
  onBack: () => void;
  onComplete: () => void;
}

const BREATH_PHASES = [
  {
    id: 'inhale',
    shortLabel: 'Tarik · 4 dtk',
    title: 'Tarik Napas',
    cue: 'Tarik napas pelan lewat hidung, biarkan perut ikut mengembang, bahu tetap santai.',
    imageSrc: '/rehat/napas/inhale.png',
    alt: 'Piko menarik napas pelan',
  },
  {
    id: 'hold1',
    shortLabel: 'Tahan · 4 dtk',
    title: 'Tahan Pelan',
    cue: 'Tahan napas dengan lembut tanpa menegangkan dada atau rahang.',
    imageSrc: '/rehat/napas/hold-in.png',
    alt: 'Piko menahan napas pelan',
  },
  {
    id: 'exhale',
    shortLabel: 'Hembus · 4 dtk',
    title: 'Hembus Napas',
    cue: 'Hembuskan perlahan lewat mulut, biarkan bahu turun lebih ringan.',
    imageSrc: '/rehat/napas/exhale.png',
    alt: 'Piko menghembuskan napas perlahan',
  },
  {
    id: 'hold2',
    shortLabel: 'Tahan · 4 dtk',
    title: 'Jeda Tenang',
    cue: 'Nikmati jeda hening sebentar sebelum siklus napas berikutnya dimulai.',
    imageSrc: '/rehat/napas/hold-out.png',
    alt: 'Piko beristirahat sejenak dalam jeda tenang',
  },
] as const;

const DURATION_OPTIONS = [1, 3, 5] as const;
const PHASE_DURATION_MS = 4000;
const BG_SCALE_SMALL = 0.55;
const BG_SCALE_FULL = 1;
const RING_VIEWBOX = 234;
const RING_CENTER = 117;
const RING_RADIUS = 107;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function easeInOutSine(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

function getBreathCueKind(phaseId: (typeof BREATH_PHASES)[number]['id']): BotanicalCueKind {
  if (phaseId === 'inhale') return 'rise';
  if (phaseId === 'exhale') return 'soft';
  return 'phase';
}

export function RehatBreathingView({
  focusReturnControl,
  onBack,
  onComplete,
}: RehatBreathingViewProps) {
  const [durationMinutes, setDurationMinutes] = useState<number>(3);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [phaseElapsedMs, setPhaseElapsedMs] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [previewed, setPreviewed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);
  const soundEnabledRef = useRef(true);
  const phaseIndexRef = useRef(0);
  const phaseElapsedMsRef = useRef(0);
  const totalElapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  const totalTargetSeconds = durationMinutes * 60;
  const activePhase = BREATH_PHASES[phaseIndex] ?? BREATH_PHASES[0];
  const phaseSecond = Math.min(4, Math.floor(phaseElapsedMs / 1000) + 1);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    audioRef.current = new BotanicalAmbientEngine();
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    let lastTime = performance.now();
    const targetTotalMs = totalTargetSeconds * 1000;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      totalElapsedMsRef.current += dt;
      const nextElapsedSec = Math.min(
        totalTargetSeconds,
        Math.floor(totalElapsedMsRef.current / 1000),
      );
      setElapsedSeconds((prev) => (prev === nextElapsedSec ? prev : nextElapsedSec));

      if (totalElapsedMsRef.current >= targetTotalMs && !completedRef.current) {
        completedRef.current = true;
        if (soundEnabledRef.current) {
          audioRef.current?.playCue('complete', 75);
        }
        setRunning(false);
        onComplete();
        return;
      }

      let nextPhaseMs = phaseElapsedMsRef.current + dt;
      let nextPhaseIdx = phaseIndexRef.current;
      while (nextPhaseMs >= PHASE_DURATION_MS) {
        nextPhaseMs -= PHASE_DURATION_MS;
        nextPhaseIdx = (nextPhaseIdx + 1) % BREATH_PHASES.length;
        if (soundEnabledRef.current) {
          const nextPhase = BREATH_PHASES[nextPhaseIdx] ?? BREATH_PHASES[0];
          audioRef.current?.playCue(getBreathCueKind(nextPhase.id), 62);
        }
      }
      phaseElapsedMsRef.current = nextPhaseMs;
      if (nextPhaseIdx !== phaseIndexRef.current) {
        phaseIndexRef.current = nextPhaseIdx;
        setPhaseIndex(nextPhaseIdx);
      }
      setPhaseElapsedMs(nextPhaseMs);

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [running, totalTargetSeconds, onComplete]);

  function handleChangeDuration(minutes: number) {
    setDurationMinutes(minutes);
    setElapsedSeconds(0);
    setPhaseIndex(0);
    setPhaseElapsedMs(0);
    setPreviewed(false);
    setRunning(false);
    phaseIndexRef.current = 0;
    phaseElapsedMsRef.current = 0;
    totalElapsedMsRef.current = 0;
    completedRef.current = false;
  }

  function handleSelectPhase(idx: number) {
    phaseIndexRef.current = idx;
    phaseElapsedMsRef.current = 0;
    setPhaseIndex(idx);
    setPhaseElapsedMs(0);
    setPreviewed(!running);
    if (soundEnabledRef.current) {
      const targetPhase = BREATH_PHASES[idx] ?? BREATH_PHASES[0];
      audioRef.current?.unlock();
      audioRef.current?.playCue(getBreathCueKind(targetPhase.id), 54);
    }
  }

  function handleToggleRunning() {
    if (running) {
      setRunning(false);
      return;
    }
    audioRef.current?.unlock();
    if (completedRef.current) {
      totalElapsedMsRef.current = 0;
      phaseElapsedMsRef.current = 0;
      phaseIndexRef.current = 0;
      completedRef.current = false;
      setElapsedSeconds(0);
      setPhaseIndex(0);
      setPhaseElapsedMs(0);
    }
    if (soundEnabledRef.current) {
      const current = BREATH_PHASES[phaseIndexRef.current] ?? BREATH_PHASES[0];
      audioRef.current?.playCue(getBreathCueKind(current.id), 65);
    }
    setPreviewed(false);
    setRunning(true);
  }

  const phaseProgress = Math.max(0, Math.min(1, phaseElapsedMs / PHASE_DURATION_MS));
  const easedProgress = easeInOutSine(phaseProgress);
  const laggedProgress = easeInOutSine(Math.max(0, (phaseProgress - 0.1) / 0.9));
  const holdShimmer = Math.sin(phaseProgress * Math.PI * 2) * 0.015;

  let bgScale: number;
  let echoScale: number;
  if (!running && previewed) {
    bgScale =
      activePhase.id === 'exhale' || activePhase.id === 'hold2'
        ? BG_SCALE_FULL
        : BG_SCALE_SMALL;
    echoScale =
      activePhase.id === 'exhale' || activePhase.id === 'hold2'
        ? 0.92
        : BG_SCALE_SMALL + 0.08;
  } else if (activePhase.id === 'inhale') {
    bgScale = BG_SCALE_FULL - (BG_SCALE_FULL - BG_SCALE_SMALL) * easedProgress;
    echoScale = BG_SCALE_FULL - (BG_SCALE_FULL - BG_SCALE_SMALL) * laggedProgress;
  } else if (activePhase.id === 'hold1') {
    bgScale = BG_SCALE_SMALL + (running ? holdShimmer : 0);
    echoScale = BG_SCALE_SMALL + 0.09 + (running ? holdShimmer * 1.6 : 0);
  } else if (activePhase.id === 'exhale') {
    bgScale = BG_SCALE_SMALL + (BG_SCALE_FULL - BG_SCALE_SMALL) * easedProgress;
    echoScale = BG_SCALE_SMALL + (BG_SCALE_FULL - BG_SCALE_SMALL) * laggedProgress;
  } else {
    bgScale = BG_SCALE_FULL - (running ? Math.abs(holdShimmer) * 0.8 : 0);
    echoScale = 0.92 + (running ? holdShimmer * 1.4 : 0);
  }

  const clampedBgScale = Math.max(0.52, Math.min(1, bgScale));
  const clampedEchoScale = Math.max(0.52, Math.min(1, echoScale));
  const auraOpacity = running ? 0.22 + ((clampedBgScale - BG_SCALE_SMALL) / 0.45) * 0.36 : 0.16;
  const auraScale = 0.94 + ((clampedBgScale - BG_SCALE_SMALL) / 0.45) * 0.14;

  let mascotTranslateY = 0;
  let mascotScale = 1;
  if (running) {
    if (activePhase.id === 'inhale') {
      mascotTranslateY = -3.5 * easedProgress;
      mascotScale = 1 + 0.045 * easedProgress;
    } else if (activePhase.id === 'hold1') {
      mascotTranslateY = -3.5 + Math.sin(phaseProgress * Math.PI * 2) * 1.4;
      mascotScale = 1.045;
    } else if (activePhase.id === 'exhale') {
      mascotTranslateY = -3.5 + 6 * easedProgress;
      mascotScale = 1.045 - 0.075 * easedProgress;
    } else {
      mascotTranslateY = 2.5 - 2.5 * easedProgress;
      mascotScale = 0.97 + 0.03 * easedProgress;
    }
  } else if (previewed) {
    mascotScale = activePhase.id === 'exhale' || activePhase.id === 'hold2' ? 0.98 : 1.03;
  }

  const orbitProgress = running || phaseElapsedMs > 0 ? phaseProgress : 0;
  const arcOffset = RING_CIRCUMFERENCE * (1 - orbitProgress);
  const orbitAngleRad = -Math.PI / 2 + orbitProgress * Math.PI * 2;
  const beadX = RING_CENTER + RING_RADIUS * Math.cos(orbitAngleRad);
  const beadY = RING_CENTER + RING_RADIUS * Math.sin(orbitAngleRad);

  return (
    <div className="flex w-full flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>{focusReturnControl}</div>
        <div className="flex items-center justify-end gap-1.5 text-[11.5px] font-medium text-[#566562]">
          <button type="button" onClick={onBack} className="hover:text-[#2F5952] hover:underline">
            Ruang Rehat / Beranda
          </button>
          <span>/</span>
          <span className="text-[#111817]">Latihan Napas</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_224px] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-[22px] border border-[#E5EEEC] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[19px] font-bold text-[#111817]">Latihan Napas Tenang</h1>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label={soundEnabled ? 'Matikan suara panduan' : 'Nyalakan suara panduan'}
                aria-pressed={soundEnabled}
                data-sound-enabled={soundEnabled ? 'true' : 'false'}
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) {
                    audioRef.current?.unlock();
                    audioRef.current?.playCue('phase', 52);
                  }
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                  soundEnabled
                    ? 'border-[#C6DFD7] bg-[#EEF5F2] text-[#2F5952]'
                    : 'border-[#E2ECE8] bg-[#F5F8F7] text-[#6A7B77]'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 7.5H6.8L11.5 3.8V16.2L6.8 12.5H3.5V7.5Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  {soundEnabled ? (
                    <path
                      d="M14.3 7.2C15.4 8.2 15.4 11.8 14.3 12.8M16.4 5.2C18.5 7.2 18.5 12.8 16.4 14.8"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  ) : (
                    <path
                      d="M14.2 7.5L18 11.3M18 7.5L14.2 11.3"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <span>{soundEnabled ? 'Suara' : 'Bisu'}</span>
              </button>

              <div className="inline-flex items-center gap-1 rounded-full bg-[#F2F7F5] p-1">
                {DURATION_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleChangeDuration(mins)}
                    className={`inline-flex h-8 items-center rounded-full px-3 text-[12px] font-semibold transition-colors ${
                      durationMinutes === mins
                        ? 'bg-[#2F5952] text-white'
                        : 'text-[#566562] hover:text-[#111817]'
                    }`}
                  >
                    {mins} mnt
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="my-2.5 flex flex-col items-center justify-center">
            <div className="flex flex-col items-center gap-1.5">
              <p
                key={`${activePhase.id}-${phaseSecond}`}
                className="uwind-second-pop tabular text-[26px] font-bold leading-none text-[#111817]"
              >
                {phaseSecond}
              </p>
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((dot) => {
                  const activeDot = dot <= phaseSecond && (running || phaseElapsedMs > 0);
                  const currentDot = dot === phaseSecond && (running || phaseElapsedMs > 0);
                  return (
                    <span
                      key={dot}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        currentDot
                          ? 'w-4 bg-[#2F5952]'
                          : activeDot
                            ? 'w-1.5 bg-[#76A898]'
                            : 'w-1.5 bg-[#D4E5DE]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="relative mt-3.5 flex h-[232px] w-[232px] items-center justify-center sm:h-[252px] sm:w-[252px]">
              <div
                aria-hidden="true"
                style={{
                  transform: `scale(${auraScale.toFixed(4)})`,
                  opacity: auraOpacity,
                  background:
                    'radial-gradient(circle, rgba(132,181,151,0.45) 0%, rgba(198,223,215,0.18) 54%, rgba(198,223,215,0) 74%)',
                }}
                className={`pointer-events-none absolute -inset-4 rounded-full ${
                  running ? 'will-change-transform' : 'transition-all duration-700 ease-out'
                }`}
              />

              <div className="relative flex h-[226px] w-[226px] items-center justify-center rounded-full border-[16px] border-[#C6DFD7] bg-white shadow-[inset_0_2px_12px_rgba(47,89,82,0.06)] sm:h-[246px] sm:w-[246px]">
                <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white">
                  <div
                    aria-hidden="true"
                    style={{
                      transform: `scale(${clampedEchoScale.toFixed(4)})`,
                      background:
                        'radial-gradient(circle at 50% 45%, rgba(226,243,236,0.45) 0%, rgba(188,220,208,0.52) 100%)',
                    }}
                    className={`pointer-events-none absolute inset-0 rounded-full ${
                      running
                        ? 'will-change-transform'
                        : 'transition-transform duration-700 ease-out'
                    }`}
                  />

                  <div
                    data-breath-bg-scale={clampedBgScale.toFixed(3)}
                    style={{
                      transform: `scale(${clampedBgScale.toFixed(4)})`,
                      background:
                        'radial-gradient(circle at 50% 38%, #F4FBF8 0%, #DAEDE6 64%, #C0DDD2 100%)',
                      boxShadow:
                        clampedBgScale > 0.85
                          ? 'inset 0 0 24px rgba(47,89,82,0.08)'
                          : 'inset 0 0 18px rgba(47,89,82,0.14)',
                    }}
                    className={`pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-[#A8CEC0] ${
                      running
                        ? 'will-change-transform'
                        : 'transition-transform duration-700 ease-out'
                    }`}
                  />

                  {running && activePhase.id === 'exhale' && (
                    <>
                      <div
                        key="wave-out-1"
                        aria-hidden="true"
                        className="uwind-breath-wave-out pointer-events-none absolute inset-0 rounded-full border-2 border-[#76AD9C]"
                      />
                      <div
                        key="wave-out-2"
                        aria-hidden="true"
                        style={{ animationDelay: '1s' }}
                        className="uwind-breath-wave-out pointer-events-none absolute inset-0 rounded-full border border-[#96C4B5]"
                      />
                    </>
                  )}

                  {running && activePhase.id === 'inhale' && (
                    <>
                      <div
                        key="wave-in-1"
                        aria-hidden="true"
                        className="uwind-breath-wave-in pointer-events-none absolute inset-0 rounded-full border-2 border-[#76AD9C]"
                      />
                      <div
                        key="wave-in-2"
                        aria-hidden="true"
                        style={{ animationDelay: '1s' }}
                        className="uwind-breath-wave-in pointer-events-none absolute inset-0 rounded-full border border-[#96C4B5]"
                      />
                    </>
                  )}

                  {running && (activePhase.id === 'hold1' || activePhase.id === 'hold2') && (
                    <div
                      key={`hold-ring-${activePhase.id}`}
                      aria-hidden="true"
                      style={{
                        inset: activePhase.id === 'hold1' ? '22%' : '4%',
                      }}
                      className="uwind-breath-hold-pulse pointer-events-none absolute rounded-full border border-[#6E9D8F]/70"
                    />
                  )}

                  <div
                    key={activePhase.id}
                    data-breath-phase={activePhase.id}
                    className="uwind-timer-swap relative z-10 flex items-center justify-center"
                  >
                    <img
                      src={activePhase.imageSrc}
                      alt={activePhase.alt}
                      width={114}
                      height={114}
                      style={{
                        transform: `translate3d(0, ${mascotTranslateY.toFixed(2)}px, 0) scale(${mascotScale.toFixed(4)})`,
                      }}
                      className={`h-[104px] w-[104px] select-none object-contain sm:h-[114px] sm:w-[114px] ${
                        running
                          ? 'will-change-transform'
                          : 'transition-transform duration-500 ease-out'
                      }`}
                    />
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${RING_VIEWBOX} ${RING_VIEWBOX}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-[10px] z-20 h-[calc(100%+20px)] w-[calc(100%+20px)]"
                >
                  <circle
                    cx={RING_CENTER}
                    cy={RING_CENTER}
                    r={RING_RADIUS}
                    fill="none"
                    stroke="#6E9D8F"
                    strokeWidth="2"
                    strokeOpacity="0.82"
                  />
                  {orbitProgress > 0.002 && (
                    <circle
                      cx={RING_CENTER}
                      cy={RING_CENTER}
                      r={RING_RADIUS}
                      fill="none"
                      stroke="#2F5952"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={arcOffset}
                      transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
                    />
                  )}
                  {(running || orbitProgress > 0.002) && (
                    <g>
                      <circle cx={beadX} cy={beadY} r="7.5" fill="#2F5952" fillOpacity="0.2" />
                      <circle cx={beadX} cy={beadY} r="4" fill="#2F5952" stroke="#FFFFFF" strokeWidth="1.5" />
                    </g>
                  )}
                </svg>
              </div>
            </div>

            <p
              key={`title-${activePhase.id}`}
              className="uwind-timer-swap mt-3.5 text-[21px] font-bold tracking-[-0.01em] text-[#2F5952]"
            >
              {activePhase.title}
            </p>

            <button
              type="button"
              aria-label={running ? 'Jeda latihan napas' : 'Mulai latihan napas'}
              onClick={handleToggleRunning}
              className="mt-2.5 inline-flex h-9 items-center justify-center gap-1.5 rounded-full border-2 border-[#2F5952] bg-white px-5 text-[12.5px] font-semibold text-[#2F5952] transition-all hover:bg-[#E5F2EC] active:scale-95"
            >
              {running ? (
                <>
                  <svg width="11" height="13" viewBox="0 0 14 16" fill="none" aria-hidden="true">
                    <rect x="2" y="2" width="3.2" height="12" rx="1.2" fill="currentColor" />
                    <rect x="8.8" y="2" width="3.2" height="12" rx="1.2" fill="currentColor" />
                  </svg>
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <svg width="11" height="13" viewBox="0 0 13 15" fill="none" aria-hidden="true">
                    <path d="M2 1.8L11.5 7.5L2 13.2V1.8Z" fill="currentColor" />
                  </svg>
                  <span>{elapsedSeconds === 0 && phaseElapsedMs === 0 ? 'Mulai' : 'Lanjut'}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col items-center gap-1.5 text-center">
            <p className="max-w-[520px] text-[13px] leading-[19px] text-[#4B5B58]">
              {activePhase.cue}
            </p>
            <div className="flex items-center gap-3 text-[12px] text-[#566562]">
              <span className="font-uwind-mono">
                {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')} /{' '}
                {durationMinutes}:00
              </span>
              <button
                type="button"
                onClick={onComplete}
                className="font-semibold text-[#2F5952] hover:underline"
              >
                Selesai lebih awal
              </button>
            </div>
          </div>
        </div>

        <aside className="flex flex-row gap-3 overflow-x-auto lg:flex-col lg:justify-between">
          {BREATH_PHASES.map((phase, idx) => {
            const active = idx === phaseIndex;
            const barPercent = active
              ? running || phaseElapsedMs > 0
                ? Math.round(phaseProgress * 100)
                : 0
              : 0;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => handleSelectPhase(idx)}
                className={`relative flex min-w-[150px] flex-1 flex-col justify-center overflow-hidden rounded-[14px] px-4 py-3.5 text-left transition-all lg:min-w-0 ${
                  active
                    ? 'border-[1.6px] border-[#2F5952] bg-[#E5F2EC]'
                    : 'border border-[#E8EFED] bg-[#F5F8F7] hover:bg-[#ECF4F0]'
                }`}
              >
                <p
                  className={`font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
                    active ? 'text-[#2F5952]' : 'text-[#566562]'
                  }`}
                >
                  FASE {idx + 1}
                  {active ? ' · AKTIF' : ''}
                </p>
                <p className="mt-1 text-[14px] font-bold text-[#111817]">{phase.shortLabel}</p>
                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-[#CBE1D8]"
                  >
                    <span
                      style={{ width: `${barPercent}%` }}
                      className="block h-full bg-[#2F5952]"
                    />
                  </span>
                )}
              </button>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
