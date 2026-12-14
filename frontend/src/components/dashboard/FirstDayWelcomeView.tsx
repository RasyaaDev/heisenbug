import { Link } from 'react-router-dom';

interface FirstDayWelcomeViewProps {
  firstName: string;
  onStartCurhat: (initialText?: string) => void;
}

const pikoWelcome = '/dashboard/mascots/piko-welcome.webp';

const STARTER_CARDS = [
  {
    id: 'pelan',
    tag: 'RITME PELAN',
    quote:
      'Hari ini lagi agak capek, bantu pilihkan 2 hal paling penting saja dengan ritme yang tenang.',
    foot: 'Cocok saat energi tipis',
    bg: '#E5F2EC',
    accent: '#234A42',
  },
  {
    id: 'numpuk',
    tag: 'KEGIATAN NUMPUK',
    quote:
      'Hari ini rasanya banyak hal numpuk dan bingung mulai dari mana dulu, bantu urutkan ya.',
    foot: 'Cocok untuk memecah prioritas',
    bg: '#FBF2E0',
    accent: '#6B4812',
  },
  {
    id: 'fokus',
    tag: 'BUTUH FOKUS SATU HAL',
    quote:
      'Pengen fokus beresin satu hal besar dulu tanpa kepikiran chat atau urusan sampingan lain.',
    foot: 'Cocok sebelum masuk Mode Fokus',
    bg: '#E4F3F7',
    accent: '#1B4F61',
  },
] as const;

export function FirstDayWelcomeView({ firstName, onStartCurhat }: FirstDayWelcomeViewProps) {
  return (
    <div className="flex w-full flex-col justify-center py-4 lg:py-8">
      <section className="relative overflow-hidden rounded-[20px] bg-[#EFF5F1] px-6 py-8 lg:flex lg:min-h-[var(--uwind-welcome-hero-min-h)] lg:items-center lg:gap-12 lg:px-[53px] lg:py-[36px]">
        <div className="flex justify-center lg:w-[240px] lg:shrink-0">
          <img
            src={pikoWelcome}
            alt="Piko menyambut hari pertamamu"
            className="h-[190px] w-auto object-contain lg:h-[var(--uwind-welcome-mascot-h)] lg:w-auto"
          />
        </div>

        <div className="mt-5 flex max-w-[655px] flex-col lg:mt-0">
          <p className="font-uwind-mono text-[13px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
            BELUM ADA RENCANA HARI INI
          </p>

          <h1 className="mt-3 text-[28px] font-bold leading-[36px] tracking-[-0.02em] text-[#111817] lg:text-[37px] lg:leading-[46px]">
            Halo {firstName}, mau mulai cerita apa di hari pertamamu?
          </h1>

          <p className="mt-4 text-[15px] leading-[24px] text-[#4B5B58] lg:text-[17px] lg:leading-[27px]">
            Kamu tidak perlu bikin daftar panjang. Cerita singkat saja, nanti Piko pilahkan
            maksimal 3 Tugas Utama yang cocok dengan energimu.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => onStartCurhat()}
              className="inline-flex h-[54px] items-center justify-center rounded-[14px] bg-[#356059] px-7 text-[16px] font-semibold text-white transition-colors hover:bg-[#284C46]"
            >
              Tulis Curhat Pertama
            </button>

            <Link
              to="/onboarding"
              className="inline-flex h-[54px] items-center justify-center rounded-[14px] border border-[#DDE7E4] bg-white px-6 text-[16px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
            >
              Atur Jadwal Ritme
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-10 lg:mt-[68px]">
        <h2 className="text-[19px] font-bold leading-[27px] tracking-[-0.015em] text-[#111817] lg:text-[23px] lg:leading-[32px]">
          Bingung mulai nulis dari mana? Klik salah satu contoh curhat di bawah:
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {STARTER_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onStartCurhat(card.quote)}
              style={{ backgroundColor: card.bg }}
              className="flex min-h-[212px] flex-col justify-between rounded-[24px] p-6 text-left transition-transform hover:-translate-y-0.5 lg:min-h-[var(--uwind-welcome-card-min-h)]"
            >
              <div>
                <p
                  className="font-uwind-mono text-[14px] font-semibold uppercase tracking-[0.03em]"
                  style={{ color: card.accent }}
                >
                  {card.tag}
                </p>
                <p className="mt-5 text-[19px] font-semibold leading-[28px] text-[#111817] lg:text-[20px] lg:leading-[30px]">
                  &ldquo;{card.quote}&rdquo;
                </p>
              </div>
              <p className="mt-6 text-[15px] font-medium" style={{ color: card.accent }}>
                {card.foot}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
