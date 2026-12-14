import { useState } from 'react';
import { useRevealOnScroll } from './useRevealOnScroll';

const pikoInsightHero = '/landing/thumbs/piko-insight.webp';

interface DayPoint {
  label: string;
  x: number;
  y: number;
  score: string;
  level: string;
  badgeTitle: string;
  heavy: boolean;
}

const SAMPLE_DAYS: DayPoint[] = [
  { label: 'Sen 25', x: 28, y: 124, score: '2/5', level: 'Ringan', badgeTitle: 'Awal · Sen 25', heavy: false },
  { label: 'Sel 26', x: 95, y: 103, score: '3/5', level: 'Sedang', badgeTitle: 'Stabil · Sel 26', heavy: false },
  { label: 'Rab 27', x: 162, y: 66, score: '4/5', level: 'Padat', badgeTitle: 'Naik · Rab 27', heavy: true },
  { label: 'Kam 28', x: 230, y: 32, score: '5/5', level: 'Berat', badgeTitle: 'Puncak · Kam 28', heavy: true },
  { label: 'Jum 29', x: 298, y: 122, score: '2/5', level: 'Ringan', badgeTitle: 'Pulih · Jum 29', heavy: false },
  { label: 'Sab 30', x: 366, y: 141, score: '1/5', level: 'Santai', badgeTitle: 'Santai · Sab 30', heavy: false },
  { label: 'Min 1', x: 434, y: 140, score: '1/5', level: 'Santai', badgeTitle: 'Santai · Min 1', heavy: false },
];

