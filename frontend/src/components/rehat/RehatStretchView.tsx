import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BotanicalAmbientEngine } from '../../utils/ambientAudio';

interface RehatStretchViewProps {
  focusReturnControl?: ReactNode;
  onBack: () => void;
  onComplete: () => void;
}

type StretchMotionKey =
  | 'neck_right'
  | 'neck_left'
  | 'shoulder_roll'
  | 'back_reach'
  | 'wrist_right'
  | 'wrist_left'
  | 'wrist_shake';

interface StretchSubPhase {
  id: string;
  chipLabel: string;
  sideLabel: string;
  directionBadge: string;
  title: string;
  cue: string;
  motion: StretchMotionKey;
  imageSrc: string;
  triggerSecondMax: number;
  triggerSecondMin: number;
}

interface StretchStep {
  id: number;
  chipLabel: string;
  eyebrow: string;
  durationSec: number;
  instructions: [string, string, string];
  subPhases: readonly StretchSubPhase[];
}

const pikoStretchNeckRight = '/rehat/stretch/neck-right.png';
const pikoStretchNeckLeft = '/rehat/stretch/neck-left.png';
const pikoStretchShoulder = '/rehat/stretch/shoulder.png';
const pikoStretchBack = '/rehat/stretch/back.png';
const pikoStretchWristRight = '/rehat/stretch/wrist-right.png';
const pikoStretchWristLeft = '/rehat/stretch/wrist-left.png';
const pikoStretchShake = '/rehat/stretch/shake.png';

