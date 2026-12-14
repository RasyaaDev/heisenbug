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
      if (!finishedRef.current) {
        finishedRef.current = true;
        const prefs = loadStudioAudioPrefs();
        void audioRef.current?.playChime(prefs.bellVolume, 'break_done');
      }
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  function handleReset() {
    finishedRef.current = false;
    setSecondsLeft(20);
  }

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
        <div className="my-auto flex w-full max-w-[456px] flex-col items-center rounded-[24px] bg-[#1F3733] px-6 py-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:px-8 sm:py-7">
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
            Alihkan pandangan ke titik sejauh 6 meter
          </h1>

          <p className="mt-1.5 text-[13px] text-[#A7C0B8]">
            Tiap 20 menit · Lihat 6 meter · Selama 20 detik
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-10 items-center gap-2 rounded-[11px] bg-white/10 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/15"
            >
              <span>↻</span>
              <span>Ulangi 20 Detik</span>
            </button>

            <button
              type="button"
              onClick={onComplete}
              className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#84B597] px-4 text-[13px] font-bold text-[#102420] transition-colors hover:bg-[#97C4A8]"
            >
              Sudah Selesai &amp; Terangin Layar
            </button>
          </div>

          <div className="mt-4 flex w-full items-center justify-between gap-3 rounded-[12px] bg-[#142522] px-4 py-3 text-[12.5px] font-medium text-[#E0ECE8]">
            <span>Layarmu</span>
            <div className="flex flex-1 items-center justify-center gap-2 font-uwind-mono text-[11px] text-[#7FB098]">
              <span className="h-px flex-1 bg-[#496F62]" />
              <span>6 meter</span>
              <span className="h-px flex-1 bg-[#496F62]" />
              <span>→</span>
            </div>
            <span>Titik jauh</span>
          </div>

          <p className="tabular mt-4 font-uwind-mono text-[36px] font-bold leading-none text-white">
            00 : {String(secondsLeft).padStart(2, '0')}
          </p>

          <p role="status" aria-live="polite" className="mt-2.5 text-[12px] leading-[18px] text-[#A7C0B8]">
            {secondsLeft === 0
              ? '20 detik selesai! Matamu sudah terasa lebih rileks.'
              : 'Piko bakal kasih bunyi lembut pas 20 detik selesai, jadi nggak perlu lihat layar terus.'}
          </p>
        </div>
      </div>
    </div>
  );
}
