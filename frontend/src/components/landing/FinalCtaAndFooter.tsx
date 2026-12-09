import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UwindBrandLockup } from './LandingIcons';

const pikoCelebrate = '/landing/mascots/piko-celebrate.png';

export function FinalCtaAndFooter() {
  const { user, onboardingCompleted } = useAuth();
  const primaryCtaTo = user ? (onboardingCompleted ? '/dashboard' : '/onboarding') : '/signup';

  return (
    <>
      <section className="bg-white pb-5 pt-2 lg:pb-7 lg:pt-5">
        <div className="mx-auto max-w-[1440px] px-5 lg:px-[120px]">
          <div className="relative overflow-hidden rounded-[24px] border border-[#CFE2DC] bg-[linear-gradient(125deg,#D6EDE4_0%,#EBF5F1_52%,#FAF2DC_100%)] px-5 py-5 text-center lg:flex lg:min-h-[312px] lg:items-center lg:justify-between lg:rounded-[32px] lg:px-16 lg:py-12 lg:text-left">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-20 top-[140px] h-[260px] w-[340px] rounded-full bg-[#C5E3D9] opacity-55 blur-[70px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[60px] right-20 h-[280px] w-[340px] rounded-full bg-[#F8E4B6] opacity-60 blur-[70px]"
            />

            <img
              src={pikoCelebrate}
              alt="Piko merayakan"
              className="relative z-10 mx-auto h-[124px] w-[124px] object-contain lg:hidden"
            />

            <div className="relative z-10 mt-2 lg:mt-0 lg:max-w-[680px]">
              <h2 className="text-[24px] font-bold leading-[31px] tracking-[-0.012em] text-[#111817] lg:text-[38px] lg:leading-[46px] lg:tracking-[-0.02em]">
                <span className="lg:hidden">Coba satu hari lebih lega bareng Piko.</span>
                <span className="hidden lg:inline">
                  Coba satu hari yang lebih lega bareng Piko.
                </span>
              </h2>
              <p className="mt-2 text-[14px] leading-[21px] text-[#3A4F4B] lg:mt-2.5 lg:max-w-[600px] lg:text-[17px] lg:leading-[26px]">
                <span className="lg:hidden">Mulai dari satu curhat singkat hari ini.</span>
                <span className="hidden lg:inline">
                  Mulai dari satu curhat singkat hari ini. Tidak perlu rapi, tidak perlu langsung
                  beres semua.
                </span>
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center lg:mt-7 lg:justify-start lg:gap-4">
                <Link
                  to={primaryCtaTo}
                  className="inline-flex h-12 items-center justify-center rounded-[13px] bg-[linear-gradient(135deg,#274D47_0%,#345F58_50%,#407369_100%)] px-7 text-[14px] font-bold text-white shadow-[0_10px_22px_rgba(35,71,65,0.22)] transition-opacity hover:opacity-95 lg:h-[52px] lg:w-[220px] lg:rounded-[14px] lg:text-[15px]"
                >
                  Mulai Curhat Gratis
                </Link>
                <a
                  href="#privasi"
                  className="inline-flex h-[46px] items-center justify-center rounded-[13px] border border-[#356059] bg-white px-6 text-[14px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9] lg:h-[52px] lg:w-[214px] lg:rounded-[14px] lg:text-[15px]"
                >
                  Baca Kebijakan Privasi
                </a>
              </div>
            </div>

            <img
              src={pikoCelebrate}
              alt="Piko merayakan"
              className="relative z-10 hidden h-[244px] w-[244px] shrink-0 object-contain lg:block"
            />
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E6EFEC] bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-6 lg:px-[120px] lg:py-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <Link to="/" aria-label="Beranda Uwind">
                <UwindBrandLockup />
              </Link>
              <p className="mt-2.5 text-[13px] leading-[19px] text-[#566562] lg:text-[14px] lg:leading-[20px]">
                <span className="lg:hidden">Pendamping Curhat-to-Plan Gen Z Indonesia.</span>
                <span className="hidden lg:inline">
                  Pendamping Curhat-to-Plan untuk Gen Z Indonesia.
                </span>
              </p>
            </div>

            <nav
              aria-label="Navigasi footer"
              className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[13px] font-medium text-[#253835] lg:mt-2.5 lg:gap-x-8 lg:text-[14px]"
            >
              <a href="#isi-uwind" className="hover:text-[#356059]">
                Isi Uwind
              </a>
              <span className="text-[#B6C5C0] lg:hidden">·</span>
              <a href="#cara-kerja" className="hover:text-[#356059]">
                Cara Kerja
              </a>
              <span className="text-[#B6C5C0] lg:hidden">·</span>
              <a href="#fokus-rehat" className="hidden hover:text-[#356059] lg:inline">
                Fokus &amp; Rehat
              </a>
              <a href="#care-privasi" className="hover:text-[#356059]">
                Care
              </a>
              <span className="text-[#B6C5C0] lg:hidden">·</span>
              <a href="#privasi" className="hover:text-[#356059]">
                <span className="lg:hidden">Privasi</span>
                <span className="hidden lg:inline">Privasi &amp; Syarat</span>
              </a>
            </nav>
          </div>

          <div className="mt-4 border-t border-[#EEF4F2] pt-4 lg:mt-6 lg:flex lg:items-center lg:justify-between lg:pt-5">
            <p className="text-[12px] leading-[18px] text-[#566562] lg:text-[13px] lg:leading-[20px]">
              <span className="lg:hidden">
                Bukan layanan darurat medis 24 jam. Krisis jiwa hubungi 119 ext. 8 atau 112.
                &nbsp;© 2026 Uwind
              </span>
              <span className="hidden lg:inline">
                Uwind bukan layanan gawat darurat medis 24 jam. Kondisi krisis darurat jiwa hubungi
                119 ext. 8 atau Darurat Umum 112.
              </span>
            </p>
            <p className="hidden text-[13px] font-medium leading-[20px] text-[#566562] lg:block">
              © 2026 Uwind
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
