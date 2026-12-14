import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useRevealOnScroll } from './useRevealOnScroll';

const pikoCarePeek = '/landing/mascots/piko-care-peek.webp';
const pikoCareHero = '/landing/thumbs/piko-care-mini.webp';
const uwindMark = '/landing/thumbs/uwind-mark-sm.webp';

const MINI_PSIKOLOGS = [
  {
    name: 'Psikolog Mitra 1 (Contoh), M.Psi.',
    tag: 'Khusus Stres Kerja',
    tagBg: '#E4F2EC',
    tagInk: '#234A42',
    avatar: '/landing/thumbs/psikolog-1.webp',
    slot: 'Kam, 03/12 · 16:00 WIB',
  },
  {
    name: 'Psikolog Mitra 2 (Contoh), M.Psi.',
    tag: 'Khusus Burnout',
    tagBg: '#FBF0D9',
    tagInk: '#7A5216',
    avatar: '/landing/thumbs/psikolog-2.webp',
    slot: 'Jum, 04/12 · 14:00 WIB',
  },
  {
    name: 'Psikolog Mitra 3 (Contoh), M.Psi.',
    tag: 'Khusus Akademik',
    tagBg: '#E4F2F7',
    tagInk: '#1B576C',
    avatar: '/landing/thumbs/psikolog-3.webp',
    slot: 'Sab, 05/12 · 10:00 WIB',
  },
  {
    name: 'Psikolog Mitra 4 (Contoh), M.Psi.',
    tag: 'Khusus Cemas & Tidur',
    tagBg: '#FBECE8',
    tagInk: '#8A3522',
    avatar: '/landing/thumbs/psikolog-4.webp',
    slot: 'Sen, 07/12 · 19:00 WIB',
  },
];

const CARE_MESH_STYLE = {
  backgroundColor: '#E6F2F1',
  backgroundImage:
    'radial-gradient(ellipse 85% 78% at 10% 8%, rgba(208, 232, 229, 0.96) 0%, rgba(208, 232, 229, 0) 64%), radial-gradient(ellipse 80% 74% at 88% 82%, rgba(215, 236, 233, 0.85) 0%, rgba(215, 236, 233, 0) 68%), radial-gradient(ellipse 74% 68% at 14% 92%, rgba(246, 251, 250, 0.96) 0%, rgba(246, 251, 250, 0) 70%), linear-gradient(135deg, #D9ECE9 0%, #E6F2F1 50%, #F0F8F7 100%)',
};

const CARE_BANNER_STYLE = {
  backgroundColor: '#E5F3ED',
  backgroundImage:
    'radial-gradient(ellipse 68% 85% at 78% 72%, rgba(248, 236, 206, 0.65) 0%, rgba(248, 236, 206, 0) 70%), linear-gradient(115deg, #E2F2EC 0%, #EBF6F2 56%, #E5F3ED 100%)',
};

