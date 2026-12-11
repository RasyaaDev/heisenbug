import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const pikoPrivacyAvatar = '/public-pages/mascots/piko-privacy-avatar.png';

const POLICY_SECTIONS = [
  {
    title: '1. Data yang kami simpan & tujuan penggunaannya',
    body: 'Uwind hanya menyimpan profil dasar, preferensi ritme kerja/kuliah, teks atau transkrip curhat, serta rencana tugas harian agar aplikasi berfungsi sesuai kebutuhanmu.',
  },
  {
    title: '2. Isolasi total antara catatan Uwind, AI, dan Kanal Psikolog',
    body: 'Catatan curhat pribadimu tidak pernah dibuka oleh mitra psikolog secara otomatis dan tidak dijual untuk iklan. Pembagian ringkasan skor beban 7 hari bersifat opt-in sukarela.',
  },
  {
    title: '3. Kendali penuh pengguna: Kunci PIN, Ekspor, dan Hapus Permanen',
    body: 'Kamu bisa mengunci akses layar curhat dengan PIN, mengekspor seluruh arsip dalam format JSON/PDF, atau menghapus permanen akun kapan pun.',
  },
  {
    title: '4. Syarat penggunaan & batas layanan non-gawat darurat',
    body: 'Uwind adalah alat bantu refleksi dan produktivitas ramah, bukan layanan darurat medis atau krisis psikologis 24 jam. Hubungi 119 ext. 8 atau 112 dalam kondisi gawat darurat.',
  },
];

const TLDR_PROMISES = [
  '1. Isi curhat tidak dipakai untuk menargetkan iklan.',
  '2. Psikolog Care tidak bisa membaca curhat tanpa izin eksplisit.',
  '3. Bisa dikunci PIN & diekspor kapan saja.',
  '4. Hapus akun = data dihapus permanen.',
];

export function PrivacyPolicyPage() {
  const { user, onboardingCompleted } = useAuth();

  return (
    <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
      <header className="sticky top-0 z-20 border-b border-[#E5EEEC] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#566562] transition-colors hover:text-[#111817]"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Kembali ke Beranda</span>
          </Link>

          <p className="hidden font-uwind-mono text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#2F5952] md:block">
            DOKUMEN PUBLIK · PRIVASI &amp; SYARAT
          </p>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={onboardingCompleted ? '/dashboard' : '/onboarding'}
                className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
              >
                Buka Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center justify-center rounded-[11px] border border-[#DCE8E4] bg-white px-4 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F9F8]"
                >
                  Masuk
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex h-10 items-center justify-center rounded-[11px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
                >
                  Daftar Gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_352px] lg:gap-14">
          <article>
            <span className="inline-flex h-7 items-center rounded-full bg-[#EDF5F1] px-3.5 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#2F5952]">
              DOKUMEN PUBLIK · DIPERBARUI DESEMBER 2026
            </span>

            <h1 className="mt-4 text-[30px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[38px]">
              Kebijakan Privasi &amp; Syarat Layanan
            </h1>

            <div className="mt-8 flex flex-col gap-7">
              {POLICY_SECTIONS.map((sec) => (
                <section key={sec.title}>
                  <h2 className="text-[18px] font-bold leading-[25px] text-[#111817]">
                    {sec.title}
                  </h2>
                  <p className="mt-2 text-[15px] leading-[24px] text-[#566562]">{sec.body}</p>
                </section>
              ))}
            </div>
          </article>

          <aside
            className="relative overflow-hidden rounded-[24px] p-7 lg:sticky lg:top-[104px]"
            style={{
              background:
                'linear-gradient(155deg, #EEF6F2 0%, #D9ECE5 58%, #C3E0D6 100%)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#A8D5C7] opacity-45 blur-[48px]"
            />

            <div className="relative z-10 flex min-h-[364px] flex-col">
              <div className="flex justify-center">
                <img
                  src={pikoPrivacyAvatar}
                  alt="Piko menjaga privasimu"
                  className="h-14 w-14 object-contain"
                />
              </div>

              <p className="mt-5 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#2F5952]">
                INTISARI CEPAT (TL;DR)
              </p>

              <h2 className="mt-2 text-[22px] font-extrabold leading-[28px] text-[#111817]">
                Empat janji utama kami
              </h2>

              <ul className="mt-4 flex flex-col gap-3 text-[14px] leading-[21px] text-[#223531]">
                {TLDR_PROMISES.map((line) => (
                  <li key={line} className="font-medium">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
