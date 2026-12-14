import {
  formatCareFullDate,
  type CareSessionFormat,
  type PsychologistProfile,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';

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
  onBackToBooking: () => void;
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
  onBackToBooking,
  onSubmitBooking,
}: CareConfirmViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-1 flex-col overflow-hidden rounded-[22px] border border-[#E3ECEA] bg-white shadow-[var(--uwind-shadow-sm)]">
        <div className="flex items-center justify-between border-b border-[#E6EFEC] bg-[#F7FAF8] px-5 py-2.5 lg:hidden">
          <button
            type="button"
            disabled={submitting}
            onClick={onBackToBooking}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] pr-2 text-[13px] font-semibold text-[#111817] transition-colors duration-150 hover:text-[#2F5952] disabled:opacity-50"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M15 18l-6-6 6-6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Ubah Jadwal</span>
          </button>
          <span className="font-uwind-mono text-[11.5px] font-semibold text-[#5E6E6B] tabular-nums">
            2 / 2
          </span>
        </div>

        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.25fr)]">
          <section className="flex flex-col justify-between gap-6 border-b border-[#E6EFEC] bg-[#F7FAF8] p-5 lg:border-b-0 lg:border-r lg:px-7 lg:py-6">
            <div>
              <div className="flex items-center gap-4">
                <div
                  style={{ backgroundColor: psychologist.avatarBg }}
                  className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full ring-4 ring-white shadow-[var(--uwind-shadow-sm)] sm:h-[72px] sm:w-[72px]"
                >
                  <img
                    src={psychologist.avatar}
                    alt={psychologist.name}
                    className="h-[84%] w-[84%] object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <span
                    style={{ backgroundColor: psychologist.tagBg, color: psychologist.tagInk }}
                    className="inline-flex h-6 items-center rounded-full px-3 text-[11px] font-bold"
                  >
                    {psychologist.categoryTag}
                  </span>
                  <h2 className="mt-1.5 text-[19px] font-bold leading-[1.3] text-[#111817]">
                    {psychologist.fullName}
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-[13px] leading-[1.6] text-[#4B5B58]">
                {psychologist.summary}
              </p>

              <div className="mt-5 divide-y divide-[#E6EFEC] border-y border-[#E6EFEC] text-[13px]">
                <div className="flex items-center justify-between gap-3 py-3">
                  <span className="text-[#5E6E6B]">Tanggal</span>
                  <span className="text-right font-bold text-[#111817]">
                    {formatCareFullDate(selectedDateIso)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <span className="text-[#5E6E6B]">Jam Sesi</span>
                  <span className="font-uwind-mono font-bold text-[#111817] tabular-nums">
                    {selectedTimeStart} - {selectedTimeEnd} {tzLabel} · 50 mnt
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <span className="text-[#5E6E6B]">Format</span>
                  <span className="font-bold text-[#111817]">
                    {selectedFormat === 'video' ? 'Online · Video Call' : 'Online · Chat Terstruktur'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <span className="text-[#5E6E6B]">Konfirmasi ke</span>
                  <span className="truncate font-uwind-mono text-[12px] font-semibold text-[#111817]">
                    {userEmail}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={onBackToBooking}
              className="inline-flex h-11 w-full items-center justify-center rounded-[12px] border border-[#DCE8E4] bg-white px-4 text-[13px] font-semibold text-[#111817] transition-colors duration-150 hover:bg-[#EDF4F2] disabled:opacity-50"
            >
              Ubah Jadwal
            </button>
          </section>

          <section className="flex flex-col justify-between gap-5 bg-white p-5 lg:px-7 lg:py-6">
            <div className="flex flex-1 flex-col">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    aria-label="Kembali pilih jadwal"
                    onClick={onBackToBooking}
                    className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2F6F5] text-[#111817] transition-colors duration-150 before:absolute before:-inset-1 before:content-[''] hover:bg-[#E4EEEB] disabled:opacity-50 lg:inline-flex"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M15 18l-6-6 6-6"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <h1 className="text-[18px] font-bold tracking-[-0.015em] text-[#111817] sm:text-[19px]">
                    {isRescheduling ? 'Konfirmasi Jadwal Baru' : 'Konfirmasi Sesi'}
                  </h1>
                </div>

                <span className="hidden font-uwind-mono text-[11.5px] font-semibold text-[#5E6E6B] tabular-nums lg:inline-flex">
                  2 / 2
                </span>
              </div>

              <div className="mt-5 flex flex-1 flex-col">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="care-booking-note" className="text-[13px] font-bold text-[#111817]">
                    Catatan buat psikolog (opsional)
                  </label>
                  <span className="font-uwind-mono text-[11.5px] text-[#5E6E6B] tabular-nums">
                    {note.length} / 500
                  </span>
                </div>
                <textarea
                  id="care-booking-note"
                  rows={5}
                  maxLength={500}
                  value={note}
                  onChange={(e) => onNoteChange(e.target.value)}
                  placeholder="Ceritakan singkat topik yang ingin kamu bahas di sesi nanti..."
                  className="mt-2 min-h-[150px] w-full flex-1 resize-none rounded-[14px] border border-[#DCE8E4] bg-white p-4 text-[13.5px] leading-[1.6] text-[#111817] placeholder:text-[#5C6E6A] focus:border-[#2F5952] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059]/25"
                />
              </div>

              <div className="mt-4 rounded-[14px] bg-[#F7FAF8] p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={shareWeeklyLoad}
                    onChange={(e) => onShareWeeklyLoadChange(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#8FA5A0] accent-[#2F5952]"
                  />
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#111817]">
                      Bagikan ringkasan skor beban mental 7 hari terakhir
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#5E6E6B]">
                      Hanya angka tren 1-5, tanpa teks curhat.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[#EDF3F1] pt-4">
              <button
                type="button"
                disabled={submitting}
                aria-busy={submitting}
                onClick={onSubmitBooking}
                className="inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[13.5px] font-bold text-white transition-colors duration-150 hover:bg-[#234A42] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[240px]"
              >
                {submitting
                  ? isRescheduling
                    ? 'Menyimpan Jadwal...'
                    : 'Mengirim Booking...'
                  : isRescheduling
                    ? 'Simpan Jadwal Baru'
                    : 'Kirim Permintaan Booking'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
