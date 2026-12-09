import { DuotoneArrowRightIcon } from './LandingIcons';

const pikoCurhat = '/landing/mascots/piko-curhat.png';
const pikoSmile = '/landing/mascots/piko-smile.png';

const OUTPUT_TASKS = [
  {
    desktopTitle: '1. Rapikan 3 slide inti presentasi',
    mobileTitle: '1. Rapikan 3 slide inti',
    desktopBadge: 'Sedang 3/5 · 25m',
    mobileMeta: '3/5 · 25m',
    badgeBg: '#FBF2E0',
    badgeInk: '#6B4812',
  },
  {
    desktopTitle: '2. Catat poin penting buat rapat sore',
    mobileTitle: '2. Catat poin rapat sore',
    desktopBadge: 'Ringan 2/5 · 15m',
    mobileMeta: '2/5 · 15m',
    badgeBg: '#E5F2EC',
    badgeInk: '#234A42',
  },
  {
    desktopTitle: '3. Cicil revisi bagian pembuka saja',
    mobileTitle: '3. Cicil revisi pembuka',
    desktopBadge: 'Ringan 1/5 · 20m',
    mobileMeta: '1/5 · 20m',
    badgeBg: '#E5F2EC',
    badgeInk: '#234A42',
  },
];

export function HowItWorksSection() {
  return (
    <section id="cara-kerja" className="bg-[#F7FAF9] py-8 lg:py-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 lg:px-[120px]">
        <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059] lg:text-[12px]">
          CARA KERJA CURHAT-TO-PLAN
        </p>
        <h2 className="mt-2 max-w-[820px] text-[24px] font-bold leading-[31px] tracking-[-0.015em] text-[#111817] lg:mt-2.5 lg:text-[36px] lg:leading-[44px] lg:tracking-[-0.018em]">
          <span className="lg:hidden">Dari kepala penuh jadi tiga langkah tenang.</span>
          <span className="hidden lg:inline">
            Dari isi kepala yang penuh, jadi tiga langkah yang masuk akal.
          </span>
        </h2>

        <div className="mt-5 grid grid-cols-1 items-center gap-5 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_64px_minmax(0,1fr)] lg:gap-7">
          <article className="rounded-[18px] border border-[#DCE8E4] bg-white p-4 lg:h-[356px] lg:rounded-[24px] lg:p-6">
            <div className="lg:hidden">
              <p className="text-[13px] font-bold leading-[18px] text-[#356059]">
                1. Curhat Bebas (Suara / Teks)
              </p>
              <p className="mt-2.5 text-[14px] leading-[22px] text-[#253835]">
                &ldquo;Revisi tugas numpuk banget, belum rapat sore sama bahan presentasi. Pengin
                kabur sebentar...&rdquo;
              </p>
            </div>

            <div className="hidden h-full flex-col justify-between lg:flex">
              <div>
                <div className="flex items-center gap-3">
                  <img src={pikoCurhat} alt="Piko curhat" className="h-[68px] w-[68px] object-contain" />
                  <div>
                    <h3 className="text-[19px] font-bold leading-[26px] text-[#111817]">
                      1. Curhat Apa Adanya
                    </h3>
                    <p className="text-[13px] leading-[20px] text-[#566562]">
                      Suara atau teks · Terkunci PIN lokal
                    </p>
                  </div>
                </div>

                <div className="mt-[18px] flex h-[168px] flex-col justify-between rounded-[16px] border border-[#E6EFEC] bg-[#F7FAF9] px-[22px] py-5">
                  <p className="text-[16px] leading-[26px] text-[#253835]">
                    &ldquo;Hari ini revisi tugas numpuk banget, belum lagi rapat sore sama kumpul
                    bahan presentasi. Rasanya pengin kabur dulu sebentar...&rdquo;
                  </p>
                  <p className="font-uwind-mono text-[12px] leading-[16px] text-[#566562]">
                    Direkam Rabu · 14:15 WIB
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex h-8 items-center rounded-full bg-[#E5F2EC] px-3.5 text-[12px] font-semibold text-[#234A42]">
                  Mode Suara
                </span>
                <span className="inline-flex h-8 items-center rounded-full bg-[#F2F7F5] px-3.5 text-[12px] font-semibold text-[#234A42]">
                  Mode Teks
                </span>
                <span className="inline-flex h-8 items-center rounded-full bg-[#FBF2E0] px-3.5 text-[12px] font-semibold text-[#6B4812]">
                  Piko bantu pilah
                </span>
              </div>
            </div>
          </article>

          <div className="hidden justify-center lg:flex">
            <DuotoneArrowRightIcon />
          </div>

          <article className="rounded-[18px] border border-[#BDDCD2] bg-[linear-gradient(135deg,#DCF0E7_0%,#E8F5EF_50%,#F4FAF8_100%)] p-4 lg:h-[356px] lg:rounded-[24px] lg:p-6">
            <div className="lg:hidden">
              <p className="text-[14px] font-bold leading-[20px] text-[#111817]">
                2. Rencana Tenang dari Piko
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {OUTPUT_TASKS.map((item) => (
                  <div
                    key={item.mobileTitle}
                    className="flex h-10 items-center justify-between rounded-[11px] bg-white px-3"
                  >
                    <span className="truncate text-[13px] font-semibold text-[#111817]">
                      {item.mobileTitle}
                    </span>
                    <span className="shrink-0 font-uwind-mono text-[11px] font-semibold text-[#356059]">
                      {item.mobileMeta}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden h-full flex-col justify-between lg:flex">
              <div>
                <div className="flex items-center gap-3">
                  <img src={pikoSmile} alt="Piko" className="h-[68px] w-[68px] object-contain" />
                  <div>
                    <h3 className="text-[19px] font-bold leading-[26px] text-[#111817]">
                      2. Rencana Harian Tenang
                    </h3>
                    <p className="text-[13px] leading-[20px] text-[#3E524E]">
                      Maksimal 3 tugas utama + takaran beban
                    </p>
                  </div>
                </div>

                <div className="mt-[18px] flex flex-col gap-2.5">
                  {OUTPUT_TASKS.map((item) => (
                    <div
                      key={item.desktopTitle}
                      className="flex h-[52px] items-center justify-between gap-3 rounded-[14px] border border-[#DCEAE4] bg-white px-4"
                    >
                      <span className="truncate text-[14px] font-semibold text-[#111817]">
                        {item.desktopTitle}
                      </span>
                      <span
                        className="inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[11px] font-semibold"
                        style={{ backgroundColor: item.badgeBg, color: item.badgeInk }}
                      >
                        {item.desktopBadge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex h-10 items-center rounded-[12px] border border-[#DCEAE4] bg-white px-4 text-[13px] text-[#566562]">
                <span className="truncate">
                  Tugas Sampingan: Balas chat kelompok setelah makan siang
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
