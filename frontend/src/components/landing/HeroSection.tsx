import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { DuotoneMenuIcon, UwindBrandLockup } from './LandingIcons';

const heroDashboardPreview = '/landing/previews/hero-dashboard.webp';
const heroDashboardPreviewSm = '/landing/previews/hero-dashboard-sm.webp';
const pikoHeroPeek = '/landing/mascots/piko-hero-peek.webp';
const stickerRehat = '/landing/stickers/sticker-rehat.webp';
const stickerGauge = '/landing/stickers/sticker-gauge.webp';

const NAV_LINKS = [
  { label: 'Fitur', href: '#fitur' },
  { label: 'Insight', href: '#insight' },
  { label: 'Dukungan', href: '#dukungan' },
  { label: 'Cerita Mereka', href: '#cerita-mereka' },
];

export function HeroHeader() {
  const navigate = useNavigate();
  const { user, onboardingCompleted, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let rafId = 0;

    const syncScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      setScrolled((prev) => {
        const next = prev ? y > 24 : y > 72;
        if (next && !prev) {
          setMenuOpen(false);
        }
        return next;
      });
    };

    syncScroll();
    const handleScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(syncScroll);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const primaryCtaTo = user ? (onboardingCompleted ? '/dashboard' : '/onboarding') : '/signup';

  return (
    <header
      data-scrolled={scrolled ? 'true' : 'false'}
      className="pointer-events-none sticky top-0 z-40 w-full"
    >
      <div className="mx-auto flex h-[74px] max-w-[1440px] items-center justify-center px-4 sm:px-8 lg:h-[78px] lg:px-[60px]">
        <div
          className={`pointer-events-auto relative flex w-full items-center rounded-full border transition-[max-width,height,padding,background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled
              ? 'h-[52px] max-w-[440px] border-[#D4E4DE] bg-white/95 pl-2.5 pr-2 shadow-[0_14px_34px_-14px_rgba(17,24,23,0.18)] backdrop-blur-md'
              : 'h-14 max-w-[1320px] border-transparent bg-white/85 px-0 shadow-[0_0_0_0_rgba(17,24,23,0)] backdrop-blur-sm'
          }`}
        >
          <nav
            aria-label="Navigasi utama"
            aria-hidden={scrolled}
            className={`hidden items-center gap-7 overflow-hidden whitespace-nowrap transition-[flex-grow,max-width,opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
              scrolled
                ? 'pointer-events-none max-w-0 flex-none -translate-x-2 opacity-0'
                : 'max-w-[660px] flex-1 basis-0 translate-x-0 opacity-100'
            }`}
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                tabIndex={scrolled ? -1 : undefined}
                className="text-[13.5px] font-medium text-[#09090B] transition-colors hover:text-[#356059]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <Link
            to="/"
            aria-label="Beranda Uwind"
            className="shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <UwindBrandLockup />
          </Link>

          <div className="flex flex-1 basis-0 items-center justify-end gap-2">
            <div className="hidden items-center justify-end gap-2 whitespace-nowrap lg:flex">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => void logout().then(() => navigate('/'))}
                    className={`inline-flex h-9 items-center justify-center rounded-full text-[13px] font-medium transition-[background-color,color,padding] duration-300 ${
                      scrolled
                        ? 'px-3 text-[#4B5B58] hover:bg-[#F2F7F5] hover:text-[#111817]'
                        : 'px-2 text-[#4B5B58] hover:text-[#111817]'
                    }`}
                  >
                    Keluar
                  </button>
                  <Link
                    to={primaryCtaTo}
                    className={`inline-flex items-center justify-center rounded-full bg-[#356059] font-semibold text-[#FAF7F2] transition-[height,padding,background-color] duration-300 hover:bg-[#294E48] ${
                      scrolled ? 'h-9 px-4 text-[12.5px]' : 'h-10 px-5 text-[13px]'
                    }`}
                  >
                    {scrolled
                      ? onboardingCompleted
                        ? 'Dashboard'
                        : 'Atur Ritme'
                      : onboardingCompleted
                        ? 'Buka Dashboard'
                        : 'Atur Ritme'}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className={`inline-flex h-9 items-center justify-center rounded-full border font-semibold transition-[border-color,background-color,padding,color] duration-300 ${
                      scrolled
                        ? 'border-[#DCE8E4] bg-white px-3.5 text-[12.5px] text-[#111817] hover:bg-[#F7FAF9]'
                        : 'border-transparent bg-transparent px-3 text-[13.5px] font-medium text-[#09090B] hover:text-[#356059]'
                    }`}
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/signup"
                    className={`inline-flex items-center justify-center rounded-full bg-[#356059] font-semibold text-[#FAF7F2] transition-[height,padding,background-color] duration-300 hover:bg-[#294E48] ${
                      scrolled ? 'h-9 px-4 text-[12.5px]' : 'h-10 px-5 text-[13px]'
                    }`}
                  >
                    {scrolled ? 'Daftar' : 'Mulai Sekarang'}
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 lg:hidden">
              {scrolled ? (
                user ? (
                  <Link
                    to={primaryCtaTo}
                    className="inline-flex h-9 items-center justify-center rounded-full bg-[#356059] px-4 text-[12.5px] font-semibold text-[#FAF7F2] transition-colors hover:bg-[#294E48]"
                  >
                    {onboardingCompleted ? 'Dashboard' : 'Atur Ritme'}
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="inline-flex h-9 items-center justify-center rounded-full border border-[#DCE8E4] bg-white px-3 text-[12.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
                    >
                      Masuk
                    </Link>
                    <Link
                      to="/signup"
                      className="inline-flex h-9 items-center justify-center rounded-full bg-[#356059] px-3.5 text-[12.5px] font-semibold text-[#FAF7F2] transition-colors hover:bg-[#294E48]"
                    >
                      Daftar
                    </Link>
                  </>
                )
              ) : (
                <button
                  type="button"
                  aria-label="Buka menu navigasi"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-[13px] border border-[#D8E7E1] bg-white text-[#111817]"
                >
                  <DuotoneMenuIcon open={menuOpen} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {!scrolled && menuOpen && (
        <div className="pointer-events-auto mx-auto max-w-[1440px] px-4 sm:px-8">
          <nav
            aria-label="Navigasi seluler"
            className="mt-1 rounded-[18px] border border-[#D8E7E1] bg-white p-4 shadow-md lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[10px] px-2 text-[14px] font-semibold text-[#111817] hover:bg-[#F7FAF9]"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex items-center gap-2.5 border-t border-[#EDF3F1] pt-3">
                {user ? (
                  <Link
                    to={primaryCtaTo}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#356059] text-[13.5px] font-semibold text-[#FAF7F2]"
                  >
                    Buka Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-[#D4E4DE] text-[13.5px] font-semibold text-[#111817]"
                    >
                      Masuk
                    </Link>
                    <Link
                      to="/signup"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#356059] text-[13.5px] font-semibold text-[#FAF7F2]"
                    >
                      Mulai Sekarang
                    </Link>
                  </>
                )}
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

export function HeroSection() {
  const { user, onboardingCompleted } = useAuth();
  const primaryCtaTo = user ? (onboardingCompleted ? '/dashboard' : '/onboarding') : '/signup';

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#FFFFFF_0%,#E5EEEC_100%)]"
    >
      <div
        aria-hidden="true"
        className="uwind-ambient-drift pointer-events-none absolute left-[46%] top-[90px] h-[340px] w-[520px] -translate-x-1/4 rounded-full bg-[radial-gradient(circle,rgba(229,179,92,0.22)_0%,rgba(229,179,92,0)_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[108px] bg-[linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.88)_68%,#FFFFFF_100%)]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-[60px]">
        <div className="relative mx-auto flex max-w-[1160px] flex-col items-center pt-10 text-center sm:pt-14">
          <h1
            id="hero-heading"
            className="uwind-enter max-w-[780px] text-[36px] font-extrabold leading-[1.12] tracking-[-0.025em] text-[#09090B] sm:text-[52px] lg:text-[length:var(--uwind-landing-h1-size)]"
            style={{ animationDelay: '40ms' }}
          >
            Tumpahin Isi Kepala,
            <br />
            Beresin Hari Pelan-Pelan
          </h1>

          <p
            className="uwind-enter mt-5 max-w-[560px] text-[14.5px] leading-[23px] text-[#3E524E] sm:text-[16px] sm:leading-[26px]"
            style={{ animationDelay: '140ms' }}
          >
            Cerita dulu apa adanya lewat teks atau suara. Piko bantu pilah jadi langkah kecil yang
            pas sama energimu, lengkap sama jeda rehat.
          </p>

          <div
            className="uwind-enter relative mt-7 flex w-full items-center justify-center"
            style={{ animationDelay: '220ms' }}
          >
            <div className="uwind-float-left hidden items-start gap-3 rounded-[18px] border border-[#CFE2DC] bg-white p-3.5 text-left shadow-[0_14px_28px_-6px_rgba(26,53,49,0.09)] transition-shadow duration-300 hover:shadow-[0_20px_40px_-6px_rgba(26,53,49,0.14)] lg:absolute lg:left-2 lg:flex xl:left-6">
              <img
                src={stickerRehat}
                alt=""
                width={44}
                height={44}
                decoding="async"
                className="h-11 w-11 shrink-0 object-contain"
              />
              <div>
                <span className="inline-flex rounded-full bg-[#E4F2F7] px-2.5 py-0.5 text-[10px] font-bold text-[#1B576C]">
                  Rehat Fisik
                </span>
                <p className="mt-1 text-[13.5px] font-bold leading-[17px] text-[#111817]">
                  Stretch 3 Menit
                </p>
                <p className="mt-1 font-uwind-mono text-[10.5px] text-[#5E6E6B]">
                  Bahu &amp; leher rileks · 03:00
                </p>
                <div className="mt-2 h-1.5 w-[124px] overflow-hidden rounded-full bg-[#E6EFEC]">
                  <div className="uwind-progress-sweep h-full w-full rounded-full bg-[#356059]" />
                </div>
              </div>
            </div>

            <Link
              to={primaryCtaTo}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#356059] px-7 text-[14px] font-semibold text-[#FAF7F2] shadow-[0_8px_20px_rgba(53,96,89,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#294E48] hover:shadow-[0_14px_28px_rgba(53,96,89,0.28)]"
            >
              <span>Mulai Cerita</span>
              <span
                aria-hidden="true"
                className="inline-block transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              >
                &#8599;
              </span>
            </Link>

            <div className="uwind-float-right hidden flex-col rounded-[18px] border border-[#CFE2DC] bg-white p-3.5 text-left shadow-[0_14px_28px_-6px_rgba(26,53,49,0.09)] transition-shadow duration-300 hover:shadow-[0_20px_40px_-6px_rgba(26,53,49,0.14)] lg:absolute lg:right-2 lg:flex xl:right-6">
              <div className="flex items-center gap-2.5">
                <img
                  src={stickerGauge}
                  alt=""
                  width={44}
                  height={44}
                  decoding="async"
                  className="h-11 w-11 shrink-0 object-contain"
                />
                <div>
                  <span className="inline-flex rounded-full bg-[#FBF2E0] px-2.5 py-0.5 text-[10px] font-bold text-[#6B4812]">
                    Beban Mental
                  </span>
                  <p className="mt-1 text-[14px] font-bold leading-[18px] text-[#111817]">
                    Ringan · 2/5
                  </p>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                <span className="h-1.5 rounded-full bg-[#84B597]" />
                <span className="h-1.5 rounded-full bg-[#356059]" />
                <span className="h-1.5 rounded-full bg-[#E6EFEC]" />
                <span className="h-1.5 rounded-full bg-[#E6EFEC]" />
                <span className="h-1.5 rounded-full bg-[#E6EFEC]" />
              </div>
              <p className="mt-2 text-[11px] text-[#5E6E6B]">Ritme hari ini masih aman</p>
            </div>
          </div>
        </div>

        <div
          className="uwind-enter relative mx-auto mt-10 max-w-[1040px] pb-14 sm:mt-12 sm:pb-20"
          style={{ animationDelay: '320ms' }}
        >
          <img
            src={heroDashboardPreview}
            srcSet={`${heroDashboardPreviewSm} 760w, ${heroDashboardPreview} 1280w`}
            sizes="(max-width: 768px) 100vw, 1040px"
            width={1280}
            height={877}
            fetchPriority="high"
            decoding="sync"
            alt="Pratinjau ruang curhat dan rencana harian Uwind"
            className="block aspect-[1280/877] h-auto w-full transition-transform duration-700 hover:scale-[1.008]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 bottom-0 z-10 h-24 bg-[linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.92)_72%,#FFFFFF_100%)]"
          />

          <img
            src={pikoHeroPeek}
            alt="Piko menyapa dari sudut pratinjau"
            width={154}
            height={154}
            decoding="async"
            className="uwind-piko-bob pointer-events-none absolute -bottom-2 -right-3 z-20 hidden h-[132px] w-[132px] object-contain sm:block lg:-right-8 lg:h-[154px] lg:w-[154px]"
          />
        </div>
      </div>
    </section>
  );
}
