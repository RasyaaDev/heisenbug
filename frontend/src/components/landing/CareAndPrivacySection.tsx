import { DuotoneCheckIcon } from './LandingIcons';

const iconKalenderSun = '/landing/icons/icon-kalender-sun.png';
const pikoCareHug = '/landing/mascots/piko-care-hug.png';
const pikoInsight = '/landing/mascots/piko-insight.png';
const pikoKalender = '/landing/mascots/piko-kalender.png';
const pikoPrivacy = '/landing/mascots/piko-privacy.png';
const pikoTutupHari = '/landing/mascots/piko-tutup-hari.png';

const RHYTHM_ITEMS = [
  {
    title: 'Kalender Minggu & Bulan',
    body: 'Atur jadwal kerja dan jeda dalam satu garis waktu.',
    image: pikoKalender,
  },
  {
    title: 'Ritual Tutup Hari',
    body: 'Tandai yang sudah cukup hari ini, sisanya geser besok.',
    image: pikoTutupHari,
  },
  {
    title: 'Insight Mingguan',
    body: 'Kenali pola beban berat sebelum burnout datang.',
    image: pikoInsight,
  },
];

const PRIVACY_PROMISES = [
  'Tidak dipakai untuk iklan atau profil pengguna',
  'Terisolasi penuh dari akun dan layanan Care',
  'Bisa dikunci dengan PIN lokal di perangkatmu',
  'Ekspor catatan atau hapus permanen kapan saja',
];

export function CareAndPrivacySection() {
  return (
    <section id="care-privasi" className="bg-white py-5 lg:pb-11 lg:pt-4">
      <div className="mx-auto max-w-[1440px] px-5 lg:px-[120px]">
        <div className="mb-8 hidden grid-cols-[minmax(0,308px)_1fr] items-stretch rounded-[24px] border border-[#E1ECE8] bg-[#F7FAF9] px-8 py-6 lg:grid">
          <div className="flex flex-col justify-center pr-6">
            <img src={iconKalenderSun} alt="" aria-hidden="true" className="h-[54px] w-[54px] object-contain" />
            <h3 className="mt-3 text-[22px] font-bold leading-[30px] tracking-[-0.01em] text-[#111817]">
              Jaga ritme mingguan tanpa tebak-tebakan.
            </h3>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#DDE7E4] border-l border-[#DDE7E4]">
            {RHYTHM_ITEMS.map((item) => (
              <div key={item.title} className="flex flex-col px-5 py-1">
                <img src={item.image} alt={item.title} className="h-[82px] w-[82px] object-contain" />
                <p className="mt-2.5 text-[16px] font-bold leading-[22px] text-[#111817]">
                  {item.title}
                </p>
                <p className="mt-1.5 text-[13px] leading-[20px] text-[#566562]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,636fr)_minmax(0,540fr)] lg:gap-6">
          <article className="relative flex flex-col justify-between overflow-hidden rounded-[22px] border border-[#C6DFDD] bg-[linear-gradient(135deg,#D9ECEA_0%,#E7F3F2_50%,#F4FAF9_100%)] p-5 lg:min-h-[388px] lg:rounded-[28px] lg:p-8">
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="max-w-[224px] lg:max-w-[386px]">
                <span className="inline-flex h-7 items-center rounded-full bg-[#2B5B5E] px-3.5 text-[11px] font-semibold text-white lg:h-[30px] lg:text-[12px]">
                  Kanal Psikolog (Care)
                </span>
                <h3 className="mt-3.5 text-[20px] font-bold leading-[26px] tracking-[-0.012em] text-[#111817] lg:mt-4 lg:text-[28px] lg:leading-[36px]">
                  Butuh teman bicara profesional?
                </h3>
              </div>
              <img
                src={pikoCareHug}
                alt="Piko Care"
                className="h-[86px] w-[86px] shrink-0 object-contain lg:hidden"
              />
            </div>

            <p className="relative z-10 mt-3 text-[14px] leading-[21px] text-[#254A4D] lg:mt-2.5 lg:max-w-[386px] lg:text-[15px] lg:leading-[24px]">
              <span className="lg:hidden">
                Terhubung dengan psikolog berizin SIPP. Curhat harianmu tetap terpisah penuh.
              </span>
              <span className="hidden lg:inline">
                Pilih jadwal sesi online bersama psikolog klinis berizin SIPP. Catatan curhat
                harianmu tetap terpisah penuh kecuali kamu sendiri yang memilih membagikan ringkasan
                tren.
              </span>
            </p>

            <img
              src={pikoCareHug}
              alt="Piko Care"
              className="pointer-events-none absolute right-4 top-[98px] hidden h-[184px] w-[184px] object-contain lg:block"
            />

            <div className="relative z-10 mt-6 rounded-[12px] bg-[#FBECE8] px-3.5 py-3 text-center text-[12px] font-bold leading-[19px] text-[#7D3022] lg:mt-12 lg:py-3 lg:text-[13px] lg:leading-[20px]">
              <span className="lg:hidden">
                Bukan layanan darurat 24 jam.
                <br />
                Darurat Jiwa: 119 ext. 8 · Umum: 112
              </span>
              <span className="hidden lg:inline">
                Bukan layanan darurat 24 jam &nbsp;·&nbsp; Darurat Jiwa: 119 ext. 8 &nbsp;·&nbsp;
                Umum: 112
              </span>
            </div>
          </article>

          <article
            id="privasi"
            className="relative flex flex-col justify-between overflow-hidden rounded-[22px] border border-[#DCE8E4] bg-white p-5 lg:min-h-[388px] lg:rounded-[28px] lg:p-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex h-7 items-center rounded-full bg-[#E5F2EC] px-3.5 text-[11px] font-semibold text-[#234A42] lg:h-[30px] lg:text-[12px]">
                  4 Janji Privasi
                </span>
                <h3 className="mt-3.5 text-[20px] font-bold leading-[26px] tracking-[-0.012em] text-[#111817] lg:mt-4 lg:max-w-[340px] lg:text-[26px] lg:leading-[34px]">
                  <span className="lg:hidden">Curhatmu milikmu.</span>
                  <span className="hidden lg:inline">Curhatmu sepenuhnya milikmu.</span>
                </h3>
              </div>
              <img
                src={pikoPrivacy}
                alt="Piko privasi"
                className="-mr-1 -mt-1.5 h-[74px] w-[74px] shrink-0 object-contain lg:-mt-3 lg:h-[104px] lg:w-[104px]"
              />
            </div>

            <ul className="mt-5 flex flex-col gap-3.5 lg:mt-6 lg:gap-[18px]">
              {PRIVACY_PROMISES.map((promise) => (
                <li key={promise} className="flex items-center gap-2.5 lg:gap-3.5">
                  <span className="lg:hidden">
                    <DuotoneCheckIcon size="sm" />
                  </span>
                  <span className="hidden lg:inline-flex">
                    <DuotoneCheckIcon size="md" />
                  </span>
                  <span className="text-[13px] font-medium leading-[18px] text-[#253835] lg:text-[15px] lg:leading-[22px]">
                    {promise}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