const RING_VIEWBOX = 256;
const RING_CENTER = 128;
const RING_RADIUS = 114;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const STRETCH_STEPS: readonly StretchStep[] = [
  {
    id: 1,
    chipLabel: '1. Leher',
    eyebrow: 'GERAKAN 1 · LEHER',
    durationSec: 45,
    instructions: [
      '1. Duduk tegak dengan bahu rileks menjauh dari telinga.',
      '2. Miringkan telinga kanan mendekati bahu kanan perlahan hingga terasa tarikan lembut.',
      '3. Setelah 22 detik, pindah miringkan kepala ke sisi kiri dengan ritme napas yang sama.',
    ],
    subPhases: [
      {
        id: 'right',
        chipLabel: 'Sisi Kanan',
        sideLabel: 'SISI KANAN · 23 DTK',
        directionBadge: 'Miring ke kanan →',
        title: 'Miringkan kepala pelan ke kanan',
        cue: 'Tahan pelan di sisi kanan, rasakan tarikan lembut di leher kiri',
        motion: 'neck_right',
        imageSrc: pikoStretchNeckRight,
        triggerSecondMax: 45,
        triggerSecondMin: 23,
      },
      {
        id: 'left',
        chipLabel: 'Sisi Kiri',
        sideLabel: 'SISI KIRI · 22 DTK',
        directionBadge: '← Miring ke kiri',
        title: 'Miringkan kepala pelan ke kiri',
        cue: 'Ganti arah pelan ke sisi kiri, jaga kedua bahu tetap rileks',
        motion: 'neck_left',
        imageSrc: pikoStretchNeckLeft,
        triggerSecondMax: 22,
        triggerSecondMin: 0,
      },
    ],
  },
  {
    id: 2,
    chipLabel: '2. Bahu',
    eyebrow: 'GERAKAN 2 · BAHU',
    durationSec: 45,
    instructions: [
      '1. Angkat kedua bahu perlahan ke arah telinga sambil menarik napas.',
      '2. Putar kedua bahu ke belakang dan turunkan pelan sambil mengembuskan napas.',
      '3. Ulangi 6 sampai 8 putaran perlahan tanpa terburu-buru.',
    ],
    subPhases: [
      {
        id: 'roll',
        chipLabel: 'Putar Belakang',
        sideLabel: 'PUTAR BAHU · 45 DTK',
        directionBadge: '↻ Putar ke belakang',
        title: 'Putar kedua bahu pelan ke belakang',
        cue: 'Angkat saat tarik napas, putar ke belakang lalu turunkan rileks',
        motion: 'shoulder_roll',
        imageSrc: pikoStretchShoulder,
        triggerSecondMax: 45,
        triggerSecondMin: 0,
      },
    ],
  },
  {
    id: 3,
    chipLabel: '3. Punggung',
    eyebrow: 'GERAKAN 3 · PUNGGUNG ATAS',
    durationSec: 45,
    instructions: [
      '1. Kaitkan jari kedua tangan lalu dorong telapak tangan menghadap ke atas kepala.',
      '2. Tarik napas dalam sambil merasakan punggung atas dan rusuk ikut meregang.',
      '3. Tahan 15 detik, turunkan tangan pelan, lalu ulangi sekali lagi.',
    ],
    subPhases: [
      {
        id: 'reach',
        chipLabel: 'Regang Atas',
        sideLabel: 'PUNGGUNG · 45 DTK',
        directionBadge: '↑ Dorong ke atas',
        title: 'Buka dada dan satukan tangan ke atas',
        cue: 'Panjangkan tulang belakang ke atas, lalu buka dada perlahan',
        motion: 'back_reach',
        imageSrc: pikoStretchBack,
        triggerSecondMax: 45,
        triggerSecondMin: 0,
      },
    ],
  },
  {
    id: 4,
    chipLabel: '4. Pergelangan',
    eyebrow: 'GERAKAN 4 · PERGELANGAN TANGAN',
    durationSec: 45,
    instructions: [
      '1. Luruskan tangan kanan ke depan dengan telapak menghadap keluar, tarik jari pelan 20 detik.',
      '2. Ganti ke tangan kiri dan tahan peregangan lembut selama 20 detik.',
      '3. Akhiri dengan menggoyangkan kedua pergelangan tangan dengan santai.',
    ],
    subPhases: [
      {
        id: 'right',
        chipLabel: 'Tangan Kanan',
        sideLabel: 'TANGAN KANAN · 20 DTK',
        directionBadge: 'Regang kanan →',
        title: 'Regangkan pergelangan tangan kanan',
        cue: 'Tarik ujung jari tangan kanan pelan ke arah tubuh',
        motion: 'wrist_right',
        imageSrc: pikoStretchWristRight,
        triggerSecondMax: 45,
        triggerSecondMin: 26,
      },
      {
        id: 'left',
        chipLabel: 'Tangan Kiri',
        sideLabel: 'TANGAN KIRI · 19 DTK',
        directionBadge: '← Regang kiri',
        title: 'Regangkan pergelangan tangan kiri',
        cue: 'Pindah ke tangan kiri, jaga siku tetap lurus santai',
        motion: 'wrist_left',
        imageSrc: pikoStretchWristLeft,
        triggerSecondMax: 25,
        triggerSecondMin: 7,
      },
      {
        id: 'shake',
        chipLabel: 'Goyangkan',
        sideLabel: 'LEMASKAN · 6 DTK',
        directionBadge: '↔ Goyang santai',
        title: 'Goyangkan kedua tangan dengan santai',
        cue: 'Lepas ketegangan jari dan pergelangan setelah mengetik lama',
        motion: 'wrist_shake',
        imageSrc: pikoStretchShake,
        triggerSecondMax: 6,
        triggerSecondMin: 0,
      },
    ],
  },
];

function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')} : ${String(secs).padStart(2, '0')}`;
}

function formatCompactMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getMotionClass(motion: StretchMotionKey): string {
  switch (motion) {
    case 'neck_right':
      return 'uwind-stretch-neck-right';
    case 'neck_left':
      return 'uwind-stretch-neck-left';
    case 'shoulder_roll':
      return 'uwind-stretch-shoulder-roll';
    case 'back_reach':
      return 'uwind-stretch-back-reach';
    case 'wrist_right':
      return 'uwind-stretch-wrist-right';
    case 'wrist_left':
      return 'uwind-stretch-wrist-left';
    case 'wrist_shake':
      return 'uwind-stretch-shake';
  }
}

function findSubPhaseForSecond(step: StretchStep, second: number): StretchSubPhase {
  return (
    step.subPhases.find(
      (phase) => second <= phase.triggerSecondMax && second >= phase.triggerSecondMin,
    ) ?? step.subPhases[0]!
  );
}