export function CareAndPrivacySection() {
  const { user } = useAuth();
  const { ref, visible } = useRevealOnScroll<HTMLElement>(0.14);
  const careTo = user ? '/care' : '/signup';

  return (
    <section id="dukungan" ref={ref} className="w-full bg-white py-20 sm:py-28">
      <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-[560px_minmax(0,1fr)] lg:gap-14 lg:px-12">
        <div data-visible={visible} className="uwind-reveal relative pt-10">
          <img
            src={pikoCarePeek}
            alt="Piko menyapa dari atas pratinjau Uwind Care"
            width={118}
            height={118}
            loading="lazy"
            decoding="async"
            className="uwind-piko-bob pointer-events-none absolute -top-2 left-4 z-20 h-[106px] w-[106px] object-contain sm:h-[118px] sm:w-[118px]"
          />

          <div
            style={CARE_MESH_STYLE}
            className="overflow-hidden rounded-[27px] border border-[#C8E1DF] pl-5 pt-6 shadow-[0_18px_48px_rgba(24,58,52,0.06)] transition-transform duration-500 hover:-translate-y-1 sm:pl-9 sm:pt-8"
          >
            <div className="overflow-hidden rounded-tl-[24px] bg-white pb-4 pl-3.5 pr-3 pt-3.5 shadow-[0_4px_18px_rgba(0,0,0,0.10)] sm:pl-4 sm:pr-4 sm:pt-4">
              <div className="flex gap-3">
                <div className="hidden flex-col items-center gap-2 sm:flex">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#356059]">
                    <img
                      src={uwindMark}
                      alt=""
                      width={16}
                      height={16}
                      loading="lazy"
                      decoding="async"
                      className="h-4 w-4 object-contain"
                    />
                  </span>
                  <div className="flex flex-col items-center gap-2 rounded-full border border-[#E5EEEC] px-1.5 py-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#CBD9D5]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#CBD9D5]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#CBD9D5]" />
                    <span className="h-5 w-5 rounded-full bg-[#E5B35C]" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div
                    style={CARE_BANNER_STYLE}
                    className="relative overflow-hidden rounded-[14px] border border-[#CBE2D9] px-4 pb-6 pt-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-bold text-[#111817]">
                          Hai Raka, yuk cari <span className="text-[#356059]">teman ngobrol.</span>
                        </p>
                        <p className="mt-0.5 text-[9.5px] text-[#4E605C]">
                          Pilih spesialisasi yang pas sama ceritamu. Jurnal curhat tetap aman.
                        </p>
                      </div>
                      <img
                        src={pikoCareHero}
                        alt=""
                        width={48}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-12 shrink-0 object-contain"
                      />
                    </div>
                  </div>

                  <div className="relative z-10 mx-2 -mt-3.5 flex items-center justify-between rounded-[10px] border border-[#CBE2D9] bg-white px-3 py-1.5 text-[9.5px] text-[#7A8A87] shadow-[0_6px_15px_-4px_rgba(24,54,51,0.08)]">
                    <span className="truncate">Cari topik keluhan atau nama psikolog...</span>
                    <span className="rounded-full bg-[#2B5B5E] px-2.5 py-0.5 font-semibold text-white">
                      Cari
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    {MINI_PSIKOLOGS.map((psy) => (
                      <div
                        key={psy.name}
                        className="rounded-[12px] border border-[#DCE8E6] bg-white p-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#BFD9CF] hover:shadow-sm"
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={psy.avatar}
                            alt=""
                            width={32}
                            height={32}
                            loading="lazy"
                            decoding="async"
                            className="h-8 w-8 shrink-0 rounded-[8px] bg-[#F2F7F5] object-contain p-0.5"
                          />
                          <div className="min-w-0">
                            <span
                              style={{ backgroundColor: psy.tagBg, color: psy.tagInk }}
                              className="inline-block rounded-full px-1.5 py-0.5 text-[8px] font-bold"
                            >
                              {psy.tag}
                            </span>
                            <p className="mt-0.5 truncate text-[9.5px] font-bold text-[#111817]">
                              {psy.name}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-[#EFF4F2] pt-1.5 text-[8.5px]">
                          <span className="font-uwind-mono text-[#4B5B58]">{psy.slot}</span>
                          <span className="rounded-[6px] bg-[#2B5B5E] px-1.5 py-0.5 font-semibold text-white">
                            Pilih Jadwal
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 rounded-[8px] bg-[#FBECE8] px-2.5 py-1.5 text-center text-[8.5px] font-semibold text-[#8E3522]">
                    Butuh bantuan darurat 24 jam? Hubungi Hotline 119 ext. 8 atau 112 · Care terjadwal
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div data-visible={visible} style={{ transitionDelay: '150ms' }} className="uwind-reveal">
          <p className="font-uwind-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#356059]">
            UWIND CARE
          </p>
          <h2 className="mt-2.5 text-[30px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#111817] sm:text-[38px]">
            Kalau Lelahnya Udah Nggak Cukup{' '}
            <span className="underline decoration-[#FFE58F] decoration-[3px] underline-offset-[6px]">
              Diberesin Sendiri
            </span>
          </h2>
          <p className="mt-4 max-w-[520px] text-[15px] leading-[25px] text-[#566562]">
            Ada kalanya kepala butuh teman cerita yang lebih ahli dari sekadar jeda 5 menit. Uwind
            Care merangkum daftar psikolog dan layanan konseling profesional yang terkurasi, sesuai
            kebutuhanmu, dan ramah di kantong mahasiswa maupun pekerja awal.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to={careTo}
              className="group inline-flex h-11 items-center gap-2 rounded-full border border-[#356059] bg-white px-6 text-[13.5px] font-semibold text-[#356059] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#F5FAF8]"
            >
              <span>Coba Sekarang</span>
              <span
                aria-hidden="true"
                className="inline-block transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              >
                &#8599;
              </span>
            </Link>
            <Link
              to="/privasi"
              className="text-[13.5px] font-semibold text-[#356059] hover:underline"
            >
              Baca Jaminan Privasi &rarr;
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
