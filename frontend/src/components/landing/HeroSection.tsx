import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  AppRailIcon,
  DuotoneCheckIcon,
  DuotoneMenuIcon,
  DuotoneShieldIcon,
  MentalLoadBar,
  UwindBrandLockup,
} from './LandingIcons';

const uwindMark = '/brand/uwind-mark.png';
const pikoCurhat = '/landing/mascots/piko-curhat.png';
const pikoSmile = '/landing/mascots/piko-smile.png';
const pikoStretch = '/landing/mascots/piko-stretch.png';
const pikoWave = '/landing/mascots/piko-wave.png';
const stickerGauge = '/landing/stickers/sticker-gauge.png';
const stickerRehat = '/landing/stickers/sticker-rehat.png';

interface SampleTask {
  id: string;
  title: string;
  mobileTitle: string;
  level: 1 | 2 | 3;
  desktopTag: string;
  mobileTag: string;
  tagBg: string;
  tagInk: string;
}

const INITIAL_TASKS: SampleTask[] = [
  {
    id: 't1',
    title: 'Rapikan 3 slide inti presentasi tim',
    mobileTitle: 'Rapikan 3 slide presentasi',
    level: 3,
    desktopTag: 'Sedang 3/5 · 25m',
    mobileTag: 'Sedang 3/5',
    tagBg: '#FBF2E0',
    tagInk: '#6B4812',
  },
  {
    id: 't2',
    title: 'Catat poin penting buat rapat sore',
    mobileTitle: 'Catat poin rapat sore',
    level: 2,
    desktopTag: 'Ringan 2/5 · 15m',
    mobileTag: 'Ringan 2/5',
    tagBg: '#E5F2EC',
    tagInk: '#234A42',
  },
  {
    id: 't3',
    title: 'Cicil revisi bagian pembuka laporan',
    mobileTitle: 'Cicil revisi pembuka',
    level: 1,
    desktopTag: 'Ringan 1/5 · 20m',
    mobileTag: 'Ringan 1/5',
    tagBg: '#E5F2EC',
    tagInk: '#234A42',
  },
];

