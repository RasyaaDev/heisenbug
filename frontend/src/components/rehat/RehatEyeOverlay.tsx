import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BotanicalAmbientEngine, type BotanicalCueKind } from '../../utils/ambientAudio';

interface RehatEyeOverlayProps {
  focusReturnControl?: ReactNode;
  onClose: () => void;
  onComplete: () => void;
}

interface EyeStage {
  id: 'start' | 'look_far' | 'rest_eyes' | 'refreshed';
  shortLabel: string;
  durationLabel: string;
  heading: string;
  subtitle: string;
  imageSrc: string;
  alt: string;
  jumpRemainingMs: number;
}

const TOTAL_DURATION_MS = 20000;
const RING_VIEWBOX = 234;
const RING_CENTER = 117;
const RING_RADIUS = 107;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const EYE_STAGES: readonly EyeStage[] = [
  {
    id: 'start',
    shortLabel: 'Lepas layar',
    durationLabel: 'Detik 20-16',
    heading: 'Lepaskan fokus dari layar pelan-pelan',
    subtitle: 'Tarik napas santai dan beri jeda sejenak untuk otot matamu.',
    imageSrc: '/rehat/mata/start.png',
    alt: 'Piko melepas kacamata untuk memulai rehat mata',
    jumpRemainingMs: 20000,
  },
  {
    id: 'look_far',
    shortLabel: 'Pandang 6m',
    durationLabel: 'Detik 15-7',
    heading: 'Alihkan pandangan ke titik sejauh 6 meter',
    subtitle: 'Lihat jendela, dinding jauh, atau objek di seberang ruangan tanpa memicing.',
    imageSrc: '/rehat/mata/look-far.png',
    alt: 'Piko memandang titik jauh 6 meter',
    jumpRemainingMs: 15000,
  },
  {
    id: 'rest_eyes',
    shortLabel: 'Pejamkan',
    durationLabel: 'Detik 6-1',
    heading: 'Kedipkan atau pejamkan mata sejenak',
    subtitle: 'Biarkan kelopak mata rileks agar kelembapan mata kembali pulih.',
    imageSrc: '/rehat/mata/rest-eyes.png',
    alt: 'Piko menenangkan mata yang terpejam',
    jumpRemainingMs: 6000,
  },
  {
    id: 'refreshed',
    shortLabel: 'Segar lagi',
    durationLabel: 'Selesai · 00:00',
    heading: '20 detik selesai! Matamu lebih rileks',
    subtitle: 'Kamu sudah siap kembali melihat layar dengan pandangan yang lebih segar.',
    imageSrc: '/rehat/mata/refreshed.png',
    alt: 'Piko kembali segar setelah rehat mata 20 detik',
    jumpRemainingMs: 0,
  },
];

function getStageIndexForSeconds(secondsLeft: number): number {
  if (secondsLeft <= 0) return 3;
  if (secondsLeft <= 6) return 2;
  if (secondsLeft <= 15) return 1;
  return 0;
}

function getEyeCueKind(stageId: EyeStage['id']): BotanicalCueKind {
  if (stageId === 'start') return 'start';
  if (stageId === 'look_far') return 'rise';
  if (stageId === 'rest_eyes') return 'soft';
  return 'complete';
}

