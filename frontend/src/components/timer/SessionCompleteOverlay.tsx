import { useEffect } from 'react';

interface SessionCompleteOverlayProps {
  dark: boolean;
  completedCount: number;
  totalCount: number;
  lastCompletedTitle: string | null;
  totalFocusMinutesToday: number;
  onFinishToPlan: () => void;
  onGoTutupHari: () => void;
  onStayFreeMode: () => void;
}

const pikoCelebrate = '/landing/mascots/piko-cta-celebrate.webp';

export function SessionCompleteOverlay({
  dark,
  completedCount,
  totalCount,
  lastCompletedTitle,
  totalFocusMinutesToday,
  onFinishToPlan,
  onGoTutupHari,
  onStayFreeMode,
}: SessionCompleteOverlayProps) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onStayFreeMode();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStayFreeMode]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Semua tugas fokus selesai"
      className={`uwind-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 font-manrope backdrop-blur-sm ${
        dark ? 'bg-[#12201D]/92' : 'bg-[#EFF5F2]/88'
      }`}
    >
      <div
        aria-hidden="true"
        className={`uwind-timer-halo-breathe pointer-events-none fixed left-1/2 top-1/2 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] ${
          dark ? 'bg-[#2C5249] opacity-45' : 'bg-[#A6D3C1] opacity-40'
        }`}
      />

      <div
        className={`uwind-modal-pop relative z-10 my-auto flex w-full max-w-[540px] flex-col items-center rounded-[24px] border px-6 py-8 text-center sm:px-9 sm:py-9 ${
          dark
            ? 'border-[#2B4741] bg-[#1C302C] text-[#EDF4F2] shadow-[0_24px_60px_rgba(0,0,0,0.45)]'
            : 'border-[#D4E4DE] bg-white text-[#111817] shadow-[0_24px_56px_rgba(17,24,23,0.14)]'
        }`}
      >
        <img
          src={pikoCelebrate}
          alt="Piko merayakan tugas selesai"
          width={96}
          height={96}
          className="uwind-piko-bob-calm h-[88px] w-[88px] object-contain sm:h-[96px] sm:w-[96px]"
        />

        <span
          className={`mt-4 inline-flex h-[26px] items-center rounded-full px-3.5 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
            dark ? 'bg-[#23433B] text-[#95D0B6]' : 'bg-[#E4F2EC] text-[#234A42]'
          }`}
        >
          {totalCount > 0
            ? `SEMUA TUGAS SELESAI · ${completedCount}/${totalCount}`
            : 'SESI FOKUS SELESAI'}
        </span>

        <h2 className="mt-3.5 text-[23px] font-bold leading-[31px] tracking-[-0.02em] sm:text-[26px] sm:leading-[34px]">
          Target fokus hari ini sudah beres.
        </h2>

        <p
          className={`mt-2 max-w-[440px] text-[13.5px] leading-[21px] ${
            dark ? 'text-[#A8C4BC]' : 'text-[#4B5B58]'
          }`}
        >
          {lastCompletedTitle
            ? `"${lastCompletedTitle}" sudah ditandai selesai. `
            : ''}
          {totalFocusMinutesToday > 0
            ? `Total fokus tercatat hari ini ${totalFocusMinutesToday} menit.`
            : 'Semua tugas di rencanamu sudah selesai.'}
        </p>

        <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onFinishToPlan}
            className={`inline-flex h-11 items-center justify-center rounded-[12px] px-6 text-[13.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
              dark
                ? 'bg-[#84B597] text-[#142622] hover:bg-[#95C5A7] focus-visible:ring-white/60'
                : 'bg-[#356059] text-white hover:bg-[#294E48] focus-visible:ring-[#356059]/40'
            }`}
          >
            Akhiri Sesi Fokus
          </button>

          <button
            type="button"
            onClick={onGoTutupHari}
            className={`inline-flex h-11 items-center justify-center rounded-[12px] border px-5 text-[13.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 ${
              dark
                ? 'border-[#33544D] bg-[#223934] text-[#EDF4F2] hover:bg-[#29443E] focus-visible:ring-white/60'
                : 'border-[#D4E4DE] bg-[#F5FAF7] text-[#234A42] hover:bg-[#E8F3EE] focus-visible:ring-[#356059]/40'
            }`}
          >
            Lanjut Tutup Hari
          </button>
        </div>

        <button
          type="button"
          onClick={onStayFreeMode}
          className={`mt-4 inline-flex h-9 items-center justify-center rounded-full px-4 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
            dark
              ? 'text-[#9BB9B0] hover:text-white focus-visible:ring-white/50'
              : 'text-[#566562] hover:text-[#111817] focus-visible:ring-[#356059]/40'
          }`}
        >
          Tetap di Mode Fokus Bebas
        </button>
      </div>
    </div>
  );
}
