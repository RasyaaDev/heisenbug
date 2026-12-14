import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UwindBrandLockup } from './LandingIcons';
import { useRevealOnScroll } from './useRevealOnScroll';

const pikoCelebrate = '/landing/mascots/piko-cta-celebrate.webp';

interface TestimonialItem {
  quote: string;
  name: string;
  role: string;
}

const ROW_ONE: TestimonialItem[] = [
  {
    quote:
      '"Sebagai freelancer, batas jam kerja sering kabur sampai tengah malam. Layar Penutup Hari-nya kerasa kayak dikasih izin resmi buat berhenti dan istirahat."',
    name: 'Raka',
    role: 'Freelance UI Designer',
  },
  {
    quote:
      '"Dulu tiap buka to-do list langsung panik lihat 15 tugas. Sekarang tinggal curhat ke Piko, langsung dirapihin jadi 3 tugas utama yang masuk akal."',
    name: 'Nadia',
    role: 'Mahasiswa Tingkat Akhir',
  },
  {
    quote:
      '"Fitur stretch 3 menit sama rehat mata 20-20-20 bikin pundak nggak kaku lagi pas sore. Ringan banget tanpa harus ninggalin meja kerja."',
    name: 'Dimas',
    role: 'Frontend Engineer',
  },
  {
    quote:
      '"Yang paling bikin tenang tuh kurva beban mental mingguan. Aku jadi sadar hari Kamis selalu jadi puncak capekku dan mulai pasang jeda lebih awal."',
    name: 'Alya',
    role: 'Product Manager',
  },
];

const ROW_TWO: TestimonialItem[] = [
  {
    quote:
      '"Kuliah sambil kerja sering bikin bingung mana yang duluan. Piko bantu takar energi bukan cuma jam, jadi sore masih punya napas buat hidup."',
    name: 'Bagas',
    role: 'Mahasiswa & Part-time Analyst',
  },
  {
    quote:
      '"Botanical Studio pas lagi mode fokus bikin kerjaan cepat kelar. Kalau tiba-tiba kepikiran hal random, tinggal lempar ke Brain Dump tanpa buyar."',
    name: 'Sinta',
    role: 'Content Strategist',
  },
  {
    quote:
      '"Senang banget catatan curhat di sini benar-benar privat dan nggak otomatis kebuka ke psikolog Care. Rasanya aman buat jujur sama diri sendiri."',
    name: 'Farhan',
    role: 'Software Developer',
  },
  {
    quote:
      '"Nggak ada streak merah yang bikin rasa bersalah kalau lagi capek. Justru tombol pindahin sisa tugas ke besok itu yang paling menyelamatkan."',
    name: 'Tania',
    role: 'Brand Designer',
  },
];

function StarsRow() {
  return (
    <div
      role="img"
      className="flex items-center gap-0.5 text-[#F6D365]"
      aria-label="Rating 5 dari 5"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l7.1-1.01L12 2Z" />
        </svg>
      ))}
    </div>
  );
}

