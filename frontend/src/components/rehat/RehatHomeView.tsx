import type { ReactNode } from 'react';

export type RehatScreenMode = 'home' | 'stretch' | 'breath' | 'eye' | 'water';

interface RehatHomeViewProps {
  hydrationCount: number;
  stretchIntervalMinutes: number;
  focusReturnControl?: ReactNode;
  onSelectMode: (mode: Exclude<RehatScreenMode, 'home'>) => void;
  onQuickAddWater: () => void;
}

const pikoStretch = '/rehat/mascots/piko-stretch.webp';
const pikoNapas = '/rehat/mascots/piko-napas.webp';
const pikoMata = '/rehat/mascots/piko-mata.webp';
const pikoMinum = '/rehat/mascots/piko-minum.webp';

export function RehatHomeView({
  hydrationCount,
  stretchIntervalMinutes,
  focusReturnControl,
  onSelectMode,
  onQuickAddWater,
}: RehatHomeViewProps) {
  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold leading-[1.3] tracking-[-0.02em] text-[#111817] sm:text-[length:var(--uwind-page-h1-size)]">
            Butuh jeda yang mana sekarang?
          </h1>
          <p className="mt-0.5 text-[13.5px] text-[#566562]">
            Pilih jeda singkat 20 detik sampai 5 menit langsung di meja kerjamu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {focusReturnControl}
          <p className="text-[11.5px] font-medium text-[#566562]">Ruang Rehat / Beranda</p>
        </div>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-2 lg:grid-rows-2">
        <article className="relative flex min-h-[var(--uwind-rehat-card-min-h)] flex-col justify-between overflow-hidden rounded-[22px] bg-[#E5F2F7] p-5 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
          <div className="flex max-w-[320px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
                03:00 · 4 GERAKAN MEJA
              </p>
              <h2 className="mt-2.5 text-[19px] font-bold leading-[25px] text-[#111817]">
                Stretch Terpandu 3 Menit
              </h2>
              <p className="mt-2 text-[13px] leading-[20px] text-[#355A66]">
                Lemasin leher, bahu, punggung atas, dan pergelangan tangan tanpa berdiri jauh dari
                meja. Cocok setelah 1 sesi fokus.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onSelectMode('stretch')}
                className="inline-flex h-10 items-center justify-center rounded-[11px] bg-white px-4.5 text-[13px] font-semibold text-[#1B4F61] shadow-[0_2px_8px_rgba(27,79,97,0.06)] transition-transform hover:-translate-y-0.5"
              >
                Mulai Stretch 3 Menit
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[156px] w-[156px] shrink-0 items-center justify-center rounded-full bg-white/75 sm:mx-0 sm:h-[var(--uwind-rehat-ring-size)] sm:w-[var(--uwind-rehat-ring-size)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 220 220"
              className="pointer-events-none absolute inset-0 h-full w-full text-[#7EB1C4]"
            >
              <path
                d="M168 38 A92 92 0 0 1 200 130"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
            </svg>
            <img
              src={pikoStretch}
              alt="Piko melakukan peregangan meja"
              className="relative z-10 h-[134px] w-[134px] object-contain sm:h-[var(--uwind-rehat-mascot-size)] sm:w-[var(--uwind-rehat-mascot-size)]"
            />
          </div>
        </article>

        <article className="relative flex min-h-[var(--uwind-rehat-card-min-h)] flex-col justify-between overflow-hidden rounded-[22px] bg-[#E5F2EC] p-5 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
          <div className="flex max-w-[320px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#234A42]">
                BOX BREATHING · 4-4-4-4
              </p>
              <h2 className="mt-2.5 text-[19px] font-bold leading-[25px] text-[#111817]">
                Latihan Napas Tenang
              </h2>
              <p className="mt-2 text-[13px] leading-[20px] text-[#33574F]">
                Turunkan ketegangan di dada dan bahu dengan pola napas ritmis 1, 3, atau 5 menit
                yang dipandu pelan.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onSelectMode('breath')}
                className="inline-flex h-10 items-center justify-center rounded-[11px] bg-white px-4.5 text-[13px] font-semibold text-[#111817] shadow-[0_2px_8px_rgba(35,74,66,0.06)] transition-transform hover:-translate-y-0.5"
              >
                Mulai Latihan Napas
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[156px] w-[156px] shrink-0 items-center justify-center rounded-full border border-[#C6DFD4] bg-white/55 sm:mx-0 sm:h-[var(--uwind-rehat-ring-size)] sm:w-[var(--uwind-rehat-ring-size)]">
            <div className="flex h-[82%] w-[82%] items-center justify-center rounded-full border border-[#BBD7CB] bg-[#EDF6F2]">
              <img
                src={pikoNapas}
                alt="Piko menarik napas tenang"
                className="h-[88%] w-[88%] object-contain"
              />
            </div>
          </div>
        </article>

        <article className="relative flex min-h-[var(--uwind-rehat-card-min-h)] flex-col justify-between overflow-hidden rounded-[22px] bg-[#FBF1DC] p-5 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
          <div className="flex max-w-[320px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B4812]">
                00:20 · REHAT MATA
              </p>
              <h2 className="mt-2.5 text-[19px] font-bold leading-[25px] text-[#111817]">
                Rehat Mata 20-20-20
              </h2>
              <p className="mt-2 text-[13px] leading-[20px] text-[#6E5123]">
                Istirahatkan otot mata 20 detik sambil memandang titik jauh 6 meter. Dilengkapi
                bunyi lembut saat selesai.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onSelectMode('eye')}
                className="inline-flex h-10 items-center justify-center rounded-[11px] bg-white px-4.5 text-[13px] font-semibold text-[#6B4812] shadow-[0_2px_8px_rgba(107,72,18,0.06)] transition-transform hover:-translate-y-0.5"
              >
                Mulai Rehat Mata 20 Detik
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[156px] w-[156px] shrink-0 items-center justify-center rounded-full bg-white/70 sm:mx-0 sm:h-[var(--uwind-rehat-ring-size)] sm:w-[var(--uwind-rehat-ring-size)]">
            <img
              src={pikoMata}
              alt="Piko mengistirahatkan mata"
              className="relative z-10 h-[132px] w-[132px] object-contain sm:h-[var(--uwind-rehat-mascot-size)] sm:w-[var(--uwind-rehat-mascot-size)]"
            />
          </div>
        </article>

        <article className="relative flex min-h-[var(--uwind-rehat-card-min-h)] flex-col justify-between overflow-hidden rounded-[22px] bg-[#F5F9F8] p-5 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
          <div className="flex max-w-[320px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#285E70]">
                {hydrationCount} / 6 GELAS HARI INI
              </p>
              <h2 className="mt-2.5 text-[19px] font-bold leading-[25px] text-[#111817]">
                Minum Air
              </h2>
              <p className="mt-2 text-[13px] leading-[20px] text-[#4B5B58]">
                Catat asupan air dengan satu klik. Pengingat lembut muncul otomatis setiap{' '}
                {stretchIntervalMinutes} menit jam kerja.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onQuickAddWater}
                className="inline-flex h-10 items-center justify-center rounded-[11px] border border-[#DDE7E4] bg-white px-4 text-[13px] font-semibold text-[#111817] transition-colors hover:border-[#2F5952] hover:bg-[#F7FAF9]"
              >
                Catat +1 Gelas Air
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[156px] w-[156px] shrink-0 items-center justify-center rounded-full bg-[#EAF4F8] sm:mx-0 sm:h-[var(--uwind-rehat-ring-size)] sm:w-[var(--uwind-rehat-ring-size)]">
            <img
              src={pikoMinum}
              alt="Piko memegang segelas air putih"
              className="relative z-10 h-[132px] w-[132px] object-contain sm:h-[var(--uwind-rehat-mascot-size)] sm:w-[var(--uwind-rehat-mascot-size)]"
            />
          </div>
        </article>
      </div>
    </div>
  );
}
