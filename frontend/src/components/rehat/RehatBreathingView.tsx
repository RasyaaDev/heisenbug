import { useEffect, useRef, useState } from 'react';
import { BotanicalAmbientEngine } from '../../utils/ambientAudio';
import { loadStudioAudioPrefs } from '../../utils/timerStorage';

interface RehatBreathingViewProps {
  onBack: () => void;
  onComplete: () => void;
}

const pikoNapas = '/rehat/mascots/piko-napas.webp';

const BREATH_PHASES = [
  {
    id: 'inhale',
    shortLabel: 'Tarik · 4 dtk',
    title: 'Tarik Napas',
    cue: 'Tarik napas pelan lewat hidung, biarkan perut ikut mengembang, bahu tetap santai.',
    scale: 'scale-[1.05]',
  },
  {
    id: 'hold1',
    shortLabel: 'Tahan · 4 dtk',
    title: 'Tahan Pelan',
    cue: 'Tahan napas dengan lembut tanpa menegangkan dada atau rahang.',
    scale: 'scale-[1.05]',
  },
  {
    id: 'exhale',
    shortLabel: 'Hembus · 4 dtk',
    title: 'Hembus Napas',
    cue: 'Hembuskan perlahan lewat mulut, biarkan bahu turun lebih ringan.',
    scale: 'scale-[0.95]',
  },
  {
    id: 'hold2',
    shortLabel: 'Tahan · 4 dtk',
    title: 'Jeda Tenang',
    cue: 'Nikmati jeda hening sebentar sebelum siklus napas berikutnya dimulai.',
    scale: 'scale-[0.95]',
  },
] as const;

const DURATION_OPTIONS = [1, 3, 5] as const;

export function RehatBreathingView({ onBack, onComplete }: RehatBreathingViewProps) {
  const [durationMinutes, setDurationMinutes] = useState<number>(3);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [phaseSecond, setPhaseSecond] = useState(1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);

  const totalTargetSeconds = durationMinutes * 60;
  const activePhase = BREATH_PHASES[phaseIndex] ?? BREATH_PHASES[0];

  useEffect(() => {
    audioRef.current = new BotanicalAmbientEngine();
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const nextElapsed = prev + 1;
        if (nextElapsed >= totalTargetSeconds) {
          const prefs = loadStudioAudioPrefs();
          void audioRef.current?.playChime(prefs.bellVolume, 'break_done');
          setRunning(false);
          setCompleted(true);
        }
        return nextElapsed;
      });
      setPhaseSecond((prev) => {
        if (prev < 4) return prev + 1;
        setPhaseIndex((pIdx) => (pIdx + 1) % BREATH_PHASES.length);
        return 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, totalTargetSeconds, onComplete]);

  function handleChangeDuration(minutes: number) {
    setDurationMinutes(minutes);
    setElapsedSeconds(0);
    setPhaseIndex(0);
    setPhaseSecond(1);
    setRunning(false);
    setCompleted(false);
  }

  return (
    <div className="flex w-full flex-col">
      <div className="mb-3 flex items-center justify-end gap-1.5 text-[11.5px] font-medium text-[#566562]">
        <button type="button" onClick={onBack} className="hover:text-[#2F5952] hover:underline">
          Ruang Rehat / Beranda
        </button>
        <span>/</span>
        <span className="text-[#111817]">Latihan Napas</span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_224px] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-[22px] border border-[#E5EEEC] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[19px] font-bold text-[#111817]">Latihan Napas Tenang</h1>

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

          <div className="my-4 flex flex-col items-center justify-center">
            <p className="tabular text-[28px] font-bold leading-none text-[#111817]">
              {phaseSecond}
            </p>

            <div
              className={`mt-4 flex h-[238px] w-[238px] items-center justify-center rounded-full border-[18px] border-[#C6DFD7] bg-white transition-transform sm:h-[260px] sm:w-[260px] ${
                running ? `duration-[4000ms] ease-in-out ${activePhase.scale}` : 'duration-200 ease-out scale-100'
              }`}
            >
              <div className="flex flex-col items-center justify-center">
                <div className="flex h-[112px] w-[112px] items-center justify-center rounded-full border border-[#D4E6DF] bg-[#F7FBF9]">
                  <img
                    src={pikoNapas}
                    alt="Piko berlatih napas"
                    width={90}
                    height={90}
                    className="h-[90px] w-[90px] object-contain"
                  />
                </div>

                <p className="mt-2.5 text-[18px] font-bold text-[#2F5952]">
                  {completed ? 'Napas Selesai' : activePhase.title}
                </p>

                {completed ? (
                  <button
                    type="button"
                    onClick={onComplete}
                    className="mt-2.5 inline-flex h-9 items-center justify-center rounded-full bg-[#2F5952] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#244741]"
                  >
                    Selesai &amp; Kembali
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label={running ? 'Jeda latihan napas' : 'Mulai latihan napas'}
                    onClick={() => setRunning((prev) => !prev)}
                    className="mt-2.5 inline-flex h-9 items-center justify-center gap-1.5 rounded-full border-2 border-[#2F5952] bg-white px-4 text-[12px] font-semibold text-[#2F5952] transition-colors hover:bg-[#E5F2EC]"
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
                      <span>{elapsedSeconds === 0 ? 'Mulai' : 'Lanjut'}</span>
                    </>
                  )}
                </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 text-center">
            <p className="max-w-[520px] text-[13px] leading-[20px] text-[#4B5B58]">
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
            return (
              <div
                key={phase.id}
                className={`flex min-w-[150px] flex-1 flex-col justify-center rounded-[14px] px-4 py-3.5 transition-colors lg:min-w-0 ${
                  active
                    ? 'border-[1.6px] border-[#2F5952] bg-[#E5F2EC]'
                    : 'border border-[#E8EFED] bg-[#F5F8F7]'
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
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