function MotionGuideOverlay({ motion }: { motion: StretchMotionKey }) {
  if (motion === 'neck_right') {
    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <path
          d="M156 42C184 52 202 74 209 102"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="4 4"
          className="uwind-cue-lift"
        />
        <path
          d="M200 96L209.5 104L215 93.5"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (motion === 'neck_left') {
    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <path
          d="M100 42C72 52 54 74 47 102"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="4 4"
          className="uwind-cue-lift"
        />
        <path
          d="M56 96L46.5 104L41 93.5"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (motion === 'shoulder_roll') {
    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <g className="uwind-cue-lift">
          <path
            d="M44 128C44 111 54 98 69 96"
            stroke="#2F5952"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="3.5 3.5"
          />
          <path
            d="M64 90L71 96L64 102"
            stroke="#2F5952"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M212 128C212 111 202 98 187 96"
            stroke="#2F5952"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="3.5 3.5"
          />
          <path
            d="M192 90L185 96L192 102"
            stroke="#2F5952"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  }

  if (motion === 'back_reach') {
    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <g className="uwind-cue-lift">
          <path
            d="M114 48L128 35L142 48"
            stroke="#2F5952"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M119 60L128 51L137 60"
            stroke="#5E9586"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  }

  if (motion === 'wrist_right') {
    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <path
          d="M204 106C218 120 218 142 204 156"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="uwind-cue-lift"
        />
        <path
          d="M212 152L203 157L203 146"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (motion === 'wrist_left') {
    return (
      <svg
        viewBox="0 0 256 256"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <path
          d="M52 106C38 120 38 142 52 156"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="uwind-cue-lift"
        />
        <path
          d="M44 152L53 157L53 146"
          stroke="#2F5952"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
    >
      <g className="uwind-cue-lift">
        <path
          d="M46 116C40 124 40 134 46 142"
          stroke="#2F5952"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M54 120C50 126 50 132 54 138"
          stroke="#6E9D8F"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M210 116C216 124 216 134 210 142"
          stroke="#2F5952"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M202 120C206 126 206 132 202 138"
          stroke="#6E9D8F"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function RehatStretchView({ focusReturnControl, onBack, onComplete }: RehatStretchViewProps) {
  const initialDurationMs = STRETCH_STEPS[0]!.durationSec * 1000;
  const [stepIndex, setStepIndex] = useState(0);
  const [stepRemainingMs, setStepRemainingMs] = useState<number>(initialDurationMs);
  const [running, setRunning] = useState(false);
  const [manualSubPhaseId, setManualSubPhaseId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);
  const soundEnabledRef = useRef(true);
  const stepIndexRef = useRef(0);
  const stepRemainingMsRef = useRef(initialDurationMs);
  const lastAutoSubPhaseIdRef = useRef<string>(STRETCH_STEPS[0]!.subPhases[0]!.id);
  const completedRef = useRef(false);

  const currentStep = STRETCH_STEPS[stepIndex] ?? STRETCH_STEPS[0]!;
  const stepDurationMs = currentStep.durationSec * 1000;
  const stepRemaining = Math.ceil(stepRemainingMs / 1000);
  const autoSubPhase = findSubPhaseForSecond(currentStep, stepRemaining);

  const activeSubPhase =
    (!running && manualSubPhaseId
      ? currentStep.subPhases.find((p) => p.id === manualSubPhaseId)
      : null) ?? autoSubPhase;

  const remainingTotal =
    stepRemaining +
    STRETCH_STEPS.slice(stepIndex + 1).reduce((sum, item) => sum + item.durationSec, 0);

  const elapsedRatio =
    stepDurationMs > 0
      ? Math.max(0, Math.min(1, (stepDurationMs - stepRemainingMs) / stepDurationMs))
      : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - elapsedRatio);
  const orbitAngleRad = -Math.PI / 2 + elapsedRatio * Math.PI * 2;
  const beadX = RING_CENTER + RING_RADIUS * Math.cos(orbitAngleRad);
  const beadY = RING_CENTER + RING_RADIUS * Math.sin(orbitAngleRad);

  const breathCadence = Math.sin(((stepDurationMs - stepRemainingMs) / 4000) * Math.PI * 2);
  const bgPulseScale = running ? 0.9 + (breathCadence * 0.5 + 0.5) * 0.1 : 0.92;
  const auraOpacity = running ? 0.24 + (breathCadence * 0.5 + 0.5) * 0.22 : 0.14;
  const auraScale = running ? 0.96 + (breathCadence * 0.5 + 0.5) * 0.08 : 0.96;

  const activeInstructionIndex = (() => {
    if (stepIndex === 0) {
      if (activeSubPhase.id === 'left') return 2;
      return running && stepRemaining <= 39 ? 1 : 0;
    }
    if (stepIndex === 3) {
      if (activeSubPhase.id === 'shake') return 2;
      if (activeSubPhase.id === 'left') return 1;
      return 0;
    }
    if (!running && stepRemaining === currentStep.durationSec) return 0;
    const elapsed = currentStep.durationSec - stepRemaining;
    if (elapsed < 12) return 0;
    if (elapsed < 30) return 1;
    return 2;
  })();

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

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      const curIdx = stepIndexRef.current;
      const curStep = STRETCH_STEPS[curIdx] ?? STRETCH_STEPS[0]!;
      const nextMs = Math.max(0, stepRemainingMsRef.current - dt);

      if (nextMs <= 0) {
        if (curIdx < STRETCH_STEPS.length - 1) {
          const nextIdx = curIdx + 1;
          const nextStep = STRETCH_STEPS[nextIdx]!;
          const nextDurationMs = nextStep.durationSec * 1000;
          stepIndexRef.current = nextIdx;
          stepRemainingMsRef.current = nextDurationMs;
          lastAutoSubPhaseIdRef.current = nextStep.subPhases[0]!.id;
          setManualSubPhaseId(null);
          setStepIndex(nextIdx);
          setStepRemainingMs(nextDurationMs);
          if (soundEnabledRef.current) {
            audioRef.current?.playCue('rise', 70);
          }
          rafId = window.requestAnimationFrame(tick);
          return;
        }
        stepRemainingMsRef.current = 0;
        setStepRemainingMs(0);
        setRunning(false);
        if (!completedRef.current) {
          completedRef.current = true;
          if (soundEnabledRef.current) {
            audioRef.current?.playCue('complete', 78);
          }
        }
        return;
      }

      stepRemainingMsRef.current = nextMs;
      setStepRemainingMs(nextMs);

      const nextSub = findSubPhaseForSecond(curStep, Math.ceil(nextMs / 1000));
      if (nextSub.id !== lastAutoSubPhaseIdRef.current) {
        lastAutoSubPhaseIdRef.current = nextSub.id;
        if (soundEnabledRef.current) {
          audioRef.current?.playCue('phase', 64);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [running]);

  function handleSelectStep(idx: number, playSound = true) {
    const nextStep = STRETCH_STEPS[idx]!;
    const nextDurationMs = nextStep.durationSec * 1000;
    stepIndexRef.current = idx;
    stepRemainingMsRef.current = nextDurationMs;
    lastAutoSubPhaseIdRef.current = nextStep.subPhases[0]!.id;
    completedRef.current = false;
    setStepIndex(idx);
    setStepRemainingMs(nextDurationMs);
    setManualSubPhaseId(null);
    setRunning(false);
    if (playSound && soundEnabledRef.current) {
      audioRef.current?.unlock();
      audioRef.current?.playCue('rise', 56);
    }
  }

  function handleSelectSubPhase(phase: StretchSubPhase) {
    setManualSubPhaseId(phase.id);
    if (running) {
      const targetMs = phase.triggerSecondMax * 1000;
      stepRemainingMsRef.current = targetMs;
      lastAutoSubPhaseIdRef.current = phase.id;
      setStepRemainingMs(targetMs);
    }
    if (soundEnabledRef.current) {
      audioRef.current?.unlock();
      audioRef.current?.playCue('phase', 54);
    }
  }

  function handleToggleRunning() {
    if (!running) {
      audioRef.current?.unlock();
      if (stepRemainingMsRef.current <= 0) {
        const restartMs = currentStep.durationSec * 1000;
        stepRemainingMsRef.current = restartMs;
        lastAutoSubPhaseIdRef.current = currentStep.subPhases[0]!.id;
        completedRef.current = false;
        setStepRemainingMs(restartMs);
      } else if (manualSubPhaseId) {
        const chosen = currentStep.subPhases.find((p) => p.id === manualSubPhaseId);
        if (chosen && stepRemaining === currentStep.durationSec) {
          const jumpMs = chosen.triggerSecondMax * 1000;
          stepRemainingMsRef.current = jumpMs;
          lastAutoSubPhaseIdRef.current = chosen.id;
          setStepRemainingMs(jumpMs);
        }
      }
      setManualSubPhaseId(null);
      if (soundEnabledRef.current) {
        audioRef.current?.playCue('start', 66);
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  }

  function handleNextOrFinish() {
    if (stepIndex < STRETCH_STEPS.length - 1) {
      handleSelectStep(stepIndex + 1, true);
      return;
    }
    if (soundEnabledRef.current) {
      audioRef.current?.unlock();
      audioRef.current?.playCue('complete', 76);
    }
    onComplete();
  }

  const pikoMotionClass = getMotionClass(activeSubPhase.motion);
  const splitBoundaries = currentStep.subPhases
    .slice(1)
    .map((phase) => 1 - phase.triggerSecondMax / currentStep.durationSec);

  return (
    <div className="flex w-full flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817] sm:text-[26px]">
            Yuk mulai Stretch bareng Piko
          </h1>
          <p className="mt-1 text-[14px] text-[#566562]">
            Ikuti gerakan Piko pelan-pelan langsung dari meja kerjamu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {focusReturnControl}
          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#566562]">
            <button type="button" onClick={onBack} className="hover:text-[#2F5952] hover:underline">
              Ruang Rehat / Beranda
            </button>
            <span>/</span>
            <span className="text-[#111817]">Stretch</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="flex min-h-[466px] flex-col items-center justify-between rounded-[24px] border border-[#E2ECE8] bg-[#EEF5F2] px-6 py-5">
          <div className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex h-8 items-center rounded-full border border-[#DDE7E4] bg-white px-3.5 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#2F5952]">
              {activeSubPhase.sideLabel}
            </span>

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
                  audioRef.current?.playCue('phase', 54);
                }
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-colors ${
                soundEnabled
                  ? 'border-[#C6DFD7] bg-white text-[#2F5952]'
                  : 'border-[#DCE7E4] bg-[#F5F8F7] text-[#6A7B77]'
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true">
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
          </div>

          <div className="relative my-2.5 flex h-[256px] w-[256px] items-center justify-center">
            <div
              aria-hidden="true"
              style={{
                transform: `scale(${auraScale.toFixed(4)})`,
                opacity: auraOpacity,
                background:
                  'radial-gradient(circle, rgba(132,181,151,0.44) 0%, rgba(198,223,215,0.16) 56%, rgba(198,223,215,0) 74%)',
              }}
              className={`pointer-events-none absolute -inset-3 rounded-full ${
                running ? 'will-change-transform' : 'transition-all duration-700 ease-out'
              }`}
            />

            <svg
              viewBox={`0 0 ${RING_VIEWBOX} ${RING_VIEWBOX}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            >
              <circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                r={RING_RADIUS}
                fill="none"
                stroke="#C6DDD5"
                strokeWidth="5"
              />
              {splitBoundaries.map((ratio) => {
                const angle = -Math.PI / 2 + ratio * Math.PI * 2;
                const x1 = RING_CENTER + (RING_RADIUS - 6) * Math.cos(angle);
                const y1 = RING_CENTER + (RING_RADIUS - 6) * Math.sin(angle);
                const x2 = RING_CENTER + (RING_RADIUS + 6) * Math.cos(angle);
                const y2 = RING_CENTER + (RING_RADIUS + 6) * Math.sin(angle);
                return (
                  <line
                    key={ratio}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#6E9D8F"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                );
              })}
              {elapsedRatio > 0.002 && (
                <circle
                  cx={RING_CENTER}
                  cy={RING_CENTER}
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#2F5952"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringOffset}
                  transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
                />
              )}
              {(running || elapsedRatio > 0.002) && (
                <g>
                  <circle cx={beadX} cy={beadY} r="8" fill="#2F5952" fillOpacity="0.2" />
                  <circle
                    cx={beadX}
                    cy={beadY}
                    r="4.5"
                    fill="#2F5952"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                  />
                </g>
              )}
            </svg>

            <MotionGuideOverlay motion={activeSubPhase.motion} />

            <span
              key={`badge-${activeSubPhase.motion}`}
              className={`uwind-timer-swap absolute top-2 z-30 inline-flex h-7 items-center rounded-full bg-[#DCEFF6] px-3 text-[11px] font-semibold text-[#1B4F61] shadow-xs ${
                activeSubPhase.motion === 'neck_left' || activeSubPhase.motion === 'wrist_left'
                  ? '-left-2'
                  : '-right-2'
              }`}
            >
              {activeSubPhase.directionBadge}
            </span>

            <div className="relative z-10 flex h-[206px] w-[206px] items-center justify-center overflow-hidden rounded-full border border-[#D4E6DF] bg-white shadow-[inset_0_2px_14px_rgba(47,89,82,0.06)]">
              <div
                aria-hidden="true"
                data-stretch-bg-scale={bgPulseScale.toFixed(3)}
                style={{
                  transform: `scale(${bgPulseScale.toFixed(4)})`,
                  background:
                    'radial-gradient(circle at 50% 42%, #F4FBF8 0%, #DFEFE8 68%, #C9E1D8 100%)',
                }}
                className={`pointer-events-none absolute inset-[8%] rounded-full ring-1 ring-inset ring-[#B4D5C9]/80 ${
                  running ? 'will-change-transform' : 'transition-transform duration-700 ease-out'
                }`}
              />

              {running && (
                <>
                  <div
                    aria-hidden="true"
                    className="uwind-stretch-ripple pointer-events-none absolute inset-1 rounded-full border-[1.8px] border-[#7AB09F]"
                  />
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: '1.4s' }}
                    className="uwind-stretch-ripple pointer-events-none absolute inset-1 rounded-full border border-[#A2CBBF]"
                  />
                </>
              )}

              <div
                key={activeSubPhase.motion}
                className="uwind-timer-swap relative z-10 flex h-full w-full items-center justify-center"
              >
                <div
                  data-stretch-motion={activeSubPhase.motion}
                  className={`flex h-full w-full items-center justify-center ${pikoMotionClass}`}
                >
                  <img
                    src={activeSubPhase.imageSrc}
                    alt={activeSubPhase.title}
                    width={162}
                    height={162}
                    className="h-[162px] w-[162px] select-none object-contain"
                  />
                </div>
              </div>
            </div>
          </div>

          {currentStep.subPhases.length > 1 && (
            <div
              role="group"
              aria-label="Pilih sisi gerakan"
              className="mb-1.5 inline-flex items-center gap-1 rounded-full border border-[#D4E6DF] bg-white p-1"
            >
              {currentStep.subPhases.map((phase) => {
                const isSelected = activeSubPhase.id === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => handleSelectSubPhase(phase)}
                    className={`inline-flex h-7 items-center rounded-full px-3 text-[11.5px] font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#2F5952] text-white shadow-xs'
                        : 'text-[#566562] hover:bg-[#EEF5F2] hover:text-[#111817]'
                    }`}
                  >
                    {phase.chipLabel}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col items-center text-center">
            <p className="tabular font-uwind-mono text-[40px] font-bold leading-none tracking-[-0.02em] text-[#2F5952]">
              {formatMmSs(stepRemaining)}
            </p>
            <p className="mt-2 max-w-[340px] text-[13px] leading-[19px] text-[#4B5B58]">
              {activeSubPhase.cue}
            </p>

            <button
              type="button"
              aria-label={running ? 'Jeda timer stretch' : 'Mulai timer stretch'}
              onClick={handleToggleRunning}
              className="mt-3.5 inline-flex h-10 items-center justify-center gap-2 rounded-[12px] border-2 border-[#2F5952] bg-white px-5 text-[13px] font-semibold text-[#2F5952] transition-all hover:bg-[#E5F2EC] active:scale-[0.97]"
            >
              {running ? (
                <>
                  <svg width="13" height="14" viewBox="0 0 14 16" fill="none" aria-hidden="true">
                    <rect x="2" y="2" width="3.2" height="12" rx="1.2" fill="currentColor" />
                    <rect x="8.8" y="2" width="3.2" height="12" rx="1.2" fill="currentColor" />
                  </svg>
                  <span>Jeda Timer</span>
                </>
              ) : (
                <>
                  <svg width="12" height="14" viewBox="0 0 13 15" fill="none" aria-hidden="true">
                    <path d="M2 1.8L11.5 7.5L2 13.2V1.8Z" fill="currentColor" />
                  </svg>
                  <span>
                    {stepRemainingMs === stepDurationMs
                      ? 'Mulai Timer'
                      : stepRemainingMs <= 0
                        ? 'Ulangi Gerakan'
                        : 'Lanjut Timer'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex max-w-[490px] flex-col">
          <div>
            <span className="inline-flex h-8 items-center rounded-full bg-[#DCEFF6] px-4 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
              GERAKAN {stepIndex + 1} / {STRETCH_STEPS.length} · SISA{' '}
              {formatCompactMmSs(remainingTotal)}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {STRETCH_STEPS.map((step, idx) => {
              const active = idx === stepIndex;
              const done = idx < stepIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleSelectStep(idx, true)}
                  className={`relative inline-flex h-9 items-center gap-1.5 overflow-hidden rounded-full px-4 text-[12.5px] font-semibold transition-all active:scale-95 ${
                    active
                      ? 'bg-[#DCEFF6] text-[#1B4F61]'
                      : done
                        ? 'bg-[#E5F2EC] text-[#2F5952]'
                        : 'bg-[#F5F8F7] text-[#566562] hover:bg-[#E8F0EE] hover:text-[#111817]'
                  }`}
                >
                  {done && <span aria-hidden="true">✓</span>}
                  <span>{step.chipLabel}</span>
                  {active && elapsedRatio > 0.005 && (
                    <span
                      aria-hidden="true"
                      style={{ width: `${Math.round(elapsedRatio * 100)}%` }}
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-[#2F5952]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <p className="mt-5 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
            {currentStep.eyebrow}
          </p>
          <h2
            key={`stretch-title-${activeSubPhase.motion}`}
            className="uwind-timer-swap mt-1.5 text-[24px] font-bold leading-[32px] text-[#111817]"
          >
            {activeSubPhase.title}
          </h2>

          <div className="mt-4 flex flex-col gap-2.5">
            {currentStep.instructions.map((line, lineIdx) => {
              const isHighlighted = lineIdx === activeInstructionIndex;
              const linkedSubPhase =
                stepIndex === 0
                  ? lineIdx === 2
                    ? currentStep.subPhases[1]
                    : currentStep.subPhases[0]
                  : stepIndex === 3
                    ? currentStep.subPhases[lineIdx] ?? currentStep.subPhases[0]
                    : currentStep.subPhases[0];

              return (
                <button
                  key={line}
                  type="button"
                  onClick={() => {
                    if (linkedSubPhase && currentStep.subPhases.length > 1) {
                      handleSelectSubPhase(linkedSubPhase);
                    }
                  }}
                  className={`relative overflow-hidden rounded-[14px] border px-4 py-3 text-left text-[14px] leading-[21px] transition-all duration-300 ${
                    isHighlighted
                      ? 'border-[#9CC8BB] bg-[#EBF5F1] pl-5 font-medium text-[#16362F]'
                      : 'border-transparent bg-[#F5F8F7] text-[#223230] hover:bg-[#ECF3F0]'
                  }`}
                >
                  {isHighlighted && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2.5 left-1.5 w-1 rounded-full bg-[#2F5952]"
                    />
                  )}
                  {line}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="inline-flex h-11 min-w-[216px] items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[14px] font-semibold text-white transition-all hover:bg-[#244741] active:scale-[0.98]"
            >
              {stepIndex < STRETCH_STEPS.length - 1
                ? 'Gerakan Berikutnya'
                : 'Selesai & Kembali ke Rehat'}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-11 items-center justify-center rounded-[12px] px-4 text-[13.5px] font-semibold text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
