import {
  formatSlotShortDate,
  getPsychologistById,
  type CareBooking,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CareEmergencyStrip } from './CareEmergencyStrip';

interface CareReceiptViewProps {
  booking: CareBooking;
  userEmail: string;
  timezone: string;
  resolvePsychologist?: (id: string) => ReturnType<typeof getPsychologistById>;
  onViewDirectory: () => void;
  onOpenSessions: () => void;
}

const pikoCareHero = '/care/mascots/piko-care-hero.png';

export function CareReceiptView({
  booking,
  userEmail,
  timezone,
  resolvePsychologist = getPsychologistById,
  onViewDirectory,
  onOpenSessions,
}: CareReceiptViewProps) {
  const psy = resolvePsychologist(booking.psychologistId);
  const tzLabel = getTimezoneShortLabel(timezone);
  const year = booking.dateIso.slice(0, 4);

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col">
      <section className="overflow-hidden rounded-[24px] border border-[#DCEAE4] bg-white shadow-xs">
        <div
          className="flex flex-col items-start gap-5 px-7 py-7 sm:flex-row sm:items-center"
          style={{
            background: 'linear-gradient(125deg, #E8F4EE 0%, #EEF6F2 60%, #D7EBE3 100%)',
          }}
        >
          <img
            src={pikoCareHero}
            alt="Booking terkirim"
            className="h-24 w-24 shrink-0 object-contain"
          />
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex h-6 items-center rounded-full bg-[#FBF0D9] px-3 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#7A5216]">
                MENUNGGU KONFIRMASI MITRA
              </span>
              <span className="font-uwind-mono text-[11.5px] font-bold text-[#2F5952]">
                REF {booking.refCode}
              </span>
            </div>
            <h1 className="mt-2.5 text-[24px] font-bold leading-[30px] text-[#111817]">
              Sip, jadwalmu sudah masuk!
            </h1>
            <p className="mt-1 text-[13.5px] text-[#4E605C]">
              Mitra akan konfirmasi lewat {userEmail} dan halaman Sesi Saya.
            </p>
          </div>
        </div>

        <div className="px-7 py-6">
          <div className="divide-y divide-[#EDF3F1] text-[13.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
              <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6A7B77]">
                PSIKOLOG
              </span>
              <span className="font-bold text-[#111817]">
                {psy ? psy.name : 'Psikolog Mitra Uwind'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
              <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6A7B77]">
                JADWAL
              </span>
              <span className="font-uwind-mono font-bold text-[#111817]">
                {formatSlotShortDate(booking.dateIso)}/{year} · {booking.timeStart} -{' '}
                {booking.timeEnd} {tzLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
              <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6A7B77]">
                FORMAT
              </span>
              <span className="font-bold text-[#111817]">
                {booking.format === 'video'
                  ? 'Online · Video Call (50 menit)'
                  : 'Online · Chat Terstruktur (50 menit)'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
              <span className="font-uwind-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6A7B77]">
                PRIVASI
              </span>
              <span className="font-bold text-[#111817]">
                {booking.shareWeeklyLoad
                  ? 'Skor beban 7 hari dibagikan (curhat tetap privat)'
                  : 'Curhat harian terisolasi penuh'}
              </span>
            </div>
          </div>

          <div className="mt-5 border-t border-[#EDF3F1] pt-5">
            <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#2F5952]">
              LANGKAH SELANJUTNYA
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[13px] font-bold text-[#111817]">1. Konfirmasi Email</p>
                <p className="mt-1 text-[12px] leading-[18px] text-[#5E6E6B]">
                  Mitra cek jadwal dan kirim detail sesi.
                </p>
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#111817]">2. Link Aktif H-10 mnt</p>
                <p className="mt-1 text-[12px] leading-[18px] text-[#5E6E6B]">
                  Tombol masuk muncul di Sesi Saya.
                </p>
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#111817]">3. Mulai Sesi Tenang</p>
                <p className="mt-1 text-[12px] leading-[18px] text-[#5E6E6B]">
                  Kamera boleh dimatikan kalau belum siap.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF3F1] pt-6">
            <button
              type="button"
              onClick={onViewDirectory}
              className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#DCE8E4] bg-white px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#F5F9F8]"
            >
              Lihat Daftar Psikolog
            </button>
            <button
              type="button"
              onClick={onOpenSessions}
              className="inline-flex h-11 items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              Buka Halaman Sesi Saya
            </button>
          </div>
        </div>
      </section>

      <CareEmergencyStrip compact />
    </div>
  );
}
