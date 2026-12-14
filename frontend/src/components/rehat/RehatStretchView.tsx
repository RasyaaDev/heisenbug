import { useEffect, useRef, useState } from 'react';
import { BotanicalAmbientEngine } from '../../utils/ambientAudio';
import { loadStudioAudioPrefs } from '../../utils/timerStorage';

interface RehatStretchViewProps {
  onBack: () => void;
  onComplete: () => void;
}

interface StretchStep {
  id: number;
  chipLabel: string;
  eyebrow: string;
  title: string;
  directionBadge: string;
  sideLabel: string;
  cue: string;
  durationSec: number;
  instructions: [string, string, string];
}

const pikoStretch = '/rehat/mascots/piko-stretch.webp';

const STRETCH_STEPS: readonly StretchStep[] = [
  {
    id: 1,
    chipLabel: '1. Leher',
    eyebrow: 'GERAKAN 1 · LEHER',
    title: 'Miringkan kepala pelan ke kanan',
    directionBadge: 'Arah kanan',
    sideLabel: 'SISI KANAN · 45 DTK',
    cue: 'Tahan pelan di sisi kanan, lalu pindah kiri',
    durationSec: 45,
    instructions: [
      '1. Duduk tegak dengan bahu rileks menjauh dari telinga.',
      '2. Miringkan telinga kanan mendekati bahu kanan perlahan hingga terasa tarikan lembut.',
      '3. Tahan 20 detik sambil bernapas normal, lalu ganti sisi kiri dengan durasi sama.',
    ],
  },
  {
    id: 2,
    chipLabel: '2. Bahu',
    eyebrow: 'GERAKAN 2 · BAHU',
    title: 'Putar kedua bahu pelan ke belakang',
    directionBadge: 'Putar belakang',
    sideLabel: 'BAHU · 45 DTK',
    cue: 'Lepas ketegangan di pundak dengan gerakan membulat',
    durationSec: 45,
    instructions: [
      '1. Angkat kedua bahu perlahan ke arah telinga sambil menarik napas.',
      '2. Putar kedua bahu ke belakang dan turunkan pelan sambil mengembuskan napas.',
      '3. Ulangi 6 sampai 8 putaran perlahan tanpa terburu-buru.',
    ],
  },
  {
    id: 3,
    chipLabel: '3. Punggung',
    eyebrow: 'GERAKAN 3 · PUNGGUNG ATAS',
    title: 'Buka dada dan satukan tangan ke atas',
    directionBadge: 'Buka dada',
    sideLabel: 'PUNGGUNG · 45 DTK',
    cue: 'Panjangkan tulang belakang dari kursi kerjamu',
    durationSec: 45,
    instructions: [
      '1. Kaitkan jari kedua tangan lalu dorong telapak tangan menghadap ke atas kepala.',
      '2. Tarik napas dalam sambil merasakan punggung atas dan rusuk ikut meregang.',
      '3. Tahan 15 detik, turunkan tangan pelan, lalu ulangi sekali lagi.',
    ],
  },
  {
    id: 4,
    chipLabel: '4. Pergelangan',
    eyebrow: 'GERAKAN 4 · PERGELANGAN TANGAN',
    title: 'Regangkan pergelangan dan jari tangan',
    directionBadge: 'Kanan & kiri',
    sideLabel: 'PERGELANGAN · 45 DTK',
    cue: 'Bantu pergelangan tangan rileks setelah mengetik lama',
    durationSec: 45,
    instructions: [
      '1. Luruskan tangan kanan ke depan dengan telapak menghadap keluar.',
      '2. Gunakan tangan kiri untuk menarik jari-jari ke arah tubuh secara lembut selama 20 detik.',
      '3. Ganti ke tangan kiri lalu goyangkan kedua tangan dengan santai.',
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

export function RehatStretchView({ onBack, onComplete }: RehatStretchViewProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [stepRemaining, setStepRemaining] = useState<number>(STRETCH_STEPS[0]!.durationSec);
  const [running, setRunning] = useState(false);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);

  const currentStep = STRETCH_STEPS[stepIndex] ?? STRETCH_STEPS[0]!;
  const remainingTotal =
    stepRemaining +
    STRETCH_STEPS.slice(stepIndex + 1).reduce((sum, item) => sum + item.durationSec, 0);

  useEffect(() => {
    audioRef.current = new BotanicalAmbientEngine();
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setStepRemaining((prev) => {
        if (prev > 1) return prev - 1;
        const prefs = loadStudioAudioPrefs();
        void audioRef.current?.playChime(prefs.bellVolume, 'gentle');
        if (stepIndex < STRETCH_STEPS.length - 1) {
          const nextIdx = stepIndex + 1;
          setStepIndex(nextIdx);
          return STRETCH_STEPS[nextIdx]!.durationSec;
        }
        setRunning(false);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, stepIndex]);

  function handleSelectStep(idx: number) {
    setStepIndex(idx);
    setStepRemaining(STRETCH_STEPS[idx]!.durationSec);
    setRunning(false);
  }

  function handleNextOrFinish() {
    if (stepIndex < STRETCH_STEPS.length - 1) {
      handleSelectStep(stepIndex + 1);
      return;
    }
    const prefs = loadStudioAudioPrefs();
    void audioRef.current?.playChime(prefs.bellVolume, 'break_done');
    onComplete();
  }

  const allStretchDone = stepIndex === STRETCH_STEPS.length - 1 && stepRemaining === 0 && !running;

  return (
    <div className="flex w-full flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817] sm:text-[26px]">
            Yuk mulai Stretch bareng Piko
          </h1>
          <p className="mt-1 text-[14px] text-[#566562]">
            Ikuti 4 gerakan peregangan ringan di meja kerja bersama Piko.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#566562]">
          <button type="button" onClick={onBack} className="hover:text-[#2F5952] hover:underline">
            Ruang Rehat / Beranda
          </button>
          <span>/</span>
          <span className="text-[#111817]">Stretch</span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="flex min-h-[470px] flex-col items-center justify-between rounded-[24px] bg-[#EEF5F2] px-6 py-7">
          <span className="inline-flex h-8 items-center rounded-full border border-[#DDE7E4] bg-white px-4 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#2F5952]">
            {currentStep.sideLabel}
          </span>

          <div className="relative my-4 flex h-[244px] w-[244px] items-center justify-center rounded-full border border-dashed border-[#BFD4CC]">
            <span className="absolute right-1 top-4 z-20 inline-flex h-7 items-center rounded-full bg-[#DCEFF6] px-3 text-[11px] font-semibold text-[#1B4F61]">
              {currentStep.directionBadge}
            </span>

            <div className="flex h-[210px] w-[210px] items-center justify-center rounded-full bg-white">
              <img
                src={pikoStretch}
                alt={currentStep.title}
                width={172}
                height={172}
                className="h-[172px] w-[172px] object-contain"
              />
            </div>
          </div>

          <div className="flex flex-col items-center text-center">
            <p className="tabular font-uwind-mono text-[42px] font-bold leading-none tracking-[-0.02em] text-[#2F5952]">
              {formatMmSs(stepRemaining)}
            </p>
            <p className="mt-2 text-[13px] text-[#4B5B58]">
              {allStretchDone
                ? 'Semua gerakan peregangan selesai! Tubuhmu terasa lebih segar.'
                : currentStep.cue}
            </p>

            {allStretchDone ? (
              <button
                type="button"
                onClick={onComplete}
                className="mt-4 inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#244741]"
              >
                Selesai &amp; Kembali ke Rehat
              </button>
            ) : (
              <button
                type="button"
                aria-label={running ? 'Jeda timer stretch' : 'Mulai timer stretch'}
                onClick={() => setRunning((prev) => !prev)}
                className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border-2 border-[#2F5952] bg-white px-5 text-[13px] font-semibold text-[#2F5952] transition-colors hover:bg-[#E5F2EC]"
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
                    {stepRemaining === currentStep.durationSec ? 'Mulai Timer' : 'Lanjut Timer'}
                  </span>
                </>
              )}
            </button>
            )}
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
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleSelectStep(idx)}
                  className={`inline-flex h-9 items-center rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#DCEFF6] text-[#1B4F61]'
                      : 'bg-[#F5F8F7] text-[#566562] hover:bg-[#E8F0EE] hover:text-[#111817]'
                  }`}
                >
                  {step.chipLabel}
                </button>
              );
            })}
          </div>

          <p className="mt-6 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
            {currentStep.eyebrow}
          </p>
          <h2 className="mt-1.5 text-[24px] font-bold leading-[32px] text-[#111817]">
            {currentStep.title}
          </h2>

          <div className="mt-5 flex flex-col gap-3">
            {currentStep.instructions.map((line) => (
              <div
                key={line}
                className="rounded-[14px] bg-[#F5F8F7] px-4 py-3.5 text-[14px] leading-[22px] text-[#223230]"
              >
                {line}
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="inline-flex h-12 min-w-[220px] items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              {stepIndex < STRETCH_STEPS.length - 1
                ? 'Gerakan Berikutnya'
                : 'Selesai & Kembali ke Rehat'}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-12 items-center justify-center rounded-[12px] px-4 text-[13.5px] font-semibold text-[#566562] hover:bg-[#F2F7F5] hover:text-[#111817]"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
