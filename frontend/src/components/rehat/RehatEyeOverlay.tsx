import { useEffect, useRef, useState } from 'react';
import { BotanicalAmbientEngine } from '../../utils/ambientAudio';

interface RehatEyeOverlayProps {
  onClose: () => void;
  onComplete: () => void;
}

const pikoMata = '/rehat/mascots/piko-mata.png';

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
        audioRef.current?.playChime(75);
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
    <div className="fixed inset-0 z-50 flex flex-col bg-[#152825] font-manrope text-[#EBF4F0]">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/5 px-5 sm:px-8">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-white/10 px-4 text-[13px] font-semibold text-[#E5F2EC] transition-colors hover:bg-white/15"
        >
          <span>←</span>
          <span>Kembali ke Rehat</span>
        </button>

        <p className="text-[14.5px] font-bold text-white">Rehat Mata 20-20-20</p>

        <span className="inline-flex h-8 items-center rounded-full bg-white/10 px-3.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#A8C4BA]">
          LAYAR DIREDUPIKAN
        </span>
      </header>

      <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="flex w-full max-w-[540px] flex-col items-center rounded-[26px] bg-[#1F3733] px-6 py-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:px-10 sm:py-10">
          <div className="flex h-[112px] w-[112px] items-center justify-center rounded-full border border-[#6EA98C]/50 bg-[#25413C]">
            <img
              src={pikoMata}
              alt="Piko menutup mata dengan tenang"
              className="h-[86px] w-[86px] object-contain"
            />
          </div>

          <span className="mt-5 inline-flex h-7 items-center rounded-full bg-[#132930] px-3.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#7EC3D6]">
            ATURAN 20 · 20 · 20
          </span>

          <h1 className="mt-3 text-[22px] font-bold leading-[30px] text-white sm:text-[24px]">
            Alihkan pandangan ke titik sejauh 6 meter
          </h1>

          <p className="mt-2 text-[13.5px] text-[#A7C0B8]">
            Tiap 20 menit · Lihat 6 meter · Selama 20 detik
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-11 items-center gap-2 rounded-[11px] bg-white/10 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/15"
            >
              <span>↻</span>
              <span>Ulangi 20 Detik</span>
            </button>

            <button
              type="button"
              onClick={onComplete}
              className="inline-flex h-11 items-center justify-center rounded-[11px] bg-[#84B597] px-5 text-[13.5px] font-bold text-[#102420] transition-colors hover:bg-[#97C4A8]"
            >
              Sudah Selesai &amp; Terangin Layar
            </button>
          </div>

          <div className="mt-6 flex w-full items-center justify-between gap-4 rounded-[12px] bg-[#142522] px-5 py-3.5 text-[13px] font-medium text-[#E0ECE8]">
            <span>Layarmu</span>
            <div className="flex flex-1 items-center justify-center gap-2 font-uwind-mono text-[11.5px] text-[#7FB098]">
              <span className="h-px flex-1 bg-[#496F62]" />
              <span>6 meter</span>
              <span className="h-px flex-1 bg-[#496F62]" />
              <span>→</span>
            </div>
            <span>Titik jauh</span>
          </div>

          <p className="tabular mt-6 font-uwind-mono text-[42px] font-bold leading-none text-white">
            00 : {String(secondsLeft).padStart(2, '0')}
          </p>

          <p className="mt-3 text-[12px] text-[#8DA9A1]">
            {secondsLeft === 0
              ? '20 detik selesai! Matamu sudah terasa lebih rileks.'
              : 'Piko bakal kasih bunyi lembut pas 20 detik selesai, jadi nggak perlu lihat layar terus.'}
          </p>
        </div>
      </div>
    </div>
  );
}
