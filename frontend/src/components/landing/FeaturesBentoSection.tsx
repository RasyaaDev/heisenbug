import { DuotonePlayIcon, DuotoneWaveIcon, MentalLoadBar } from './LandingIcons';

const iconBreeze = '/landing/icons/icon-breeze.png';
const iconClipboard = '/landing/icons/icon-clipboard.png';
const iconCurhat = '/landing/icons/icon-curhat.png';
const iconFocus = '/landing/icons/icon-focus.png';
const iconShield = '/landing/icons/icon-shield.png';
const pikoCareHug = '/landing/mascots/piko-care-hug.png';
const pikoCurhat = '/landing/mascots/piko-curhat.png';
const pikoFocus = '/landing/mascots/piko-focus.png';
const pikoNapas = '/landing/mascots/piko-napas.png';
const pikoSmile = '/landing/mascots/piko-smile.png';
const stickerGauge = '/landing/stickers/sticker-gauge.png';

const MOBILE_FEATURE_CARDS = [
  {
    tag: 'Curhat-to-Plan',
    tagBg: '#FFFFFF',
    tagInk: '#234A42',
    title: 'Curhat dulu, beresinnya nanti.',
    body: 'Ketik bebas atau rekam suara saat kepala lagi ramai.',
    bgGradient: 'linear-gradient(135deg, #DCF0E7 0%, #E8F5EF 50%, #F4FAF8 100%)',
    titleInk: '#111817',
    bodyInk: '#3E524E',
    image: pikoCurhat,
  },
  {
    tag: 'Active Daily Plan',
    tagBg: '#477870',
    tagInk: '#FFFFFF',
    title: 'Cukup tiga tugas utama per hari.',
    body: 'Sisanya masuk tugas sampingan biar fokus tidak pecah.',
    bgGradient: 'linear-gradient(135deg, #234640 0%, #315A54 50%, #3F7067 100%)',
    titleInk: '#FFFFFF',
    bodyInk: '#D8ECE5',
    image: pikoSmile,
  },
  {
    tag: 'Focus Sanctuary',
    tagBg: '#294641',
    tagInk: '#9BE0B6',
    title: 'Mode tenang, bebas distraksi.',
    body: 'Timer satu tugas, Brain Dump cepat, tema Gelap atau Terang.',
    bgGradient: 'linear-gradient(135deg, #132522 0%, #1C332F 50%, #25423D 100%)',
    titleInk: '#EDF4F2',
    bodyInk: '#B2CEC7',
    image: pikoFocus,
  },
  {
    tag: 'Ruang Rehat Fisik',
    tagBg: '#FFFFFF',
    tagInk: '#1B4F61',
    title: 'Jeda singkat biar badan rileks.',
    body: 'Stretch 3 menit, napas 4-7-8, rehat mata, dan minum air.',
    bgGradient: 'linear-gradient(135deg, #D5ECF4 0%, #E4F3F7 50%, #F2F9FB 100%)',
    titleInk: '#111817',
    bodyInk: '#244E5C',
    image: pikoNapas,
  },
  {
    tag: 'Beban Mental 1-5',
    tagBg: '#FFFFFF',
    tagInk: '#6B4812',
    title: 'Takar energi sebelum mulai.',
    body: 'Setiap tugas diberi bobot ringan sampai berat.',
    bgGradient: 'linear-gradient(135deg, #F9EED1 0%, #FCF4E2 50%, #FEFAF2 100%)',
    titleInk: '#111817',
    bodyInk: '#5A4721',
    image: stickerGauge,
  },
];

