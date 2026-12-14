import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useRevealOnScroll } from './useRevealOnScroll';

const FOCUS_CARDS = [
  {
    tag: 'Curhat-to-Plan',
    title: 'Cerita Aja, Biar Piko yang Rapihin.',
    desc: 'Ketik bebas atau rekam suara saat kepala lagi ramai. Tidak perlu rapi atau langsung jadi to-do list.',
    mascot: '/landing/mascots/piko-card-curhat.webp',
    mascotAlt: 'Piko merapikan curhat jadi rencana',
    highlighted: false,
    descColor: 'text-[#3E524E]',
  },
  {
    tag: 'Takaran Beban Mental',
    title: 'Takar Energi, Bukan Cuma Waktu.',
    desc: 'Setiap tugas diberi bobot ringan sampai berat supaya harimu tetap masuk akal.',
    mascot: '/landing/mascots/piko-card-energi.webp',
    mascotAlt: 'Piko menakar energi dan beban mental',
    highlighted: true,
    descColor: 'text-[#5A4721]',
  },
  {
    tag: 'Mode Fokus & Tenang',
    title: 'Mode Tenang dan Bebas Distraksi.',
    desc: 'Kerjain satu tugas dulu ditemani timer tenang dan ambience, sambil titip pikiran mendadak di Brain Dump.',
    mascot: '/landing/mascots/piko-card-fokus.webp',
    mascotAlt: 'Piko fokus dengan headphone tenang',
    highlighted: false,
    descColor: 'text-[#294D50]',
  },
];

const MINT_MESH_STYLE = {
  backgroundColor: '#E6F2F1',
  backgroundImage:
    'radial-gradient(ellipse 85% 78% at 12% 8%, rgba(210, 234, 231, 0.95) 0%, rgba(210, 234, 231, 0) 64%), radial-gradient(ellipse 80% 72% at 88% 82%, rgba(216, 237, 234, 0.85) 0%, rgba(216, 237, 234, 0) 68%), radial-gradient(ellipse 75% 70% at 18% 90%, rgba(246, 251, 250, 0.96) 0%, rgba(246, 251, 250, 0) 72%), linear-gradient(135deg, #DBEEEB 0%, #E6F2F1 50%, #F1F8F7 100%)',
};

export function FeaturesBentoSection() {
  const { user } = useAuth();
  const { ref, visible } = useRevealOnScroll<HTMLElement>(0.12);
  const ctaTo = user ? '/dashboard' : '/signup';

  return (
    <section id="fitur" ref={ref} className="w-full bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div
          data-visible={visible}
          className="uwind-reveal flex flex-col justify-between gap-6 md:flex-row md:items-end"
        >
          <div className="max-w-[660px]">
            <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#356059]">
              RUANG FOKUS
            </p>
            <h2 className="mt-2.5 text-[30px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#111817] sm:text-[40px]">
              Rencanain Hari Tanpa Drama, Kerjain{' '}
              <span className="underline decoration-[#FFE58F] decoration-[3px] underline-offset-[6px]">
                Satu per Satu
              </span>
            </h2>
            <p className="mt-3.5 max-w-[520px] text-[15px] leading-[24px] text-[#566562]">
              Nggak perlu pusing ngisi kolom panjang atau dikejar to-do list tanpa batas. Di sini,
              kamu cukup cerita.
            </p>
          </div>

          <Link
            to={ctaTo}
            className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full border border-[#356059] bg-white px-6 text-[13.5px] font-semibold text-[#356059] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#F5FAF8] md:self-auto"
          >
            <span>Coba Sekarang</span>
            <span
              aria-hidden="true"
              className="inline-block transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            >
              &#8599;
            </span>
          </Link>
        </div>

        <div className="relative mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {FOCUS_CARDS.map((card, idx) => (
            <article
              key={card.tag}
              data-visible={visible}
              style={{
                ...(card.highlighted ? MINT_MESH_STYLE : undefined),
                transitionDelay: `${120 + idx * 110}ms`,
              }}
              className={`uwind-reveal group relative flex min-h-[364px] flex-col justify-between overflow-hidden rounded-[30px] border border-[#C8E1DF] p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#A8D0CB] hover:shadow-[0_20px_44px_rgba(31,74,66,0.10)] ${
                card.highlighted ? '' : 'bg-[#FAFAFA]'
              }`}
            >
              <div className="relative z-10">
                <span className="inline-flex h-[31px] items-center rounded-full bg-[#2B5B5E] px-4 text-[11.5px] font-semibold text-white transition-transform duration-300 group-hover:scale-[1.03]">
                  {card.tag}
                </span>
                <h3 className="mt-4 max-w-[300px] text-[22px] font-extrabold leading-[29px] tracking-[-0.015em] text-[#111817]">
                  {card.title}
                </h3>
                <p className={`mt-2.5 max-w-[235px] text-[13.5px] leading-[21px] ${card.descColor}`}>
                  {card.desc}
                </p>
              </div>

              <img
                src={card.mascot}
                alt={card.mascotAlt}
                width={192}
                height={192}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute -bottom-3 -right-2 h-[176px] w-[176px] object-contain transition-transform duration-500 ease-out group-hover:-translate-y-2.5 group-hover:-rotate-3 group-hover:scale-[1.07] sm:h-[192px] sm:w-[192px]"
              />
            </article>
          ))}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-4 -bottom-2 z-20 hidden h-12 bg-[linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.85)_72%,#FFFFFF_100%)] lg:block"
          />
        </div>
      </div>
    </section>
  );
}
