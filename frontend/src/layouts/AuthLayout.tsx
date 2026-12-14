import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const uwindMark = '/brand/uwind-mark.png';

interface AuthLayoutProps {
  showcaseHeadline: string;
  showcaseSubtitle: string;
  heroMascot: string;
  heroMascotAlt: string;
  avatarMascot: string;
  heading: string;
  subtitle: string;
  backLabel?: string;
  backTo?: string;
  backState?: Record<string, unknown>;
  children: ReactNode;
}

function BrandLockupMobile() {
  return (
    <Link
      to="/"
      aria-label="Beranda Uwind"
      className="inline-flex items-center gap-2 rounded-[12px] transition-opacity hover:opacity-85 select-none"
    >
      <span className="relative inline-block h-12 w-12 shrink-0 rounded-full bg-uwind-badge">
        <img
          src={uwindMark}
          alt=""
          aria-hidden="true"
          className="absolute left-[11px] top-[10px] h-[27px] w-[27px] object-contain"
        />
      </span>
      <span className="font-manrope text-[26px] font-bold leading-[32px] tracking-[-0.02em] text-uwind-ink">
        wind
      </span>
    </Link>
  );
}

function BrandLockupShowcase() {
  return (
    <Link
      to="/"
      aria-label="Beranda Uwind"
      className="flex w-fit items-center gap-[clamp(6px,0.9259cqh,8px)] rounded-[12px] transition-opacity hover:opacity-85 select-none"
    >
      <span className="relative inline-block h-[clamp(38px,5.5556cqh,48px)] w-[clamp(38px,5.5556cqh,48px)] shrink-0 rounded-full bg-uwind-badge">
        <img
          src={uwindMark}
          alt=""
          aria-hidden="true"
          className="absolute left-[22.9167%] top-[20.8333%] h-[56.25%] w-[56.25%] object-contain"
        />
      </span>
      <span className="font-manrope text-[clamp(21px,3.0093cqh,26px)] font-bold leading-[1.2308] tracking-[-0.02em] text-uwind-ink">
        wind
      </span>
    </Link>
  );
}

export function AuthLayout({
  showcaseHeadline,
  showcaseSubtitle,
  heroMascot,
  heroMascotAlt,
  avatarMascot,
  heading,
  subtitle,
  backLabel,
  backTo,
  backState,
  children,
}: AuthLayoutProps) {
  return (
    <div className="min-h-dvh w-full bg-white font-manrope text-uwind-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col lg:flex-row lg:items-center lg:py-[clamp(35px,calc(50dvh-432px),80px)] lg:pl-[clamp(24px,2.5vw,40px)] lg:pr-0">
        <aside className="auth-showcase relative hidden overflow-hidden rounded-[24px] bg-uwind-mint lg:flex lg:h-[min(var(--uwind-auth-showcase-max-h),calc(100dvh-70px))] lg:w-[min(720px,48vw)] lg:shrink-0 lg:flex-col">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[47.84%] top-[3.47%] h-[48.61%] w-[67.90%] rounded-full bg-uwind-glow-primary opacity-85 blur-[55px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[12.35%] top-[33.56%] h-[39.35%] w-[55.56%] rounded-full bg-uwind-glow-soft opacity-[0.78] blur-[50px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[41.67%] top-[53.24%] h-[52.08%] w-[70.99%] rounded-full bg-uwind-glow-deep opacity-[0.82] blur-[60px]"
          />

          <div className="relative z-10 flex h-full flex-col">
            <div className="pl-[clamp(24px,4.9383cqw,32px)] pt-[clamp(20px,3.7037cqh,32px)]">
              <BrandLockupShowcase />
            </div>

            <div className="mt-[clamp(28px,calc(40.3226cqh-196.387px),152px)] px-[clamp(28px,6.1728cqw,40px)]">
              <h1 className="text-[clamp(26px,3.7037cqh,32px)] font-bold leading-[1.25] tracking-[-0.02em] text-uwind-ink">
                {showcaseHeadline}
              </h1>
              <p className="mt-[clamp(8px,1.3889cqh,12px)] max-w-[91.5493%] text-[clamp(14px,1.7361cqh,15px)] font-normal leading-[1.6] text-uwind-ink-body">
                {showcaseSubtitle}
              </p>
            </div>

            <div className="flex min-h-0 flex-1 items-end justify-center pb-[clamp(24px,4.6296cqh,40px)] pt-3">
              <img
                src={heroMascot}
                alt={heroMascotAlt}
                className="h-[min(100%,52cqh)] max-h-[420px] w-auto max-w-[min(100%,64.8148cqw)] object-contain object-bottom"
              />
            </div>
          </div>
        </aside>

        <main className="flex flex-1 flex-col items-center justify-center px-6 py-8 sm:px-10 lg:py-0">
          <div className="w-full max-w-[414px]">
            <div className="mb-8 lg:hidden">
              <BrandLockupMobile />
            </div>

            {backLabel && backTo && (
              <Link
                to={backTo}
                state={backState}
                className="mb-6 flex h-[18px] w-fit items-center gap-1.5 text-[13px] font-medium leading-[18px] text-uwind-ink-muted transition-colors hover:text-uwind-ink"
              >
                {backLabel}
              </Link>
            )}

            <header className="flex items-center gap-[14px]">
              <img
                src={avatarMascot}
                alt=""
                aria-hidden="true"
                className="h-12 w-12 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-[24px] font-bold leading-[32px] tracking-[-0.01em] text-uwind-ink">
                  {heading}
                </h2>
                <p className="mt-1 text-[14px] font-normal leading-[20px] text-uwind-ink-muted">
                  {subtitle}
                </p>
              </div>
            </header>

            <div className="mt-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
