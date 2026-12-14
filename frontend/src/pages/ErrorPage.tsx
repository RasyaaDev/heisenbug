import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UwindBrandLockup } from '../components/landing/LandingIcons';
import { useAuth } from '../context/AuthContext';
import { checkReadiness } from '../lib/api';

const pikoErrorHero = '/public-pages/mascots/piko-error-404.webp';

export function ErrorPage() {
  const { user } = useAuth();
  const [reconnecting, setReconnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'ok' | 'failed'>('idle');

  const homeTarget = user ? '/dashboard' : '/';
  const rehatTarget = user ? '/rehat' : '/login';

  async function handleReconnect() {
    setReconnecting(true);
    setConnectionStatus('idle');
    try {
      await checkReadiness();
      setConnectionStatus('ok');
    } catch {
      setConnectionStatus('failed');
    } finally {
      setReconnecting(false);
    }
  }

  return (
    <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
      <header className="border-b border-[#E5EEEC] bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" aria-label="Beranda Uwind">
            <UwindBrandLockup />
          </Link>
          <p className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#2F5952]">
            HALAMAN SISTEM &amp; PEMULIHAN JARINGAN
          </p>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 py-10 sm:px-8 sm:py-12">
        <section
          className="relative overflow-hidden rounded-[24px] px-6 py-10 sm:px-12 sm:py-12"
          style={{
            background:
              'linear-gradient(125deg, #EEF6F2 0%, #DFEFE9 55%, #CAE3DA 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-16 h-[280px] w-[360px] rounded-full bg-[#B5DBD0] opacity-50 blur-[70px]"
          />

          <div className="uwind-enter relative z-10 flex flex-col items-center gap-8 md:flex-row md:items-center md:gap-10">
            <img
              src={pikoErrorHero}
              alt="Piko menemani saat halaman tidak ditemukan"
              className="uwind-piko-bob h-[180px] w-[180px] shrink-0 object-contain sm:h-[212px] sm:w-[212px]"
            />

            <div className="text-center md:text-left">
              <span className="inline-flex h-7 items-center rounded-full bg-white/90 px-3.5 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#2F5952]">
                HTTP 404 · HALAMAN TIDAK DITEMUKAN
              </span>

              <h1 className="mt-3.5 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[34px]">
                Sepertinya kamu nyasar dari jalur tenangmu.
              </h1>

              <p className="mt-2.5 text-[15px] leading-[23px] text-[#4E605C]">
                Tautan yang kamu buka sudah pindah atau belum tersedia. Rencana harianmu tetap aman.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
                <Link
                  to={homeTarget}
                  className="inline-flex h-11 items-center gap-2 rounded-[12px] bg-[#2F5952] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
                >
                  <span aria-hidden="true">&larr;</span>
                  <span>Kembali ke Hari Ini</span>
                </Link>

                <Link
                  to={rehatTarget}
                  className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#D4E4DE] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F7FAF9]"
                >
                  Buka Ruang Rehat
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="flex flex-col justify-between rounded-[22px] border border-[#E5EEEC] bg-white p-6 sm:p-7">
            <div>
              <span className="inline-flex h-6 items-center rounded-full bg-[#FBF2DE] px-3 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#7A5216]">
                STATUS OFFLINE · TANPA INTERNET
              </span>

              <h2 className="mt-3.5 text-[20px] font-bold leading-[27px] text-[#111817]">
                Koneksi terputus sementara
              </h2>

              <p className="mt-2 text-[14px] leading-[22px] text-[#566562]">
                Curhat atau perubahan tugas tetap disimpan aman di browser dan otomatis tersinkron
                saat internet kembali.
              </p>

              {connectionStatus === 'ok' && (
                <p className="mt-3 rounded-[10px] bg-[#E8F3EE] px-3.5 py-2 text-[12.5px] font-semibold text-[#234A42]">
                  Koneksi kembali terhubung ke server Uwind! Kamu bisa lanjut beraktivitas.
                </p>
              )}
              {connectionStatus === 'failed' && (
                <p className="mt-3 rounded-[10px] bg-[#FBECE8] px-3.5 py-2 text-[12.5px] font-semibold text-[#8E3522]">
                  Server belum merespons saat ini. Periksa koneksi internetmu lalu coba sebentar lagi.
                </p>
              )}
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled={reconnecting}
                onClick={() => void handleReconnect()}
                className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#D6E4E0] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F9F8] disabled:opacity-55"
              >
                {reconnecting ? 'Menyambungkan...' : 'Coba Sambungkan Ulang'}
              </button>
            </div>
          </section>

          <section className="flex flex-col justify-between rounded-[22px] border border-[#E5EEEC] bg-white p-6 sm:p-7">
            <div>
              <span className="inline-flex h-6 items-center rounded-full bg-[#FBECE8] px-3 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8E3522]">
                HTTP 500 · GANGGUAN SERVER SEMENTARA
              </span>

              <h2 className="mt-3.5 text-[20px] font-bold leading-[27px] text-[#111817]">
                Ada kendala teknis di server kami
              </h2>

              <p className="mt-2 text-[14px] leading-[22px] text-[#566562]">
                Tenang, data akunmu tidak hilang. Muat ulang halaman dalam beberapa detik atau
                hubungi dukungan kami.
              </p>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#D6E4E0] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F9F8]"
              >
                Muat Ulang Halaman
              </button>
            </div>
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#F5F8F7] px-5 py-3.5 text-[13px]">
          <span className="font-medium text-[#566562]">Butuh bantuan mendesak di Indonesia?</span>
          <span className="font-uwind-mono text-[12px] font-bold text-[#8E3522]">
            Darurat jiwa: 119 ext. 8 · Darurat umum: 112
          </span>
        </footer>
      </main>
    </div>
  );
}
