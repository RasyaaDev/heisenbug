import {
  formatCareFullDate,
  type CareSessionFormat,
  type PsychologistProfile,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CareEmergencyStrip, CareStepHeader } from './CareEmergencyStrip';

interface CareConfirmViewProps {
  psychologist: PsychologistProfile;
  userEmail: string;
  selectedFormat: CareSessionFormat;
  selectedDateIso: string;
  selectedTimeStart: string;
  selectedTimeEnd: string;
  note: string;
  shareWeeklyLoad: boolean;
  timezone: string;
  isRescheduling?: boolean;
  submitting?: boolean;
  onNoteChange: (val: string) => void;
  onShareWeeklyLoadChange: (val: boolean) => void;
  onBackToSchedule: () => void;
  onSubmitBooking: () => void;
}

export function CareConfirmView({
  psychologist,
  userEmail,
  selectedFormat,
  selectedDateIso,
  selectedTimeStart,
  selectedTimeEnd,
  note,
  shareWeeklyLoad,
  timezone,
  isRescheduling = false,
  submitting = false,
  onNoteChange,
  onShareWeeklyLoadChange,
  onBackToSchedule,
  onSubmitBooking,
}: CareConfirmViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);

  return (
    <div className="flex w-full flex-col gap-5">
      <CareStepHeader backLabel="Ubah Jadwal & Format" activeStep={3} onBack={onBackToSchedule} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex flex-col gap-5 rounded-[22px] border border-[#E3ECEA] bg-white p-6">
          <div>
            <h1 className="text-[17px] font-bold text-[#111817]">
              1. Catatan buat psikolog (opsional)
            </h1>
            <p className="mt-1 text-[13px] text-[#5E6E6B]">
              Boleh diisi singkat atau dikosongkan untuk cerita langsung saat sesi.
            </p>
            <textarea
              rows={5}
              maxLength={500}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Misal: Akhir-akhir ini gampang lelah secara mental di pertengahan minggu dan susah lepas mikirin deadline setelah jam pulang..."
              className="mt-3 w-full resize-none rounded-[14px] border border-[#7E9691] bg-white p-4 text-[13.5px] leading-[21px] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#6A7B77]">
              <span>Terenkripsi hanya untuk psikolog pilihanmu.</span>
              <span className="font-uwind-mono">{note.length} / 500</span>
            </div>
          </div>

          <div className="border-t border-[#EDF3F1] pt-5">
            <h2 className="text-[16px] font-bold text-[#111817]">2. Privasi data curhatmu</h2>
            <label className="mt-3 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={shareWeeklyLoad}
                onChange={(e) => onShareWeeklyLoadChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#8FA5A0] accent-[#2F5952]"
              />
              <div>
                <p className="text-[13.5px] font-semibold text-[#111817]">
                  Bagikan ringkasan skor beban mental 7 hari terakhir (
                  {shareWeeklyLoad ? 'Aktif' : 'Default Mati'})
                </p>
                <p className="mt-0.5 text-[12px] text-[#5E6E6B]">
                  Cuma angka tren 1-5 tanpa teks asli curhat atau Brain Dump-mu.
                </p>
              </div>
            </label>

            <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-[#EBF5F1] px-4 py-3 text-[12.5px] font-medium text-[#234A42]">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-white text-[#2F5952]">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>Tautan ruang sesi privat aktif otomatis di Sesi Saya 10 menit sebelum mulai.</span>
            </div>
          </div>

          <div className="border-t border-[#EDF3F1] pt-5">
            <h2 className="text-[16px] font-bold text-[#111817]">3. Kirim info konfirmasi ke</h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F7FAF9] px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-white text-[#2F5952] shadow-xs">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect
                      x="3"
                      y="5"
                      width="18"
                      height="14"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.9"
                    />
                    <path d="M4 7l8 6 8-6" stroke="currentColor" strokeWidth="1.9" />
                  </svg>
                </span>
                <div>
                  <p className="font-uwind-mono text-[13px] font-bold text-[#111817]">{userEmail}</p>
                  <p className="text-[11.5px] text-[#5E6E6B]">
                    Pengingat jadwal &amp; konfirmasi mitra dikirim ke email ini.
                  </p>
                </div>
              </div>
              <span className="inline-flex h-7 items-center rounded-full bg-[#E4F2EC] px-3 text-[11.5px] font-bold text-[#234A42]">
                Email &amp; Sesi Saya Aktif
              </span>
            </div>
          </div>
        </section>

        <aside className="flex flex-col justify-between rounded-[22px] border border-[#CFE2DB] bg-white p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-bold text-[#111817]">Konfirmasi Akhir</h2>
              <button
                type="button"
                onClick={onBackToSchedule}
                className="relative text-[12.5px] font-semibold text-[#2F5952] before:absolute before:-inset-2 before:content-[''] hover:underline"
              >
                Ubah Jadwal
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <div
                style={{ backgroundColor: psychologist.avatarBg }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px]"
              >
                <img src={psychologist.avatar} alt={psychologist.name} className="h-10 w-10 object-contain" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-[#111817]">{psychologist.name}</p>
                <p className="text-[12px] text-[#5E6E6B]">{psychologist.profileTag}</p>
              </div>
            </div>

            <div className="mt-5 divide-y divide-[#EDF3F1] border-y border-[#EDF3F1] text-[13px]">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#5E6E6B]">Format</span>
                <span className="font-bold text-[#111817]">
                  {selectedFormat === 'video' ? 'Online · Video Call' : 'Online · Chat Terstruktur'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#5E6E6B]">Tanggal</span>
                <span className="font-bold text-[#111817]">
                  {formatCareFullDate(selectedDateIso)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#5E6E6B]">Jam Sesi</span>
                <span className="font-uwind-mono font-bold text-[#111817]">
                  {selectedTimeStart} - {selectedTimeEnd} {tzLabel}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#5E6E6B]">Durasi</span>
                <span className="font-bold text-[#111817]">50 menit</span>
              </div>
            </div>

            <div className="mt-5 border-l-[3px] border-[#E0A94A] pl-3.5 text-[12px] leading-[18px]">
              <p className="font-bold text-[#7A5216]">Tarif &amp; Pembayaran Diurus Mitra</p>
              <p className="mt-0.5 text-[#566562]">
                Rincian tarif dikirim lewat email setelah jadwal dikonfirmasi.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={submitting}
              aria-busy={submitting}
              onClick={onSubmitBooking}
              className="inline-flex h-12 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? isRescheduling
                  ? 'Menyimpan Jadwal...'
                  : 'Mengirim Booking...'
                : isRescheduling
                  ? 'Simpan Jadwal Baru'
                  : 'Kirim Permintaan Booking'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onBackToSchedule}
              className="inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#F4F8F7] px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E7F0EE] disabled:opacity-50"
            >
              Kembali Ubah Jadwal
            </button>
          </div>
        </aside>
      </div>

      <CareEmergencyStrip />
    </div>
  );
}
