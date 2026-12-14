import { useEffect, useRef, useState } from 'react';
import { BotanicalAmbientEngine } from '../../utils/ambientAudio';
import { loadStudioAudioPrefs } from '../../utils/timerStorage';

interface RehatEyeOverlayProps {
  onClose: () => void;
  onComplete: () => void;
}

const pikoMata = '/rehat/mascots/piko-mata.webp';

export function RehatEyeOverlay({ onClose, onComplete }: RehatEyeOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [running, setRunning] = useState(false);
  const audioRef = useRef<BotanicalAmbientEngine | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    audioRef.current = new BotanicalAmbientEngine();
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (secondsLeft <= 0) {
      setRunning(false);
      if (!finishedRef.current) {
        finishedRef.current = true;
        const prefs = loadStudioAudioPrefs();
        void audioRef.current?.playChime(prefs.bellVolume, 'break_done');
      }
      return;
    }
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, secondsLeft]);

  function handleTogglePlayPause() {
    if (secondsLeft <= 0) {
      finishedRef.current = false;
      setSecondsLeft(20);
      setRunning(true);
      return;
    }
    setRunning((prev) => !prev);
  }

  function handleReset() {
    finishedRef.current = false;
    setRunning(false);
    setSecondsLeft(20);
  }

  const playButtonLabel =
    secondsLeft === 0 ? 'Mulai Lagi' : running ? 'Jeda' : secondsLeft === 20 ? 'Mulai' : 'Lanjut';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rehat Mata 20-20-20"
      className="fixed inset-0 z-50 flex flex-col bg-[#152825] font-manrope text-[#EBF4F0]"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/5 px-5 sm:px-8">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-white/10 px-4 text-[13px] font-semibold text-[#E5F2EC] transition-colors hover:bg-white/15"
        >
          <span>←</span>
          <span>Kembali ke Rehat</span>
        </button>

        <p className="text-[14.5px] font-bold text-white">Rehat Mata 20-20-20</p>

        <span aria-hidden="true" className="hidden w-[140px] sm:inline-block" />
      </header>

      <div className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
        <div className="my-auto flex w-full max-w-[440px] flex-col items-center rounded-[24px] bg-[#1F3733] px-6 py-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:px-8 sm:py-8">
          <div className="flex h-[84px] w-[84px] items-center justify-center rounded-full border border-[#6EA98C]/50 bg-[#25413C]">
            <img
              src={pikoMata}
              alt="Piko menutup mata dengan tenang"
              width={66}
              height={66}
              className="h-[66px] w-[66px] object-contain"
            />
          </div>

          <h1 className="mt-4 text-[19px] font-bold leading-[26px] text-white sm:text-[21px]">
            Alihkan pandangan dari layar sejenak
          </h1>

          <p className="mt-1.5 text-[13px] text-[#A7C0B8]">
            Lihat titik jauh di luar ruangan selama 20 detik
          </p>

          <p className="tabular mt-6 font-uwind-mono text-[44px] font-bold leading-none text-white">
            00 : {String(secondsLeft).padStart(2, '0')}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              aria-label={running ? 'Jeda timer rehat mata' : 'Mulai timer rehat mata'}
              onClick={handleTogglePlayPause}
              className="inline-flex h-11 min-w-[128px] items-center justify-center gap-2 rounded-[11px] border border-[#84B597]/60 bg-[#274640] px-5 text-[13px] font-bold text-white transition-colors hover:bg-[#31564F]"
            >
              {running ? (
                <>
                  <svg width="12" height="14" viewBox="0 0 14 16" fill="none" aria-hidden="true">
                    <rect x="2" y="2" width="3.2" height="12" rx="1.2" fill="currentColor" />
                    <rect x="8.8" y="2" width="3.2" height="12" rx="1.2" fill="currentColor" />
                  </svg>
                  <span>{playButtonLabel}</span>
                </>
              ) : (
                <>
                  <svg width="11" height="13" viewBox="0 0 13 15" fill="none" aria-hidden="true">
                    <path d="M2 1.8L11.5 7.5L2 13.2V1.8Z" fill="currentColor" />
                  </svg>
                  <span>{playButtonLabel}</span>
                </>
              )}
            </button>

            <button
              type="button"
              aria-label="Reset timer ke 20 detik"
              onClick={handleReset}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[11px] bg-white/10 px-4 text-[13px] font-semibold text-[#E5F2EC] transition-colors hover:bg-white/15"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 12a9 9 0 1 0 3-6.7L3 8"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M3 3v5h5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Reset</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#84B597] px-5 text-[13.5px] font-bold text-[#102420] transition-colors hover:bg-[#97C4A8]"
          >
            Sudah Selesai &amp; Terangin Layar
          </button>

          <p role="status" aria-live="polite" className="mt-3 text-[12px] leading-[18px] text-[#A7C0B8]">
            {secondsLeft === 0
              ? '20 detik selesai! Matamu sudah terasa lebih rileks.'
              : running
                ? 'Piko bakal kasih bunyi lembut pas 20 detik selesai, jadi nggak perlu lihat layar terus.'
                : 'Tekan Mulai saat kamu sudah siap mengalihkan pandangan dari layar.'}
          </p>
        </div>
      </div>
    </div>
  );
}