export function FeaturesBentoSection() {
  return (
    <section id="isi-uwind" className="relative overflow-hidden bg-white py-9 lg:pb-[52px] lg:pt-[76px]">
      <svg
        viewBox="0 0 1440 760"
        fill="none"
        aria-hidden="true"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-[190px] mx-auto hidden h-[760px] w-full max-w-[1440px] lg:block"
      >
        <path
          d="M-20 148 C 220 300, 440 388, 760 390 C 1060 392, 1260 382, 1460 456 L 1460 538 C 1260 462, 1060 466, 760 472 C 440 478, 220 398, -20 238 Z"
          fill="#E1F2EB"
          stroke="#BFDCD1"
          strokeWidth="1.5"
        />
        <path
          d="M-20 238 C 220 398, 440 478, 760 472 C 1060 466, 1260 462, 1460 538 L 1460 564 C 1260 486, 1060 488, 760 494 C 440 500, 220 422, -20 264 Z"
          fill="#F6E7C3"
          stroke="#E2D1A7"
          strokeWidth="1.5"
        />
      </svg>

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 lg:px-[120px]">
        <div className="mx-auto max-w-[920px] lg:text-center">
          <h2 className="text-[26px] font-bold leading-[34px] tracking-[-0.014em] text-[#111817] lg:text-[38px] lg:leading-[46px] lg:tracking-[-0.02em]">
            <span className="lg:hidden">Semua yang bikin harimu lebih ringan.</span>
            <span className="hidden lg:inline">
              Semua yang bikin harimu lebih ringan, di satu ruang tenang.
            </span>
          </h2>
          <p className="mx-auto mt-2.5 max-w-[720px] text-[14px] leading-[22px] text-[#566562] lg:mt-3 lg:text-[17px] lg:leading-[27px]">
            <span className="lg:hidden">
              Curhat, rencana harian, fokus, jeda fisik, dan akses psikolog dalam satu ritme.
            </span>
            <span className="hidden lg:inline">
              Uwind menyatukan ruang curhat, rencana harian, mode fokus, jeda fisik, dan akses
              psikolog dalam satu ritme yang ramah energi.
            </span>
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-4 lg:hidden">
          {MOBILE_FEATURE_CARDS.map((card) => (
            <article
              key={card.tag}
              className="relative flex min-h-[200px] items-center justify-between overflow-hidden rounded-[22px] p-5"
              style={{ backgroundImage: card.bgGradient }}
            >
              <div className="z-10 max-w-[210px]">
                <span
                  className="inline-flex h-[26px] items-center rounded-full px-3 text-[11px] font-semibold"
                  style={{ backgroundColor: card.tagBg, color: card.tagInk }}
                >
                  {card.tag}
                </span>
                <h3
                  className="mt-3 text-[19px] font-bold leading-[25px]"
                  style={{ color: card.titleInk }}
                >
                  {card.title}
                </h3>
                <p
                  className="mt-2 text-[13px] leading-[20px]"
                  style={{ color: card.bodyInk }}
                >
                  {card.body}
                </p>
              </div>
              <img
                src={card.image}
                alt=""
                aria-hidden="true"
                className="h-[108px] w-[108px] shrink-0 self-end object-contain"
              />
            </article>
          ))}
        </div>

        <div className="mt-9 hidden grid-cols-3 items-start gap-5 lg:grid">
          <div className="flex flex-col gap-5">
            <article className="relative flex h-[386px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#CDE4DA] bg-[linear-gradient(135deg,#DCF0E7_0%,#E8F5EF_50%,#F4FAF8_100%)] p-[26px]">
              <div>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-7 items-center rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#234A42]">
                    Curhat-to-Plan
                  </span>
                  <img
                    src={iconCurhat}
                    alt=""
                    aria-hidden="true"
                    className="-mr-2 -mt-2 h-[60px] w-[60px] object-contain"
                  />
                </div>
                <h3 className="mt-1 max-w-[290px] text-[25px] font-bold leading-[32px] tracking-[-0.01em] text-[#111817]">
                  Curhat dulu, beresinnya nanti.
                </h3>
                <p className="mt-2.5 text-[14px] leading-[22px] text-[#3E524E]">
                  Ketik bebas atau rekam suara saat kepala lagi ramai. Tidak perlu rapi atau langsung
                  jadi to-do list.
                </p>
              </div>

              <div className="relative z-10 flex items-end justify-between">
                <div className="flex h-[68px] w-[188px] items-center gap-2.5 rounded-[18px] border border-[#D6E8E0] bg-white px-3">
                  <DuotoneWaveIcon />
                  <div>
                    <p className="text-[13px] font-bold leading-[18px] text-[#111817]">Rekam Suara</p>
                    <p className="font-uwind-mono text-[11px] leading-[16px] text-[#566562]">
                      00:42 · Privat
                    </p>
                  </div>
                </div>
              </div>

              <img
                src={pikoCurhat}
                alt="Piko curhat"
                className="pointer-events-none absolute bottom-4 right-4 h-[142px] w-[142px] object-contain"
              />
            </article>

            <article className="relative flex h-[238px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#EFE0BE] bg-[linear-gradient(135deg,#F9EED1_0%,#FCF4E2_50%,#FEFAF2_100%)] p-[26px]">
              <div>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-7 items-center rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#6B4812]">
                    Beban Mental 1-5
                  </span>
                  <img
                    src={stickerGauge}
                    alt=""
                    aria-hidden="true"
                    className="-mr-1 -mt-1.5 h-[54px] w-[54px] object-contain"
                  />
                </div>
                <h3 className="mt-1 text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#111817]">
                  Takar energi sebelum mulai.
                </h3>
                <p className="mt-2 text-[14px] leading-[21px] text-[#5A4721]">
                  Setiap tugas diberi bobot ringan sampai berat supaya harimu tetap masuk akal.
                </p>
              </div>
              <MentalLoadBar level={3} size="lg" />
            </article>
          </div>

          <div className="relative flex flex-col gap-5 pt-[30px]">
            <div className="pointer-events-none absolute left-1/2 top-0 z-20 flex h-[76px] w-[76px] -translate-x-1/2 items-center justify-center rounded-full border border-[#E5B35C] bg-[#FBF2E0] shadow-[0_8px_18px_rgba(26,53,49,0.14)]">
              <img src={pikoSmile} alt="Piko" className="h-[60px] w-[60px] object-contain" />
            </div>

            <article className="relative flex h-[300px] flex-col justify-between overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#234640_0%,#315A54_50%,#3F7067_100%)] px-[26px] pb-6 pt-[50px] text-white shadow-[0_14px_32px_rgba(26,53,49,0.14)]">
              <div>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-7 items-center rounded-full bg-[#477870] px-3.5 text-[12px] font-semibold text-white">
                    Active Daily Plan
                  </span>
                  <img
                    src={iconClipboard}
                    alt=""
                    aria-hidden="true"
                    className="-mr-1 -mt-3 h-[52px] w-[52px] object-contain"
                  />
                </div>
                <h3 className="mt-1 text-[25px] font-bold leading-[32px] tracking-[-0.01em]">
                  Cukup tiga tugas utama per hari.
                </h3>
                <p className="mt-2 text-[14px] leading-[22px] text-[#D8ECE5]">
                  Sisanya masuk ke tugas sampingan supaya perhatianmu tidak pecah ke sepuluh arah
                  sekaligus.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex h-[30px] items-center rounded-full bg-[#264943] px-3 text-[12px] font-semibold text-[#EDF4F2]">
                  1. Presentasi
                </span>
                <span className="inline-flex h-[30px] items-center rounded-full bg-[#264943] px-3 text-[12px] font-semibold text-[#EDF4F2]">
                  2. Rapat Sore
                </span>
                <span className="inline-flex h-[30px] items-center rounded-full bg-[#E5B35C] px-3 text-[12px] font-semibold text-[#1E1608]">
                  3. Revisi
                </span>
              </div>
            </article>

            <article className="relative flex h-[294px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#C7E3EC] bg-[linear-gradient(135deg,#D5ECF4_0%,#E4F3F7_50%,#F2F9FB_100%)] p-[26px]">
              <div>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-7 items-center rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#1B4F61]">
                    Ruang Rehat Fisik
                  </span>
                  <img
                    src={iconBreeze}
                    alt=""
                    aria-hidden="true"
                    className="-mr-1 -mt-2 h-14 w-14 object-contain"
                  />
                </div>
                <h3 className="mt-1 text-[23px] font-bold leading-[30px] tracking-[-0.01em] text-[#111817]">
                  Jeda singkat biar badan ikut rileks.
                </h3>
                <p className="mt-2 text-[14px] leading-[21px] text-[#244E5C]">
                  Stretch 3 menit, napas 4-7-8, rehat mata 20-20-20, sampai pengingat minum air.
                </p>
              </div>

              <div className="flex h-[70px] items-center justify-between gap-3 rounded-[18px] border border-[#CDE4EC] bg-white pl-3.5 pr-2">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <DuotonePlayIcon />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold leading-[18px] text-[#111817]">
                      Latihan Napas 4-7-8
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E4EEF2]">
                        <div className="h-full w-[55%] rounded-full bg-[#2C6E84]" />
                      </div>
                      <span className="font-uwind-mono text-[11px] font-semibold text-[#566562]">
                        01:12
                      </span>
                    </div>
                  </div>
                </div>
                <img src={pikoNapas} alt="Piko napas" className="h-14 w-14 shrink-0 object-contain" />
              </div>
            </article>
          </div>

          <div className="flex flex-col gap-5">
            <article className="relative flex h-[286px] flex-col justify-between overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#132522_0%,#1C332F_50%,#25423D_100%)] p-[26px] text-[#EDF4F2] shadow-[0_14px_30px_rgba(15,27,25,0.16)]">
              <div>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-7 items-center rounded-full bg-[#294641] px-3.5 text-[12px] font-semibold text-[#9BE0B6]">
                    Focus Sanctuary
                  </span>
                  <img
                    src={iconFocus}
                    alt=""
                    aria-hidden="true"
                    className="-mr-1 -mt-2 h-[54px] w-[54px] object-contain"
                  />
                </div>
                <h3 className="mt-1 text-[23px] font-bold leading-[30px] tracking-[-0.01em]">
                  Masuk mode tenang, bebas distraksi.
                </h3>
                <p className="mt-2 text-[14px] leading-[21px] text-[#B2CEC7]">
                  Timer satu tugas sekaligus, Brain Dump cepat, plus opsi tema Gelap atau Terang.
                </p>
              </div>

              <div className="flex h-[66px] items-center justify-between rounded-[16px] bg-[#11201E] pl-4 pr-2">
                <div className="flex items-baseline gap-3">
                  <span className="font-uwind-mono text-[28px] font-bold leading-[36px] text-[#84B597]">
                    18:45
                  </span>
                  <span className="text-[13px] font-medium text-[#B2CEC7]">Fokus Sesi 1 · 25m</span>
                </div>
                <img src={pikoFocus} alt="Piko fokus" className="h-14 w-14 shrink-0 object-contain" />
              </div>
            </article>

            <article className="relative flex h-[338px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#C8E1DF] bg-[linear-gradient(135deg,#D9ECEA_0%,#E7F3F2_50%,#F4FAF9_100%)] p-[26px]">
              <div>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-7 items-center rounded-full bg-[#2B5B5E] px-3.5 text-[12px] font-semibold text-white">
                    Kanal Psikolog (Care)
                  </span>
                  <img
                    src={iconShield}
                    alt=""
                    aria-hidden="true"
                    className="-mr-1 -mt-2 h-[54px] w-[54px] object-contain"
                  />
                </div>
                <h3 className="mt-1 text-[23px] font-bold leading-[30px] tracking-[-0.01em] text-[#111817]">
                  Ada psikolog berizin saat butuh teman bicara.
                </h3>
                <p className="mt-2 text-[14px] leading-[21px] text-[#294D50]">
                  Terhubung ke psikolog SIPP. Catatan curhat harianmu tetap terpisah dan terkunci
                  penuh.
                </p>
              </div>

              <div className="relative z-10 flex flex-col items-start gap-2.5">
                <span className="inline-flex h-7 items-center rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#1E4648]">
                  Privasi Terisolasi
                </span>
                <span className="inline-flex h-7 items-center rounded-full bg-[#FBECE8] px-3.5 text-[12px] font-semibold text-[#7D3022]">
                  Hotline 119 ext. 8
                </span>
              </div>

              <img
                src={pikoCareHug}
                alt="Piko Care"
                className="pointer-events-none absolute bottom-2 right-3 h-[144px] w-[144px] object-contain"
              />
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
