import { useRevealOnScroll } from './useRevealOnScroll';

const pikoRehatCenter = '/landing/mascots/piko-rehat-center.webp';

const REHAT_CARDS = [
  {
    title: 'Latihan Napas Tenang',
    desc: 'Turunkan ketegangan di dada lewat pola napas ritmis 1, 3, atau 5 menit yang dipandu pelan.',
    position: 'lg:translate-x-10',
  },
  {
    title: 'Rehat Mata 20-20-20',
    desc: 'Istirahatkan otot mata 20 detik sambil memandang titik jauh 6 meter, lengkap dengan bunyi lembut.',
    position: 'lg:-translate-x-10',
  },
  {
    title: 'Stretch Terpandu 3 Menit',
    desc: 'Lemasin leher, bahu, dan punggung atas tanpa perlu beranjak jauh dari kursimu.',
    position: 'lg:-translate-x-6',
  },
  {
    title: 'Catat & Ingat Minum Air',
    desc: 'Catat asupan air dengan satu klik lewat pengingat lembut yang muncul tiap 60 menit kerja.',
    position: 'lg:translate-x-6',
  },
];

export function FocusAndRestSection() {
  const { ref, visible } = useRevealOnScroll<HTMLElement>(0.14);

  return (
    <section
      id="ruang-rehat"
      ref={ref}
      className="relative overflow-hidden bg-white py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div data-visible={visible} className="uwind-reveal text-center">
          <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#356059]">
            RUANG REHAT
          </p>
          <h2 className="mt-2.5 text-[30px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[40px]">
            <span className="underline decoration-[#FFE58F] decoration-[3px] underline-offset-[6px]">
              Tempat Pulang
            </span>{' '}
            Saat Kepala Mulai Penuh
          </h2>
        </div>

        <div className="relative mx-auto mt-14 max-w-[1040px]">
          <div
            aria-hidden="true"
            className="uwind-breath-halo pointer-events-none absolute left-1/2 top-1/2 hidden h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(229,242,236,0.72)_0%,rgba(229,242,236,0.42)_48%,rgba(255,255,255,0)_74%)] blur-[36px] lg:block"
          />

          <div className="relative z-10 grid grid-cols-1 items-center gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_270px_1fr] lg:gap-y-10">
            <div data-visible={visible} style={{ transitionDelay: '100ms' }} className="uwind-reveal">
              <article
                className={`rounded-[20px] bg-white p-6 text-center shadow-[0_4px_20px_#CBE2D9] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_#B7D6CA] ${REHAT_CARDS[0]?.position ?? ''}`}
              >
                <h3 className="text-[17px] font-bold text-[#111817]">{REHAT_CARDS[0]?.title}</h3>
                <p className="mt-2 text-[13px] leading-[20px] text-[#3E524E]">
                  {REHAT_CARDS[0]?.desc}
                </p>
              </article>
            </div>

            <div
              data-visible={visible}
              style={{ transitionDelay: '180ms' }}
              className="uwind-reveal order-first flex items-center justify-center sm:col-span-2 lg:order-none lg:col-span-1 lg:row-span-2"
            >
              <img
                src={pikoRehatCenter}
                alt="Piko menarik napas tenang di Ruang Rehat"
                width={300}
                height={300}
                loading="lazy"
                decoding="async"
                className="uwind-breath-mascot h-[220px] w-[220px] object-contain sm:h-[260px] sm:w-[260px] lg:h-[300px] lg:w-[300px]"
              />
            </div>

            <div data-visible={visible} style={{ transitionDelay: '160ms' }} className="uwind-reveal">
              <article
                className={`rounded-[20px] bg-white p-6 text-center shadow-[0_4px_20px_#CBE2D9] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_#B7D6CA] ${REHAT_CARDS[1]?.position ?? ''}`}
              >
                <h3 className="text-[17px] font-bold text-[#111817]">{REHAT_CARDS[1]?.title}</h3>
                <p className="mt-2 text-[13px] leading-[20px] text-[#3E524E]">
                  {REHAT_CARDS[1]?.desc}
                </p>
              </article>
            </div>

            <div data-visible={visible} style={{ transitionDelay: '220ms' }} className="uwind-reveal">
              <article
                className={`rounded-[20px] bg-white p-6 text-center shadow-[0_4px_20px_#CBE2D9] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_#B7D6CA] ${REHAT_CARDS[2]?.position ?? ''}`}
              >
                <h3 className="text-[17px] font-bold text-[#111817]">{REHAT_CARDS[2]?.title}</h3>
                <p className="mt-2 text-[13px] leading-[20px] text-[#3E524E]">
                  {REHAT_CARDS[2]?.desc}
                </p>
              </article>
            </div>

            <div data-visible={visible} style={{ transitionDelay: '280ms' }} className="uwind-reveal">
              <article
                className={`rounded-[20px] bg-white p-6 text-center shadow-[0_4px_20px_#CBE2D9] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_#B7D6CA] ${REHAT_CARDS[3]?.position ?? ''}`}
              >
                <h3 className="text-[17px] font-bold text-[#111817]">{REHAT_CARDS[3]?.title}</h3>
                <p className="mt-2 text-[13px] leading-[20px] text-[#3E524E]">
                  {REHAT_CARDS[3]?.desc}
                </p>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
