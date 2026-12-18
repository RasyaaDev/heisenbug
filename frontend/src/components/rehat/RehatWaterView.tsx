import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { WaterGlassLog } from '../../utils/rehatStorage';

interface RehatWaterViewProps {
  focusReturnControl?: ReactNode;
  logs: WaterGlassLog[];
  tzLabel: string;
  stretchIntervalMinutes: number;
  onAddGlass: () => void;
  onToggleGlass: (glassNumber: number) => void;
  onRemindLater: () => void;
  onBack: () => void;
}

interface WaterMoodState {
  id: 'empty' | 'sipping' | 'hydrated' | 'goal_done';
  imageSrc: string;
  alt: string;
  headline: string;
  description: string;
}

const SUGGESTED_TIMES = ['09:15', '11:30', '13:45', '14:45', '15:45', '16:45'];

function resolveWaterMood(filledCount: number, justSipped: boolean): WaterMoodState {
  if (filledCount >= 6) {
    return {
      id: 'goal_done',
      imageSrc: '/rehat/minum/goal-done.png',
      alt: 'Piko merayakan target 6 gelas air tercapai',
      headline: 'Target 6 gelas hari ini tercapai!',
      description:
        'Keren banget, asupan cairanmu hari ini sudah terjaga dengan baik. Tubuh dan fokus tetap segar.',
    };
  }
  if (justSipped) {
    return {
      id: 'sipping',
      imageSrc: '/rehat/minum/sipping.png',
      alt: 'Piko sedang minum segelas air putih dengan segar',
      headline: 'Segar! Satu tegukan sudah tercatat.',
      description:
        'Minum pelan-pelan di sela kerja bantu menjaga fokus tetap stabil tanpa terasa berat.',
    };
  }
  if (filledCount === 0) {
    return {
      id: 'empty',
      imageSrc: '/rehat/minum/empty.png',
      alt: 'Piko memegang gelas kosong mengajak mulai minum air',
      headline: 'Ambil segelas air putih dulu, yuk.',
      description:
        'Seteguk air membantu menyegarkan fokus di sela sesi kerja panjang tanpa harus meninggalkan meja terlalu lama.',
    };
  }
  if (filledCount <= 2) {
    return {
      id: 'sipping',
      imageSrc: '/rehat/minum/sipping.png',
      alt: 'Piko menikmati tegukan air putih',
      headline: 'Awal yang bagus, jaga ritme minummu.',
      description:
        'Seteguk demi seteguk di sela pekerjaan bantu jaga energi dan konsentrasi sampai sore.',
    };
  }
  return {
    id: 'hydrated',
    imageSrc: '/rehat/minum/hydrated.png',
    alt: 'Piko bersemangat dengan segelas air putih',
    headline: 'Mantap! Sedikit lagi capai 6 gelas.',
    description:
      'Hidrasi hari ini sudah berjalan sangat baik. Tetap sisipkan jeda minum ringan tiap jam kerja.',
  };
}

