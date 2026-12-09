export type RehatScreenMode = 'home' | 'stretch' | 'breath' | 'eye' | 'water';

interface RehatHomeViewProps {
  hydrationCount: number;
  stretchIntervalMinutes: number;
  onSelectMode: (mode: Exclude<RehatScreenMode, 'home'>) => void;
  onQuickAddWater: () => void;
}

const pikoStretch = '/rehat/mascots/piko-stretch.png';
const pikoNapas = '/rehat/mascots/piko-napas.png';
const pikoMata = '/rehat/mascots/piko-mata.png';
const pikoMinum = '/rehat/mascots/piko-minum.png';

export function RehatHomeView({
  hydrationCount,
  stretchIntervalMinutes,
  onSelectMode,
  onQuickAddWater,
}: RehatHomeViewProps) {
  const hydrationPercent = Math.round((Math.min(6, Math.max(0, hydrationCount)) / 6) * 100);

  return (
    <div className="mx-auto flex w-full max-w-[1220px] flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#111817] sm:text-[26px]">
            Butuh jeda yang mana sekarang?
          </h1>
          <p className="mt-1 text-[14px] text-[#566562]">
            Pilih jeda singkat 20 detik sampai 5 menit langsung di meja kerjamu.
          </p>
        </div>

        <p className="text-[11.5px] font-medium text-[#566562]">Ruang Rehat / Beranda</p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <article className="relative flex min-h-[296px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#E5F2F7] p-6 sm:flex-row sm:items-center sm:gap-4 sm:p-7">
          <div className="flex max-w-[290px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#1B4F61]">
                03:00 · 4 GERAKAN MEJA
              </p>
              <h2 className="mt-3 text-[21px] font-bold leading-[28px] text-[#111817]">
                Stretch Terpandu 3 Menit
              </h2>
              <p className="mt-2.5 text-[13.5px] leading-[21px] text-[#355A66]">
                Lemasin leher, bahu, punggung atas, dan pergelangan tangan tanpa berdiri jauh dari
                meja. Cocok setelah 1 sesi fokus.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onSelectMode('stretch')}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-white px-5 text-[13.5px] font-semibold text-[#1B4F61] shadow-[0_2px_8px_rgba(27,79,97,0.06)] transition-transform hover:-translate-y-0.5"
              >
                Mulai Stretch 3 Menit
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[196px] w-[196px] shrink-0 items-center justify-center rounded-full bg-white/75 sm:mx-0 sm:h-[214px] sm:w-[214px]">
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
              className="relative z-10 h-[170px] w-[170px] object-contain sm:h-[186px] sm:w-[186px]"
            />
          </div>
        </article>

        <article className="relative flex min-h-[296px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#E5F2EC] p-6 sm:flex-row sm:items-center sm:gap-4 sm:p-7">
          <div className="flex max-w-[290px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#234A42]">
                BOX BREATHING · 4-4-4-4
              </p>
              <h2 className="mt-3 text-[21px] font-bold leading-[28px] text-[#111817]">
                Latihan Napas Tenang
              </h2>
              <p className="mt-2.5 text-[13.5px] leading-[21px] text-[#33574F]">
                Turunkan ketegangan di dada dan bahu dengan pola napas ritmis 1, 3, atau 5 menit
                yang dipandu pelan.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onSelectMode('breath')}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-white px-5 text-[13.5px] font-semibold text-[#111817] shadow-[0_2px_8px_rgba(35,74,66,0.06)] transition-transform hover:-translate-y-0.5"
              >
                Mulai Latihan Napas
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[196px] w-[196px] shrink-0 items-center justify-center rounded-full border border-[#C6DFD4] bg-white/55 sm:mx-0 sm:h-[214px] sm:w-[214px]">
            <div className="flex h-[172px] w-[172px] items-center justify-center rounded-full border border-[#BBD7CB] bg-[#EDF6F2]">
              <img
                src={pikoNapas}
                alt="Piko menarik napas tenang"
                className="h-[154px] w-[154px] object-contain"
              />
            </div>
          </div>
        </article>

        <article className="relative flex min-h-[296px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#FBF1DC] p-6 sm:flex-row sm:items-center sm:gap-4 sm:p-7">
          <div className="flex max-w-[290px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B4812]">
                00:20 · LAYAR DIREDUPIKAN
              </p>
              <h2 className="mt-3 text-[21px] font-bold leading-[28px] text-[#111817]">
                Rehat Mata 20-20-20
              </h2>
              <p className="mt-2.5 text-[13.5px] leading-[21px] text-[#6E5123]">
                Layar diredupkan 20 detik sambil kamu memandang titik jauh 6 meter. Dilengkapi bunyi
                lembut saat selesai.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onSelectMode('eye')}
                className="inline-flex h-11 items-center justify-center rounded-[12px] bg-white px-5 text-[13.5px] font-semibold text-[#6B4812] shadow-[0_2px_8px_rgba(107,72,18,0.06)] transition-transform hover:-translate-y-0.5"
              >
                Redupkan Layar 20 Detik
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[196px] w-[196px] shrink-0 items-center justify-center rounded-full bg-white/70 sm:mx-0 sm:h-[214px] sm:w-[214px]">
            <img
              src={pikoMata}
              alt="Piko mengistirahatkan mata"
              className="relative z-10 h-[168px] w-[168px] object-contain sm:h-[182px] sm:w-[182px]"
            />
          </div>
        </article>

        <article className="relative flex min-h-[296px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#F5F9F8] p-6 sm:flex-row sm:items-center sm:gap-4 sm:p-7">
          <div className="absolute right-6 top-6 h-2 w-24 overflow-hidden rounded-full bg-[#DCE6E4]">
            <div
              className="h-full rounded-full bg-[#3A7D96] transition-all"
              style={{ width: `${hydrationPercent}%` }}
            />
          </div>

          <div className="flex max-w-[290px] flex-col justify-between gap-4 sm:h-full">
            <div>
              <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#285E70]">
                {hydrationCount} / 6 GELAS HARI INI
              </p>
              <h2 className="mt-3 text-[21px] font-bold leading-[28px] text-[#111817]">
                Minum Air
              </h2>
              <p className="mt-2.5 text-[13.5px] leading-[21px] text-[#4B5B58]">
                Catat asupan air dengan satu klik. Pengingat lembut muncul otomatis setiap{' '}
                {stretchIntervalMinutes} menit jam kerja.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onQuickAddWater}
                className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#DDE7E4] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:border-[#2F5952] hover:bg-[#F7FAF9]"
              >
                Catat +1 Gelas Air
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('water')}
                className="inline-flex h-11 items-center justify-center rounded-[12px] px-3 text-[12.5px] font-semibold text-[#2F5952] hover:underline"
              >
                Buka Pelacak
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex h-[196px] w-[196px] shrink-0 items-center justify-center rounded-full bg-[#EAF4F8] sm:mx-0 sm:h-[214px] sm:w-[214px]">
            <img
              src={pikoMinum}
              alt="Piko memegang segelas air putih"
              className="relative z-10 h-[168px] w-[168px] object-contain sm:h-[184px] sm:w-[184px]"
            />
          </div>
        </article>
      </div>
    </div>
  );
}
