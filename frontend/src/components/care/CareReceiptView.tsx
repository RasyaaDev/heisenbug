import { useState } from 'react';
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

const pikoCareHero = '/care/mascots/piko-care-hero.webp';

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
  const [copiedRef, setCopiedRef] = useState(false);
  const year = booking.dateIso.slice(0, 4);

  const statusMeta =
    booking.status === 'confirmed'
      ? {
          badge: 'SESI TERKONFIRMASI',
          badgeClass: 'bg-[#DFF1E8] text-[#1D4E42]',
          title: 'Jadwal sesimu sudah terkonfirmasi!',
          subtitle: booking.meetingLink
            ? 'Tautan ruang sesi sudah siap. Kamu bisa masuk saat H-10 menit sebelum mulai.'
            : `Tautan ruang sesi akan aktif otomatis di Sesi Saya & ${userEmail} H-10 menit sebelum mulai.`,
        }
      : booking.status === 'completed'
        ? {
            badge: 'SESI SELESAI',
            badgeClass: 'bg-[#E8F0EE] text-[#3B514D]',
            title: 'Sesi konseling telah selesai',
            subtitle: 'Kamu bisa meninjau atau menulis catatan pribadi di halaman Sesi Saya.',
          }
        : {
            badge: 'MENUNGGU KONFIRMASI MITRA',
            badgeClass: 'bg-[#FBF0D9] text-[#7A5216]',
            title: 'Sip, jadwalmu sudah masuk!',
            subtitle: `Mitra akan konfirmasi lewat ${userEmail} dan halaman Sesi Saya.`,
          };

  async function handleCopyRef() {
    try {
      await navigator.clipboard.writeText(booking.refCode);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      return;
    }
  }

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
            alt="Ringkasan tiket sesi"
            className="h-24 w-24 shrink-0 object-contain"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex h-6 items-center rounded-full px-3 font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.04em] ${statusMeta.badgeClass}`}
              >
                {statusMeta.badge}
              </span>
              <span className="font-uwind-mono text-[11.5px] font-bold text-[#2F5952] tabular-nums">
                REF {booking.refCode}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyRef()}
                className="inline-flex h-7 items-center rounded-full border border-[#CBE0D8] bg-white/80 px-2.5 text-[11px] font-semibold text-[#234A42] transition-colors hover:bg-white"
              >
                {copiedRef ? 'Tersalin' : 'Salin REF'}
              </button>
            </div>
            <h1 className="mt-2.5 text-[24px] font-bold leading-[30px] text-[#111817]">
              {statusMeta.title}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#4E605C]">{statusMeta.subtitle}</p>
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