export function RehatWaterView({
  focusReturnControl,
  logs,
  tzLabel,
  stretchIntervalMinutes,
  onAddGlass,
  onToggleGlass,
  onRemindLater,
  onBack,
}: RehatWaterViewProps) {
  const filledCount = logs.length;
  const [justSipped, setJustSipped] = useState(false);
  const prevCountRef = useRef(filledCount);
  const sipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (filledCount > prevCountRef.current && filledCount < 6) {
      setJustSipped(true);
      if (sipTimerRef.current !== null) {
        window.clearTimeout(sipTimerRef.current);
      }
      sipTimerRef.current = window.setTimeout(() => {
        sipTimerRef.current = null;
        setJustSipped(false);
      }, 1800);
    }
    prevCountRef.current = filledCount;
  }, [filledCount]);

  useEffect(() => {
    return () => {
      if (sipTimerRef.current !== null) {
        window.clearTimeout(sipTimerRef.current);
      }
    };
  }, []);

  const waterMood = resolveWaterMood(filledCount, justSipped);

  return (
    <div className="flex w-full flex-col">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>{focusReturnControl}</div>
        <div className="flex items-center justify-end gap-1.5 text-[11.5px] font-medium text-[#566562]">
          <button type="button" onClick={onBack} className="hover:text-[#2F5952] hover:underline">
            Ruang Rehat / Beranda
          </button>
          <span>/</span>
          <span className="text-[#111817]">Minum Air</span>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="flex h-[142px] w-[142px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F3F8F6]">
            <div
              key={waterMood.id}
              data-water-mood={waterMood.id}
              className="uwind-timer-swap flex h-full w-full items-center justify-center"
            >
              <img
                src={waterMood.imageSrc}
                alt={waterMood.alt}
                className="h-[124px] w-[124px] object-contain"
              />
            </div>
          </div>

          <div className="max-w-[520px]">
            <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
              HIDRASI RINGAN · TANPA TARGET BERAT
            </p>
            <h1 className="mt-2 text-[26px] font-bold leading-[34px] tracking-[-0.02em] text-[#111817]">
              {waterMood.headline}
            </h1>
            <p className="mt-2 text-[14px] leading-[22px] text-[#4B5B58]">
              {waterMood.description}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={filledCount >= 6}
                onClick={onAddGlass}
                className="inline-flex h-11 items-center gap-2 rounded-[12px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-all hover:bg-[#244741] active:scale-[0.98] disabled:opacity-55"
              >
                <svg width="14" height="16" viewBox="0 0 16 18" fill="none" aria-hidden="true">
                  <path
                    d="M3 2H13L11.8 15.5C11.7 16.3 11 17 10.2 17H5.8C5 17 4.3 16.3 4.2 15.5L3 2Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{filledCount >= 6 ? 'Target 6 Gelas Tercapai' : 'Sudah Minum'}</span>
              </button>

              <button
                type="button"
                onClick={onRemindLater}
                className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#DDE7E4] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
              >
                Ingatkan lagi {stretchIntervalMinutes} menit
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((glassNum) => {
          const log = logs[glassNum - 1] ?? null;
          const isFilled = log !== null;
          const isNext = !isFilled && glassNum === filledCount + 1;
          const timeText = `${log?.timeLabel ?? SUGGESTED_TIMES[glassNum - 1] ?? '16:00'} ${tzLabel}`;

          return (
            <button
              key={glassNum}
              type="button"
              onClick={() => onToggleGlass(glassNum)}
              className={`relative flex h-[300px] flex-col items-center justify-between overflow-hidden rounded-[20px] px-3 py-7 text-center transition-all sm:h-[340px] ${
                isFilled
                  ? 'bg-[#E3F2F8] hover:bg-[#D9EDF5]'
                  : isNext
                    ? 'border-[1.5px] border-[#7DB2C7] bg-[#F4F9FB] hover:bg-[#EAF5F9]'
                    : 'bg-[#F5F8F7] hover:bg-[#EDF3F1]'
              }`}
            >
              <div className="mt-10 flex flex-col items-center">
                {isFilled ? (
                  <svg width="20" height="26" viewBox="0 0 20 26" fill="none" aria-hidden="true">
                    <path
                      d="M10 1.5C10 1.5 2 10.6 2 16.5C2 20.9 5.6 24.5 10 24.5C14.4 24.5 18 20.9 18 16.5C18 10.6 10 1.5 10 1.5Z"
                      fill="#427B8F"
                    />
                  </svg>
                ) : isNext ? (
                  <svg width="20" height="26" viewBox="0 0 20 26" fill="none" aria-hidden="true">
                    <path
                      d="M10 2C10 2 2.5 10.8 2.5 16.5C2.5 20.6 5.9 24 10 24C14.1 24 17.5 20.6 17.5 16.5C17.5 10.8 10 2 10 2Z"
                      stroke="#5D7D87"
                      strokeWidth="1.6"
                    />
                  </svg>
                ) : (
                  <div className="h-[26px]" />
                )}

                <p className="mt-4 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#4B5B58]">
                  GELAS {glassNum}
                </p>
                <p
                  className={`mt-1.5 text-[14.5px] font-bold ${
                    isFilled ? 'text-[#111817]' : 'text-[#4B5B58]'
                  }`}
                >
                  {timeText}
                </p>
                <p
                  className={`mt-1 text-[12px] font-medium ${
                    isFilled ? 'text-[#1B5C73]' : 'text-[#6A7B77]'
                  }`}
                >
                  {isFilled ? 'Terisi · 250 ml' : isNext ? 'Berikutnya' : 'Belum diisi'}
                </p>
              </div>

              {isFilled && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[155px]">
                  <svg
                    viewBox="0 0 200 160"
                    preserveAspectRatio="none"
                    className="h-full w-full"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 24 Q 50 4, 100 22 T 200 20 L 200 160 L 0 160 Z"
                      fill="#CDE7F2"
                      fillOpacity="0.65"
                    />
                    <path
                      d="M0 24 Q 50 4, 100 22 T 200 20"
                      fill="none"
                      stroke="#88C2D8"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
              )}

              {isNext && (
                <div className="mb-20 w-24 border-t-[1.5px] border-dashed border-[#84B597]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