export function RehatEyeOverlay({
  focusReturnControl,
  onClose,
  onComplete,
}: RehatEyeOverlayProps) {
  const [remainingMs, setRemainingMs] = useState(TOTAL_DURATION_MS);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);
  const soundEnabledRef = useRef(true);
  const remainingMsRef = useRef(TOTAL_DURATION_MS);
  const lastStageIdRef = useRef<EyeStage['id']>('start');
  const finishedRef = useRef(false);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const activeStageIndex = getStageIndexForSeconds(secondsLeft);
  const activeStage = EYE_STAGES[activeStageIndex] ?? EYE_STAGES[0]!;
  const isFinished = remainingMs <= 0;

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

      const nextMs = Math.max(0, remainingMsRef.current - dt);
      remainingMsRef.current = nextMs;
      setRemainingMs(nextMs);

      const nextSecondsLeft = Math.ceil(nextMs / 1000);
      const nextStage = EYE_STAGES[getStageIndexForSeconds(nextSecondsLeft)] ?? EYE_STAGES[0]!;
      if (nextStage.id !== lastStageIdRef.current) {
        lastStageIdRef.current = nextStage.id;
        if (nextMs > 0 && soundEnabledRef.current) {
          audioRef.current?.playCue(getEyeCueKind(nextStage.id), 68);
        }
      }

      if (nextMs <= 0) {
        setRunning(false);
        if (!finishedRef.current) {
          finishedRef.current = true;
          lastStageIdRef.current = 'refreshed';
          if (soundEnabledRef.current) {
            audioRef.current?.playCue('complete', 78);
          }
        }
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [running]);

  function handleToggleRunning() {
    if (running) {
      setRunning(false);
      return;
    }
    audioRef.current?.unlock();
    if (remainingMsRef.current <= 0) {
      remainingMsRef.current = TOTAL_DURATION_MS;
      lastStageIdRef.current = 'start';
      finishedRef.current = false;
      setRemainingMs(TOTAL_DURATION_MS);
    }
    const startStage =
      EYE_STAGES[getStageIndexForSeconds(Math.ceil(remainingMsRef.current / 1000))] ??
      EYE_STAGES[0]!;
    lastStageIdRef.current = startStage.id;
    if (soundEnabledRef.current) {
      audioRef.current?.playCue(getEyeCueKind(startStage.id), 66);
    }
    setRunning(true);
  }

  function handleReset() {
    setRunning(false);
    remainingMsRef.current = TOTAL_DURATION_MS;
    lastStageIdRef.current = 'start';
    finishedRef.current = false;
    setRemainingMs(TOTAL_DURATION_MS);
  }

  function handleSelectStage(stage: EyeStage) {
    remainingMsRef.current = stage.jumpRemainingMs;
    lastStageIdRef.current = stage.id;
    finishedRef.current = stage.jumpRemainingMs === 0;
    setRemainingMs(stage.jumpRemainingMs);
    if (stage.jumpRemainingMs === 0) {
      setRunning(false);
    }
    if (soundEnabledRef.current) {
      audioRef.current?.unlock();
      audioRef.current?.playCue(getEyeCueKind(stage.id), 58);
    }
  }

  const elapsedRatio = Math.max(0, Math.min(1, (TOTAL_DURATION_MS - remainingMs) / TOTAL_DURATION_MS));
  const arcOffset = RING_CIRCUMFERENCE * (1 - elapsedRatio);
  const orbitAngleRad = -Math.PI / 2 + elapsedRatio * Math.PI * 2;
  const beadX = RING_CENTER + RING_RADIUS * Math.cos(orbitAngleRad);
  const beadY = RING_CENTER + RING_RADIUS * Math.sin(orbitAngleRad);

  const stageProgressPercent = (() => {
    if (activeStageIndex === 0) {
      return Math.round(((20000 - Math.max(15000, remainingMs)) / 5000) * 100);
    }
    if (activeStageIndex === 1) {
      return Math.round(((15000 - Math.max(6000, remainingMs)) / 9000) * 100);
    }
    if (activeStageIndex === 2) {
      return Math.round(((6000 - Math.max(0, remainingMs)) / 6000) * 100);
    }
    return 100;
  })();

  return (
    <div className="flex w-full flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>{focusReturnControl}</div>
        <div className="flex items-center justify-end gap-1.5 text-[11.5px] font-medium text-[#566562]">
          <button type="button" onClick={onClose} className="hover:text-[#2F5952] hover:underline">
            Ruang Rehat / Beranda
          </button>
          <span>/</span>
          <span className="text-[#111817]">Rehat Mata</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_224px] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-[22px] border border-[#E5EEEC] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[19px] font-bold text-[#111817]">Rehat Mata 20-20-20</h1>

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
                    audioRef.current?.playCue('phase', 54);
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

              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F7F5] p-1">
                <span className="inline-flex h-8 items-center rounded-full bg-white px-3 font-uwind-mono text-[11.5px] font-semibold text-[#2F5952]">
                  6 meter · 20 dtk
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold text-[#566562] transition-colors hover:bg-white hover:text-[#111817]"
                >
                  <span aria-hidden="true">↻</span>
                  <span>Ulangi</span>
                </button>
              </div>
            </div>
          </div>

          <div className="my-2.5 flex flex-col items-center justify-center">
            <p className="tabular font-uwind-mono text-[26px] font-bold leading-none text-[#111817]">
              00 : {String(secondsLeft).padStart(2, '0')}
            </p>

            <div className="relative mt-3.5 flex h-[232px] w-[232px] items-center justify-center sm:h-[252px] sm:w-[252px]">
              <div
                aria-hidden="true"
                style={{
                  opacity: running ? 0.42 : 0.2,
                  background:
                    'radial-gradient(circle, rgba(132,181,151,0.38) 0%, rgba(198,223,215,0.16) 56%, rgba(198,223,215,0) 74%)',
                }}
                className="pointer-events-none absolute -inset-4 rounded-full transition-opacity duration-500"
              />

              <div className="relative flex h-[226px] w-[226px] items-center justify-center rounded-full border-[16px] border-[#C6DFD7] bg-white shadow-[inset_0_2px_12px_rgba(47,89,82,0.06)] sm:h-[246px] sm:w-[246px]">
                <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white">
                  <div
                    aria-hidden="true"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 42%, #F5FBF8 0%, #DFEFE8 70%, #CBE2D9 100%)',
                    }}
                    className={`pointer-events-none absolute inset-[16%] rounded-full ring-1 ring-inset ring-[#B4D5C9] transition-transform duration-700 ease-out ${
                      activeStage.id === 'look_far'
                        ? 'scale-[1.12]'
                        : activeStage.id === 'rest_eyes'
                          ? 'scale-[0.94]'
                          : activeStage.id === 'refreshed'
                            ? 'scale-[1.18]'
                            : 'scale-100'
                    }`}
                  />

                  <div
                    key={activeStage.id}
                    data-eye-stage={activeStage.id}
                    className="uwind-timer-swap relative z-10 flex items-center justify-center"
                  >
                    <img
                      src={activeStage.imageSrc}
                      alt={activeStage.alt}
                      width={122}
                      height={122}
                      className={`h-[112px] w-[112px] select-none object-contain sm:h-[122px] sm:w-[122px] ${
                        running ? 'uwind-piko-bob-calm' : ''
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
                  {elapsedRatio > 0.002 && (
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
                  {(running || elapsedRatio > 0.002) && (
                    <g>
                      <circle cx={beadX} cy={beadY} r="7.5" fill="#2F5952" fillOpacity="0.2" />
                      <circle
                        cx={beadX}
                        cy={beadY}
                        r="4"
                        fill="#2F5952"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  )}
                </svg>
              </div>
            </div>

            <p
              key={`eye-heading-${activeStage.id}`}
              className="uwind-timer-swap mt-3.5 text-center text-[19px] font-bold tracking-[-0.01em] text-[#2F5952]"
            >
              {activeStage.heading}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                aria-label={running ? 'Jeda rehat mata' : 'Mulai rehat mata'}
                onClick={handleToggleRunning}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border-2 border-[#2F5952] bg-white px-5 text-[12.5px] font-semibold text-[#2F5952] transition-all hover:bg-[#E5F2EC] active:scale-95"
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
                    <span>
                      {isFinished
                        ? 'Ulangi 20 Detik'
                        : remainingMs === TOTAL_DURATION_MS
                          ? 'Mulai'
                          : 'Lanjut'}
                    </span>
                  </>
                )}
              </button>

              {isFinished && (
                <button
                  type="button"
                  onClick={onComplete}
                  className="inline-flex h-9 items-center justify-center rounded-full bg-[#2F5952] px-5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
                >
                  Selesai &amp; Kembali
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex w-full max-w-[440px] items-center justify-between gap-3 rounded-[12px] border border-[#E2ECE8] bg-[#F4F8F6] px-4 py-2 text-[12px] font-medium text-[#2F5952]">
              <span>Layarmu</span>
              <div className="relative flex flex-1 items-center justify-center gap-2 font-uwind-mono text-[11px] text-[#566562]">
                <span className="h-px flex-1 bg-[#BBD3CA]" />
                <span className="shrink-0 font-semibold text-[#2F5952]">6 meter</span>
                <span className="h-px flex-1 bg-[#BBD3CA]" />
                <span>→</span>
                {running && activeStage.id === 'look_far' && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden"
                  >
                    <span className="uwind-gaze-travel block h-1.5 w-1.5 rounded-full bg-[#2F5952]" />
                  </span>
                )}
              </div>
              <span>Titik jauh</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[12px] text-[#566562]">
              <span>{activeStage.subtitle}</span>
              {!isFinished && (
                <button
                  type="button"
                  onClick={onComplete}
                  className="font-semibold text-[#2F5952] hover:underline"
                >
                  Selesai lebih awal
                </button>
              )}
            </div>
          </div>
        </div>

        <aside className="flex flex-row gap-3 overflow-x-auto lg:flex-col lg:justify-between">
          {EYE_STAGES.map((stage, idx) => {
            const active = idx === activeStageIndex;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => handleSelectStage(stage)}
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
                  TAHAP {idx + 1}
                  {active ? ' · AKTIF' : ''}
                </p>
                <p className="mt-1 text-[14px] font-bold text-[#111817]">{stage.shortLabel}</p>
                <p className="mt-0.5 text-[11.5px] text-[#566562]">{stage.durationLabel}</p>
                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-[#CBE1D8]"
                  >
                    <span
                      style={{ width: `${Math.max(0, Math.min(100, stageProgressPercent))}%` }}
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
