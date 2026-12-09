import { useState, type FormEvent } from 'react';

const pikoFocus = '/landing/mascots/piko-focus.png';
const pikoMinum = '/landing/mascots/piko-minum.png';
const pikoNapas = '/landing/mascots/piko-napas.png';
const pikoStretch = '/landing/mascots/piko-stretch.png';
const stickerRehat = '/landing/stickers/sticker-rehat.png';

const REHAT_CARDS = [
  {
    title: 'Stretch 3 Menit',
    subtitle: 'Gerakan bahu & punggung',
    bg: '#E5F2EC',
    subInk: '#234A42',
    image: pikoStretch,
  },
  {
    title: 'Latihan Napas',
    subtitle: 'Ritme 4-7-8 biar lega',
    bg: '#E4F3F7',
    subInk: '#1B4F61',
    image: pikoNapas,
  },
  {
    title: 'Rehat Mata 20-20-20',
    subtitle: 'Layar redup 20 detik',
    bg: '#FBF2E0',
    subInk: '#6B4812',
    image: stickerRehat,
  },
  {
    title: 'Minum Air',
    subtitle: 'Pengingat hidrasi ringan',
    bg: '#FBECE8',
    subInk: '#7D3022',
    image: pikoMinum,
  },
];

export function FocusAndRestSection() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [note, setNote] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const isDark = theme === 'dark';

  function handleSaveBrainDump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) return;
    setNote('');
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  }

  return (
    <section id="fokus-rehat" className="bg-white py-8 lg:py-20">
      <div className="mx-auto max-w-[1440px] px-5 lg:px-[120px]">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,572px)_minmax(0,1fr)]">
          <div
            className={`hidden overflow-hidden rounded-[28px] p-8 transition-colors lg:block ${
              isDark
                ? 'bg-[linear-gradient(135deg,#132522_0%,#1C332F_50%,#25423D_100%)] text-[#EDF4F2] shadow-[0_18px_36px_rgba(14,26,24,0.16)]'
                : 'border border-[#DDE7E4] bg-[#F7FAF9] text-[#111817] shadow-[0_12px_28px_rgba(17,24,23,0.06)]'
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              <p
                className={`font-uwind-mono text-[12px] font-semibold uppercase tracking-[0.04em] ${
                  isDark ? 'text-[#84B597]' : 'text-[#356059]'
                }`}
              >
                DEEP BOTANICAL SANCTUARY
              </p>

              <div
                className={`inline-flex h-8 items-center rounded-full p-1 ${
                  isDark ? 'bg-[#132220]' : 'border border-[#DDE7E4] bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`inline-flex h-6 items-center justify-center rounded-full px-3 text-[11px] font-semibold transition-colors ${
                    isDark ? 'bg-[#2D4C47] text-[#EDF4F2]' : 'text-[#566562]'
                  }`}
                >
                  Gelap
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`inline-flex h-6 items-center justify-center rounded-full px-3 text-[11px] font-medium transition-colors ${
                    !isDark ? 'bg-[#356059] text-white' : 'text-[#9EBAB3]'
                  }`}
                >
                  Terang
                </button>
              </div>
            </div>

            <div className="mt-8 flex items-center justify-between gap-6 px-4">
              <div
                className={`flex h-[224px] w-[224px] shrink-0 flex-col items-center justify-center rounded-full border ${
                  isDark
                    ? 'border-[#84B597] bg-[#111F1D]'
                    : 'border-[#356059] bg-white'
                }`}
              >
                <span
                  className={`font-uwind-mono text-[44px] font-bold leading-[52px] ${
                    isDark ? 'text-[#EDF4F2]' : 'text-[#111817]'
                  }`}
                >
                  18:45
                </span>
                <span
                  className={`mt-2 font-uwind-mono text-[11px] uppercase tracking-[0.04em] ${
                    isDark ? 'text-[#B2CEC7]' : 'text-[#566562]'
                  }`}
                >
                  FOKUS SESI 1 · 25M
                </span>
              </div>

              <img
                src={pikoFocus}
                alt="Piko fokus"
                className="h-[196px] w-[196px] shrink-0 object-contain"
              />
            </div>

            <div
              className={`mt-7 rounded-[16px] px-5 py-3 ${
                isDark ? 'bg-[#233B37]' : 'border border-[#DDE7E4] bg-white'
              }`}
            >
              <p
                className={`font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.04em] ${
                  isDark ? 'text-[#84B597]' : 'text-[#356059]'
                }`}
              >
                SEDANG DIKERJAKAN
              </p>
              <p
                className={`mt-1 text-[15px] font-semibold leading-[22px] ${
                  isDark ? 'text-[#EDF4F2]' : 'text-[#111817]'
                }`}
              >
                Rapikan 3 slide inti presentasi tim
              </p>
            </div>

            <form
              onSubmit={handleSaveBrainDump}
              className={`mt-4 flex h-14 items-center gap-3 rounded-[14px] pl-5 pr-3 ${
                isDark ? 'bg-[#12211F]' : 'border border-[#DDE7E4] bg-white'
              }`}
            >
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  savedNotice
                    ? 'Tersimpan sementara di Brain Dump!'
                    : 'Ada pikiran nyelonong? Catat cepat di Brain Dump...'
                }
                className={`min-w-0 flex-1 bg-transparent text-[13px] outline-none ${
                  isDark
                    ? 'text-[#EDF4F2] placeholder:text-[#9DB8B1]'
                    : 'text-[#111817] placeholder:text-[#566562]'
                }`}
              />
              <button
                type="submit"
                className={`inline-flex h-[30px] shrink-0 items-center justify-center rounded-full px-3.5 text-[12px] font-semibold transition-opacity hover:opacity-90 ${
                  isDark ? 'bg-[#2C4742] text-[#EDF4F2]' : 'bg-[#356059] text-white'
                }`}
              >
                Simpan
              </button>
            </form>
          </div>

          <div className="flex flex-col">
            <p className="hidden font-uwind-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[#2C6E84] lg:block">
              FOKUS &amp; RUANG REHAT FISIK
            </p>
            <h2 className="text-[24px] font-bold leading-[31px] tracking-[-0.015em] text-[#111817] lg:mt-2.5 lg:text-[36px] lg:leading-[44px] lg:tracking-[-0.018em]">
              <span className="lg:hidden">Empat jeda fisik singkat.</span>
              <span className="hidden lg:inline">Kerja satu per satu, lalu rehat betulan.</span>
            </h2>
            <p className="mt-3 hidden max-w-[570px] text-[16px] leading-[25px] text-[#566562] lg:block">
              Masuk ke ruang fokus yang tenang tanpa notifikasi, lalu jeda sebentar sebelum mulai
              lagi. Uwind punya empat panduan rehat fisik singkat.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 lg:mt-[50px] lg:gap-4">
              {REHAT_CARDS.map((item) => (
                <article
                  key={item.title}
                  className="flex flex-col rounded-[18px] p-3.5 lg:h-[128px] lg:flex-row lg:items-center lg:gap-3 lg:rounded-[20px] lg:px-3.5 lg:py-4"
                  style={{ backgroundColor: item.bg }}
                >
                  <img
                    src={item.image}
                    alt={item.title}
                    className="h-12 w-12 shrink-0 object-contain lg:h-[72px] lg:w-[72px]"
                  />
                  <div className="mt-2 min-w-0 lg:mt-0">
                    <h3 className="text-[13px] font-bold leading-[18px] text-[#111817] lg:whitespace-nowrap lg:text-[15px] lg:leading-[22px]">
                      {item.title}
                    </h3>
                    <p
                      className="mt-0.5 text-[11px] leading-[16px] lg:mt-1.5 lg:text-[13px] lg:leading-[19px]"
                      style={{ color: item.subInk }}
                    >
                      {item.subtitle}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