function TestimonialCard({ item }: { item: TestimonialItem }) {
  return (
    <article className="flex w-[340px] shrink-0 flex-col justify-between rounded-[28px] border border-[#C8E1DF] bg-white p-6 shadow-[0_6px_20px_rgba(24,58,52,0.03)] transition-all duration-300 hover:-translate-y-1 hover:border-[#A8D0CB] hover:shadow-[0_14px_30px_rgba(24,58,52,0.08)] sm:w-[396px]">
      <p className="text-[13.5px] leading-[22px] text-[#354643]">{item.quote}</p>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[14px] font-bold text-[#111817]">{item.name}</p>
          <p className="text-[12px] text-[#566562]">{item.role}</p>
        </div>
        <StarsRow />
      </div>
    </article>
  );
}

export function FinalCtaAndFooter() {
  const { user, onboardingCompleted } = useAuth();
  const { ref: testRef, visible: testVisible } = useRevealOnScroll<HTMLElement>(0.12);
  const { ref: ctaRef, visible: ctaVisible } = useRevealOnScroll<HTMLElement>(0.18);
  const startTo = user ? (onboardingCompleted ? '/dashboard' : '/onboarding') : '/signup';

  return (
    <>
      <section
        id="cerita-mereka"
        ref={testRef}
        className="w-full overflow-hidden bg-white py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-12">
          <div
            data-visible={testVisible}
            className="uwind-reveal flex flex-col justify-between gap-6 md:flex-row md:items-end"
          >
            <div className="max-w-[660px]">
              <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#356059]">
                KATA MEREKA
              </p>
              <h2 className="mt-2.5 text-[30px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#111817] sm:text-[40px]">
                Cerita dari Mereka yang Berhenti{' '}
                <span className="underline decoration-[#FFE58F] decoration-[3px] underline-offset-[6px]">
                  Ngejar Sempurna
                </span>
              </h2>
              <p className="mt-3.5 max-w-[520px] text-[15px] leading-[24px] text-[#566562]">
                Nggak ada target kaku atau streak yang bikin cemas, cuma ruang kerja yang lebih
                manusiawi.
              </p>
            </div>

            <img
              src={pikoCelebrate}
              alt="Piko merayakan ritme tenang"
              width={156}
              height={156}
              loading="lazy"
              decoding="async"
              className="uwind-celebrate-float hidden h-[156px] w-[156px] shrink-0 object-contain md:block"
            />
          </div>
        </div>

        <div className="uwind-marquee-group uwind-marquee-mask mt-10 flex flex-col gap-5 py-2">
          <div className="overflow-hidden">
            <div className="uwind-marquee-left gap-5 pr-5">
              {ROW_ONE.map((item) => (
                <TestimonialCard key={`r1-a-${item.name}`} item={item} />
              ))}
              {ROW_ONE.map((item) => (
                <div key={`r1-b-${item.name}`} aria-hidden="true" className="contents">
                  <TestimonialCard item={item} />
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden">
            <div className="uwind-marquee-right gap-5 pr-5">
              {ROW_TWO.map((item) => (
                <TestimonialCard key={`r2-a-${item.name}`} item={item} />
              ))}
              {ROW_TWO.map((item) => (
                <div key={`r2-b-${item.name}`} aria-hidden="true" className="contents">
                  <TestimonialCard item={item} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section ref={ctaRef} className="w-full bg-white pb-16 pt-4">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-12">
          <div
            data-visible={ctaVisible}
            className="uwind-reveal rounded-[30px] bg-[linear-gradient(180deg,#FFFFFF_29%,#E5EEEC_100%)] px-6 py-16 text-center sm:py-24"
          >
            <h2 className="text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[38px]">
              Mau Coba Ngerencanain Hari Bareng Piko?
            </h2>
            <p className="mt-3 text-[15px] text-[#566562]">
              Bisa langsung dipakai dalam kurang dari 1 menit
            </p>
            <Link
              to={startTo}
              className="group mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-[#356059] px-7 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(53,96,89,0.20)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#294E48] hover:shadow-[0_14px_28px_rgba(53,96,89,0.28)]"
            >
              <span>Mulai Hari Pertamamu</span>
              <span
                aria-hidden="true"
                className="inline-block transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              >
                &#8599;
              </span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="w-full bg-white pb-10 pt-8">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
            <div className="max-w-[260px]">
              <UwindBrandLockup />
              <p className="mt-3 text-[13.5px] leading-[21px] text-[#5E6E6B]">
                Teman merencanakan hari tanpa terburu-buru.
              </p>
            </div>

            <nav
              aria-label="Tautan footer"
              className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[13.5px] font-medium text-[#354643]"
            >
              <a href="#fitur" className="hover:text-[#356059]">
                Ruang Fokus
              </a>
              <a href="#ruang-rehat" className="hover:text-[#356059]">
                Ruang Rehat
              </a>
              <a href="#insight" className="hover:text-[#356059]">
                Insight
              </a>
              <a href="#dukungan" className="hover:text-[#356059]">
                Dukungan
              </a>
              <Link to="/privasi" className="hover:text-[#356059]">
                Kebijakan Privasi
              </Link>
            </nav>

            <div className="flex flex-col items-start lg:items-end">
              <p className="text-[14px] font-bold text-[#111817]">
                Mulai rencanain harimu Sekarang
              </p>
              <div className="mt-3 flex items-center gap-2.5">
                <Link
                  to={startTo}
                  className="inline-flex h-9 items-center justify-center rounded-full bg-[#356059] px-5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#294E48]"
                >
                  Mulai Hari
                </Link>
                <a
                  href="#fitur"
                  className="inline-flex h-9 items-center justify-center rounded-full border border-[#566562] bg-white px-5 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5FAF7]"
                >
                  Cara Kerja
                </a>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-[#71717B]/35 pt-5 text-[12.5px] text-[#566562]">
            © 2026 Uwind. Semua hak dilindungi. Dirancang oleh Tim Heisenbug
          </div>
        </div>
      </footer>
    </>
  );
}