export function HowItWorksSection() {
  const { ref, visible } = useRevealOnScroll<HTMLElement>(0.18);
  const [activeIdx, setActiveIdx] = useState(3);

  const activePoint = SAMPLE_DAYS[activeIdx] ?? SAMPLE_DAYS[3]!;

  return (
    <section
      id="insight"
      ref={ref}
      className="relative overflow-hidden bg-[#F7FAF9] py-20 sm:py-24"
    >
      <div className="relative z-10 mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_560px] lg:gap-12 lg:px-12">
        <div data-visible={visible} className="uwind-reveal relative">
          <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#356059]">
            INSIGHT MINGGUAN
          </p>
          <h2 className="mt-2.5 max-w-[520px] text-[30px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#111817] sm:text-[38px]">
            Lihat Kapan Kamu Gas Pol, dan{' '}
            <span className="underline decoration-[#FFE58F] decoration-[3px] underline-offset-[6px]">
              Kapan Harus Rem
            </span>
          </h2>
          <p className="mt-4 max-w-[460px] text-[15px] leading-[24px] text-[#566562]">
            Nggak ada persentase tugas gagal dan nggak bikin cemas. Cuma gambaran jujur soal
            naik-turunnya beban mentalmu seminggu penuh, biar kamu tahu kapan waktunya ambil jeda
            sebelum burnout.
          </p>
        </div>

        <div
          data-visible={visible}
          style={{ transitionDelay: '150ms' }}
          className="uwind-reveal relative"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 -right-8 -top-9 left-16 overflow-hidden rounded-[26px] bg-[linear-gradient(222deg,#FFFFFF_0%,#E6F2F1_100%)]"
          >
            <div className="uwind-ambient-drift absolute -right-6 -top-10 h-[240px] w-[240px] rounded-full bg-[radial-gradient(circle,rgba(229,179,92,0.45)_0%,rgba(229,179,92,0)_70%)]" />
          </div>

          <img
            src={pikoInsightHero}
            alt="Piko membaca catatan beban mingguan"
            width={160}
            height={160}
            loading="lazy"
            decoding="async"
            className="uwind-piko-bob pointer-events-none absolute -bottom-4 -left-36 z-20 hidden h-[160px] w-[160px] object-contain drop-shadow-sm xl:block"
          />

          <div className="relative z-10 overflow-hidden rounded-[21px] border border-[#E6EFEA] bg-white p-5 shadow-[0_5px_24px_rgba(0,0,0,0.10)] transition-shadow duration-300 hover:shadow-[0_14px_38px_rgba(24,58,52,0.13)] sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-12 top-3 rounded-[20px] border border-[#E4EDE9]/95"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-9 bottom-12 top-7 rounded-[18px] border border-[#E8F1ED]/85"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-14 bottom-12 top-11 rounded-[16px] border border-[#EDF4F1]/75"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[34%] top-[30%] h-[160px] w-[190px] rounded-full bg-[#84B597] opacity-20 blur-[36px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[46%] top-[24%] h-[135px] w-[90px] rounded-full bg-[#D08367] opacity-15 blur-[28px]"
            />

            <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                  <circle cx="16" cy="16" r="12" stroke="#E5F2EC" strokeWidth="4.5" />
                  <path
                    d="M16 4 A12 12 0 0 1 28 16"
                    stroke="#B84A39"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M28 16 A12 12 0 0 1 16 28"
                    stroke="#356059"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M16 28 A12 12 0 0 1 6 9"
                    stroke="#D9A05B"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                </svg>
                <div>
                  <p className="text-[14px] font-bold text-[#111817]">Ritme Beban</p>
                  <p className="text-[12px] text-[#566562]">Rata-rata 2.6 / 5</p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <div className="relative flex items-center gap-2.5 rounded-[16px] border border-[#E5ECE9] bg-white px-3.5 py-2 shadow-[0_10px_24px_rgba(17,24,23,0.08)] transition-all duration-300">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors ${
                      activePoint.heavy
                        ? 'bg-[#FBECE8] text-[#B84A39]'
                        : 'bg-[#E5F2EC] text-[#356059]'
                    }`}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M3 17l6-6 4 4 8-8M15 7h6v6"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <p
                      className={`text-[12.5px] font-bold transition-colors ${
                        activePoint.heavy ? 'text-[#B84A39]' : 'text-[#356059]'
                      }`}
                    >
                      {activePoint.badgeTitle}
                    </p>
                    <p className="text-[11px] text-[#566562]">
                      Beban {activePoint.score} · {activePoint.level}
                    </p>
                  </div>
                  {activePoint.heavy && (
                    <span className="absolute -right-2 -top-2 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#B84A39] text-[10px] font-bold text-white">
                      !
                    </span>
                  )}
                </div>

                <div className="rounded-[14px] border border-[#E5ECE9] bg-white px-3 py-1.5 text-right shadow-[0_7px_18px_rgba(17,24,23,0.06)]">
                  <p className="text-[10.5px] font-semibold text-[#566562]">Pemulihan</p>
                  <span className="mt-0.5 inline-flex rounded-full bg-[#E5F2EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#356059]">
                    Jum 29 turun ke 2/5
                  </span>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-2">
              <svg
                viewBox="0 0 460 170"
                className="h-[190px] w-full overflow-visible"
                role="img"
                aria-label="Contoh grafik naik-turun beban mental mingguan di Uwind"
              >
                <defs>
                  <linearGradient id="landingLoadStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#DCECE5" />
                    <stop offset="17%" stopColor="#4A8276" />
                    <stop offset="33%" stopColor="#356059" />
                    <stop offset="50%" stopColor="#B84A39" />
                    <stop offset="67%" stopColor="#356059" />
                    <stop offset="83%" stopColor="#84B597" />
                    <stop offset="100%" stopColor="#DCECE5" />
                  </linearGradient>
                  <linearGradient id="landingLoadFill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#84B597" stopOpacity="0.46" />
                    <stop offset="50%" stopColor="#C7E2DD" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <line x1="10" y1="160" x2="450" y2="160" stroke="#EEF4F1" strokeWidth="1.2" />

                <path
                  d="M 28 124 C 72 114, 128 84, 162 66 C 194 48, 212 32, 230 32 C 254 32, 276 94, 298 122 C 324 150, 366 144, 434 140 L 434 160 L 28 160 Z"
                  fill="url(#landingLoadFill)"
                />
                <path
                  d="M 28 124 C 72 114, 128 84, 162 66 C 194 48, 212 32, 230 32 C 254 32, 276 94, 298 122 C 324 150, 366 144, 434 140"
                  fill="none"
                  stroke="url(#landingLoadStroke)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  className={visible ? 'uwind-curve-draw' : ''}
                />

                <line
                  x1={activePoint.x}
                  y1={activePoint.y}
                  x2={activePoint.x}
                  y2="160"
                  stroke={activePoint.heavy ? '#B84A39' : '#356059'}
                  strokeOpacity="0.35"
                  strokeWidth="1.2"
                  className="transition-all duration-300"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="13"
                  fill={activePoint.heavy ? '#FBECE8' : '#E5F2EC'}
                  fillOpacity="0.9"
                  className="transition-all duration-300"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="8"
                  fill="none"
                  stroke={activePoint.heavy ? '#B84A39' : '#356059'}
                  strokeWidth="2"
                  className="uwind-beacon-ring"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="7"
                  fill="#FFFFFF"
                  stroke={activePoint.heavy ? '#B84A39' : '#356059'}
                  strokeWidth="2.8"
                  className="transition-all duration-300"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="3"
                  fill={activePoint.heavy ? '#B84A39' : '#356059'}
                  className="transition-all duration-300"
                />
              </svg>

              <div className="mt-2 grid grid-cols-7 gap-1 text-center">
                {SAMPLE_DAYS.map((day, idx) => {
                  const isSelected = idx === activeIdx;
                  return (
                    <button
                      key={day.label}
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => setActiveIdx(idx)}
                      className={`rounded-full py-1 text-[11px] transition-colors ${
                        isSelected
                          ? day.heavy
                            ? 'bg-[#FBECE8] font-bold text-[#B84A39]'
                            : 'bg-[#E5F2EC] font-bold text-[#356059]'
                          : 'font-medium text-[#566562] hover:bg-[#F2F7F5]'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