const NAV_LINKS = [
  { label: 'Isi Uwind', href: '#isi-uwind' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
  { label: 'Fokus & Rehat', href: '#fokus-rehat' },
  { label: 'Care & Privasi', href: '#care-privasi' },
];

export function HeroSection() {
  const navigate = useNavigate();
  const { user, onboardingCompleted, enterDemoMode, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>({ t1: true });
  const primaryCtaTo = user ? (onboardingCompleted ? '/dashboard' : '/onboarding') : '/signup';
  const authCtaLabel = onboardingCompleted ? 'Buka Dashboard' : 'Atur Ritme';

  function handleEnterDemo() {
    setMenuOpen(false);
    enterDemoMode();
    navigate('/dashboard');
  }

  function toggleTask(id: string) {
    setDoneIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section className="relative overflow-hidden border-b border-[#DCEAE4] bg-[linear-gradient(180deg,#D6EBE3_0%,#EAF5F0_52%,#F9FBFA_100%)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[140px] right-[-100px] h-[520px] w-[560px] rounded-full bg-[#C3E2D8] opacity-65 blur-[90px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[-120px] top-[420px] hidden h-[440px] w-[480px] rounded-full bg-[#CFE8DF] opacity-55 blur-[90px] lg:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[90px] hidden h-[240px] w-[340px] -translate-x-1/2 rounded-full bg-[#FBF1D9] opacity-45 blur-[80px] lg:block"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 pt-4 lg:px-[120px] lg:pt-[26px]">
        <header className="relative rounded-[16px] border border-[#D6E6E0] bg-white px-3.5 py-[7px] shadow-[0_6px_20px_rgba(17,24,23,0.05)] lg:h-[68px] lg:rounded-[20px] lg:px-6 lg:py-0">
          <div className="flex h-[44px] items-center justify-between lg:h-full">
            <Link to="/" aria-label="Beranda Uwind">
              <UwindBrandLockup />
            </Link>

            <nav aria-label="Navigasi utama" className="hidden items-center gap-10 lg:flex">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-[14px] font-medium leading-[20px] text-[#1D2E2B] transition-colors hover:text-[#356059]"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="hidden items-center gap-3 lg:flex">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#F2F7F5] px-4 text-[14px] font-semibold leading-[19px] text-[#111817] transition-colors hover:bg-[#E4F0EC]"
                  >
                    Keluar
                  </button>
                  <Link
                    to={primaryCtaTo}
                    className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[linear-gradient(135deg,#274D47_0%,#345F58_50%,#407369_100%)] px-5 text-[14px] font-bold leading-[19px] text-white shadow-[0_10px_22px_rgba(35,71,65,0.22)] transition-opacity hover:opacity-95"
                  >
                    {authCtaLabel}
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleEnterDemo}
                    className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] px-4 text-[14px] font-semibold leading-[19px] text-[#234A42] transition-colors hover:bg-[#E1EFE8]"
                  >
                    Coba Demo
                  </button>
                  <Link
                    to="/login"
                    className="inline-flex h-11 w-[88px] items-center justify-center rounded-[12px] bg-[#F2F7F5] text-[14px] font-semibold leading-[19px] text-[#111817] transition-colors hover:bg-[#E4F0EC]"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/signup"
                    className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[linear-gradient(135deg,#274D47_0%,#345F58_50%,#407369_100%)] px-5 text-[14px] font-bold leading-[19px] text-white shadow-[0_10px_22px_rgba(35,71,65,0.22)] transition-opacity hover:opacity-95"
                  >
                    Mulai Curhat Gratis
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              {user ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex h-11 w-[82px] items-center justify-center rounded-[11px] bg-[#F2F7F5] text-[13px] font-semibold leading-[17px] text-[#111817]"
                >
                  Keluar
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex h-11 w-[82px] items-center justify-center rounded-[11px] bg-[#F2F7F5] text-[13px] font-semibold leading-[17px] text-[#111817]"
                >
                  Masuk
                </Link>
              )}
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex"
              >
                <DuotoneMenuIcon open={menuOpen} />
              </button>
            </div>
          </div>

          {menuOpen && (
            <div className="mt-3 flex flex-col gap-2 border-t border-[#E6EFEC] pb-2 pt-3 lg:hidden">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-[10px] px-3 py-2.5 text-[14px] font-medium text-[#1D2E2B] hover:bg-[#F2F7F5]"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to={primaryCtaTo}
                onClick={() => setMenuOpen(false)}
                className="mt-1 inline-flex h-11 items-center justify-center rounded-[12px] bg-[#356059] text-[14px] font-bold text-white"
              >
                {user ? authCtaLabel : 'Mulai Curhat Gratis'}
              </Link>
              {!user && (
                <button
                  type="button"
                  onClick={handleEnterDemo}
                  className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#CBE0D8] bg-[#EFF5F1] text-[14px] font-semibold text-[#234A42]"
                >
                  Coba Akun Demo
                </button>
              )}
            </div>
          )}
        </header>

        <div className="relative pt-6 text-center lg:pt-[54px]">
          <div className="hidden lg:block">
            <h1 className="mx-auto flex flex-col items-center gap-3 font-manrope text-[52px] font-bold leading-[64px] tracking-[-0.025em] text-[#111817] xl:text-[56px] xl:leading-[68px]">
              <span className="inline-flex flex-wrap items-center justify-center gap-4">
                <span>Tumpahin</span>
                <span className="inline-flex h-[62px] rotate-[2.2deg] items-center gap-2.5 rounded-full border border-[#356059] bg-white pl-[6px] pr-5 shadow-[0_6px_14px_rgba(35,71,65,0.14)]">
                  <span className="inline-flex h-[50px] w-[50px] items-center justify-center rounded-full bg-[#FBF2E0]">
                    <img src={pikoWave} alt="Piko" className="h-12 w-12 object-contain" />
                  </span>
                  <span className="text-[20px] font-bold leading-[26px] tracking-[-0.01em] text-[#356059]">
                    Piko
                  </span>
                </span>
                <span>Isi Kepala,</span>
              </span>

              <span className="inline-flex flex-wrap items-center justify-center gap-5">
                <span className="relative inline-block -rotate-[2.4deg]">
                  <span
                    aria-hidden="true"
                    className="absolute left-[3px] top-[7px] h-full w-full rounded-[16px] bg-[#1A3531]"
                  />
                  <span className="relative flex h-[66px] w-[264px] items-center gap-2.5 rounded-[16px] border border-[#1A3531] bg-white px-3 text-left">
                    <DuotoneCheckIcon size="lg" />
                    <span className="flex flex-col gap-1">
                      <span className="text-[15px] font-bold leading-[20px] tracking-normal text-[#111817]">
                        3 Tugas Utama
                      </span>
                      <span className="flex items-center gap-2">
                        <MentalLoadBar level={2} size="xs" />
                        <span className="text-[11px] font-medium leading-[16px] tracking-normal text-[#566562]">
                          Ringan · Hari Ini
                        </span>
                      </span>
                    </span>
                  </span>
                </span>

                <span>Beresin Hari</span>

                <span className="relative inline-block text-[#356059]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-[-4px] bottom-[4px] h-[14px] rounded-full bg-[#F2D08B]/85"
                  />
                  <span className="relative">Pelan-Pelan.</span>
                </span>
              </span>
            </h1>
          </div>

          <div className="flex flex-col items-center lg:hidden">
            <h1 className="font-manrope text-[32px] font-bold leading-[40px] tracking-[-0.018em] text-[#111817]">
              Tumpahin Isi Kepala,
            </h1>

            <div className="my-3.5 inline-flex h-[46px] -rotate-[1.8deg] items-center gap-2 rounded-[14px] border border-[#1A3531] bg-white pl-2 pr-4 shadow-[2px_4px_0_rgba(26,53,49,0.14)]">
              <img src={pikoWave} alt="Piko" className="h-9 w-9 object-contain" />
              <span className="text-[14px] font-bold leading-[18px] text-[#356059]">
                3 Tugas Utama · Ringan
              </span>
            </div>

            <p className="font-manrope text-[30px] font-bold leading-[38px] tracking-[-0.016em] text-[#111817]">
              Beresin Hari
            </p>
            <p className="relative inline-block font-manrope text-[30px] font-bold leading-[38px] tracking-[-0.016em] text-[#356059]">
              <span
                aria-hidden="true"
                className="absolute inset-x-[-6px] bottom-[3px] h-[10px] rounded-full bg-[#F2D08B]/85"
              />
              <span className="relative">Pelan-Pelan.</span>
            </p>
          </div>

          <p className="mx-auto mt-3.5 max-w-[342px] text-[15px] font-normal leading-[23px] text-[#3E524E] lg:mt-[22px] lg:max-w-[680px] lg:text-[18px] lg:leading-[28px]">
            <span className="lg:hidden">
              Cerita dulu apa adanya lewat teks atau suara. Piko bantu pilah jadi langkah kecil yang
              pas sama energimu.
            </span>
            <span className="hidden lg:inline">
              Cerita dulu apa adanya lewat teks atau suara. Piko bantu pilah jadi langkah kecil yang
              pas sama energimu, lengkap sama jeda rehat.
            </span>
          </p>

          <div className="mx-auto mt-5 flex max-w-[350px] flex-col gap-3 sm:max-w-none sm:flex-row sm:items-center sm:justify-center sm:gap-4 lg:mt-6">
            <Link
              to={primaryCtaTo}
              className="inline-flex h-12 w-full items-center justify-center rounded-[13px] bg-[linear-gradient(135deg,#274D47_0%,#345F58_50%,#407369_100%)] px-7 text-[15px] font-bold leading-[20px] text-white shadow-[0_10px_22px_rgba(35,71,65,0.22)] transition-opacity hover:opacity-95 sm:h-[52px] sm:w-[216px] sm:rounded-[14px]"
            >
              Mulai Curhat Gratis
            </Link>
            {!user && (
              <button
                type="button"
                onClick={handleEnterDemo}
                className="inline-flex h-[46px] w-full items-center justify-center rounded-[13px] border border-[#CBE0D8] bg-[#EFF5F1] px-6 text-[14px] font-bold leading-[19px] text-[#234A42] transition-colors hover:bg-[#E1EFE8] sm:h-[52px] sm:w-auto sm:rounded-[14px] sm:text-[15px]"
              >
                Coba Akun Demo
              </button>
            )}
            <a
              href="#cara-kerja"
              className="inline-flex h-[46px] w-full items-center justify-center rounded-[13px] border border-[#356059] bg-white px-6 text-[14px] font-semibold leading-[19px] text-[#111817] transition-colors hover:bg-[#F7FAF9] sm:h-[52px] sm:w-[180px] sm:rounded-[14px] sm:text-[15px]"
            >
              Lihat Cara Kerja
            </a>
          </div>

          <div className="mt-3.5 flex items-center justify-center gap-2 text-[12px] font-medium leading-[18px] text-[#3B504C] lg:mt-4 lg:text-[13px]">
            <span className="hidden lg:inline-flex">
              <DuotoneShieldIcon />
            </span>
            <span className="lg:hidden">Gratis dicoba · Kunci PIN lokal · Tanpa iklan</span>
            <span className="hidden lg:inline">
              Gratis dicoba &nbsp;·&nbsp; Curhat terkunci PIN lokal &nbsp;·&nbsp; Tanpa iklan
            </span>
          </div>
        </div>

        <div className="relative mt-5 lg:mt-10">
          <div className="pointer-events-none absolute -left-[83px] -top-[162px] z-20 hidden w-[214px] -rotate-[5deg] rounded-[18px] border border-[#CFE2DC] bg-white p-3.5 shadow-[0_14px_28px_rgba(26,53,49,0.09)] xl:block">
            <div className="flex items-start gap-2.5">
              <img src={stickerRehat} alt="" aria-hidden="true" className="h-11 w-11 shrink-0 object-contain" />
              <div className="min-w-0">
                <span className="inline-flex h-[22px] items-center rounded-full bg-[#E4F3F7] px-2.5 text-[11px] font-semibold text-[#1B4F61]">
                  Rehat Fisik
                </span>
                <p className="mt-1 text-[14px] font-bold leading-[18px] text-[#111817]">
                  Stretch 3 Menit
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-[16px] text-[#566562]">Bahu &amp; leher rileks · 03:00</p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5EEEC]">
              <div className="h-full w-[65%] rounded-full bg-[#2C6E84]" />
            </div>
          </div>

          <div className="pointer-events-none absolute -right-[86px] -top-[190px] z-20 hidden w-[216px] rotate-[4.5deg] rounded-[18px] border border-[#CFE2DC] bg-white p-3.5 shadow-[0_14px_28px_rgba(26,53,49,0.09)] xl:block">
            <div className="flex items-start gap-2.5">
              <img src={stickerGauge} alt="" aria-hidden="true" className="h-[46px] w-[46px] shrink-0 object-contain" />
              <div className="min-w-0">
                <span className="inline-flex h-[22px] items-center rounded-full bg-[#FBF2E0] px-2.5 text-[11px] font-semibold text-[#6B4812]">
                  Beban Mental
                </span>
                <p className="mt-1 text-[15px] font-bold leading-[20px] text-[#111817]">
                  Ringan · 2/5
                </p>
              </div>
            </div>
            <div className="mt-3">
              <MentalLoadBar level={2} size="md" />
            </div>
            <p className="mt-2.5 text-[12px] leading-[16px] text-[#566562]">
              Ritme hari ini masih aman
            </p>
          </div>

          <div className="mx-auto max-w-[1160px] rounded-t-[24px] border border-b-0 border-[#C9DFD8] bg-white shadow-[0_14px_28px_rgba(17,38,34,0.12)] lg:rounded-t-[28px] lg:shadow-[0_22px_48px_rgba(17,38,34,0.14)]">
            <div className="p-4 lg:hidden">
              <div className="flex items-center gap-3">
                <img src={pikoSmile} alt="Piko" className="h-12 w-12 shrink-0 object-contain" />
                <div>
                  <p className="text-[16px] font-bold leading-[22px] text-[#111817]">
                    Pagi yang santai, Raka.
                  </p>
                  <p className="text-[12px] leading-[18px] text-[#566562]">3 tugas utama hari ini</p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5">
                {INITIAL_TASKS.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-[14px] border border-[#E3ECE9] bg-[#F9FCFB] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold leading-[20px] text-[#111817]">
                        {task.mobileTitle}
                      </p>
                      <div className="mt-2">
                        <MentalLoadBar level={task.level} size="xs" />
                      </div>
                    </div>
                    <span
                      className="inline-flex h-[26px] shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold"
                      style={{ backgroundColor: task.tagBg, color: task.tagInk }}
                    >
                      {task.mobileTag}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden lg:block">
              <div className="flex h-[58px] items-center justify-between rounded-t-[28px] border-b border-[#E6EFEC] bg-[#FAFDFC] pl-[84px] pr-6">
                <span className="text-[13px] font-medium text-[#566562]">
                  07/12/2026 &nbsp;·&nbsp; Hari Ini
                </span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex h-7 items-center rounded-full bg-[#EFF5F1] px-3.5 text-[12px] font-semibold text-[#234A42]">
                    Ritme 09:00-17:00 WIB
                  </span>
                  <span className="inline-flex h-7 items-center rounded-full bg-[#F2F7F5] px-3.5 text-[12px] font-semibold text-[#111817]">
                    RK &nbsp;Raka Pratama
                  </span>
                </div>
              </div>

              <div className="relative grid grid-cols-[48px_256px_minmax(0,1fr)] gap-5 p-5">
                <aside className="flex flex-col items-center gap-3 rounded-[24px] border border-[#E3ECE9] bg-white py-2.5">
                  <span className="relative inline-block h-8 w-8 rounded-full bg-[#3F615C]">
                    <img
                      src={uwindMark}
                      alt="Uwind"
                      className="absolute left-[7px] top-[7px] h-[18px] w-[18px] object-contain"
                    />
                  </span>
                  <div className="mt-3 flex flex-col items-center gap-3">
                    <AppRailIcon kind="leaf" />
                    <AppRailIcon kind="clock" />
                    <AppRailIcon kind="drop" />
                    <AppRailIcon kind="calendar" />
                    <AppRailIcon kind="shield" />
                  </div>
                </aside>

                <div className="flex flex-col gap-4">
                  <div className="rounded-[20px] bg-[linear-gradient(135deg,#234640_0%,#315A54_50%,#3F7067_100%)] p-[18px] text-white">
                    <img src={pikoCurhat} alt="Piko" className="h-14 w-14 object-contain" />
                    <p className="mt-3 text-[17px] font-bold leading-[24px]">
                      Lagi penuh di kepala?
                    </p>
                    <p className="mt-1 text-[13px] leading-[20px] text-[#D5EBE4]">
                      Tumpahin dulu lewat teks atau suara, biar Piko pilah jadi langkah ringan.
                    </p>
                    <Link
                      to={primaryCtaTo}
                      className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#E5B35C] text-[13px] font-bold text-[#1E1608] shadow-[0_6px_16px_rgba(107,72,18,0.16)] transition-opacity hover:opacity-95"
                    >
                      Tulis Curhat Baru
                    </Link>
                  </div>

                  <div className="relative overflow-hidden rounded-[20px] border border-[#E3ECE9] bg-[#F7FAF9] p-4">
                    <span className="inline-flex h-6 items-center rounded-full bg-[#E4F3F7] px-3 text-[11px] font-semibold text-[#1B4F61]">
                      Jadwal Rehat Berikutnya
                    </span>
                    <p className="mt-2.5 text-[15px] font-bold leading-[22px] text-[#111817]">
                      Stretch Bahu · 15:00
                    </p>
                    <p className="mt-1 pr-14 text-[13px] leading-[19px] text-[#566562]">
                      3 menit aja biar punggung tidak kaku.
                    </p>
                    <img
                      src={pikoStretch}
                      alt="Piko stretch"
                      className="mt-1 ml-auto h-[66px] w-[66px] object-contain"
                    />
                  </div>
                </div>

                <div className="rounded-[20px] border border-[#E3ECE9] bg-white p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <img src={pikoSmile} alt="Piko" className="h-[52px] w-[52px] shrink-0 object-contain" />
                      <div>
                        <p className="text-[20px] font-bold leading-[26px] text-[#111817]">
                          Pagi yang santai, Raka.
                        </p>
                        <p className="mt-0.5 text-[13px] leading-[20px] text-[#566562]">
                          Tiga tugas utama hari ini sudah disesuaikan sama energimu.
                        </p>
                      </div>
                    </div>

                    <Link
                      to={primaryCtaTo}
                      className="inline-flex h-[42px] shrink-0 items-center justify-center rounded-[11px] bg-[linear-gradient(135deg,#274D47_0%,#345F58_50%,#407369_100%)] px-6 text-[13px] font-bold text-white shadow-[0_10px_22px_rgba(35,71,65,0.22)] transition-opacity hover:opacity-95"
                    >
                      Mulai Fokus
                    </Link>
                  </div>

                  <p className="mt-5 font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#356059]">
                    3 TUGAS UTAMA HARI INI
                  </p>

                  <div className="mt-2.5 flex flex-col gap-3">
                    {INITIAL_TASKS.map((task) => {
                      const checked = Boolean(doneIds[task.id]);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className="flex h-[72px] w-full items-center justify-between gap-4 rounded-[16px] border border-[#E3ECE9] bg-white px-[18px] text-left transition-colors hover:bg-[#FAFDFC]"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span
                              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border transition-colors ${
                                checked
                                  ? 'border-[#356059] bg-[#356059]'
                                  : 'border-[#B6C5C0] bg-white'
                              }`}
                            >
                              {checked && (
                                <svg width="13" height="10" viewBox="0 0 13 10" fill="none" aria-hidden="true">
                                  <path
                                    d="M1.5 5.2L4.8 8.3"
                                    stroke="#FFFFFF"
                                    strokeWidth="2.1"
                                    strokeLinecap="round"
                                  />
                                  <path
                                    d="M4.8 8.3L11.5 1.7"
                                    stroke="#E5B35C"
                                    strokeWidth="2.1"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[15px] font-semibold leading-[22px] text-[#111817]">
                                {task.title}
                              </p>
                              <div className="mt-1.5">
                                <MentalLoadBar level={task.level} size="sm" />
                              </div>
                            </div>
                          </div>

                          <span
                            className="inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[12px] font-semibold"
                            style={{ backgroundColor: task.tagBg, color: task.tagInk }}
                          >
                            {task.desktopTag}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 flex h-[54px] items-center gap-3 rounded-[14px] border border-[#EAF0EE] bg-[#F7FAF9] px-3.5">
                    <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[#E5F2EC] px-3 text-[11px] font-semibold text-[#234A42]">
                      Tugas Sampingan
                    </span>
                    <span className="truncate text-[13px] text-[#566562]">
                      Balas chat kelompok setelah makan siang (santai saja)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <img
            src={pikoWave}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-10 -right-[84px] z-20 hidden h-[204px] w-[204px] object-contain xl:block"
          />
        </div>
      </div>
    </section>
  );
}
