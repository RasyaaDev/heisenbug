import {
  formatCareFullDate,
  formatSlotShortDate,
  type CareDateOption,
  type CareSessionFormat,
  type PsychologistProfile,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CareEmergencyStrip, CareStepHeader } from './CareEmergencyStrip';

interface CareScheduleViewProps {
  psychologist: PsychologistProfile;
  dateOptions: CareDateOption[];
  selectedFormat: CareSessionFormat;
  selectedDateIso: string;
  selectedTimeStart: string;
  selectedTimeEnd: string;
  timezone: string;
  isRescheduling?: boolean;
  onSelectFormat: (fmt: CareSessionFormat) => void;
  onSelectDate: (iso: string) => void;
  onSelectTime: (start: string, end: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function CareScheduleView({
  psychologist,
  dateOptions,
  selectedFormat,
  selectedDateIso,
  selectedTimeStart,
  selectedTimeEnd,
  timezone,
  isRescheduling = false,
  onSelectFormat,
  onSelectDate,
  onSelectTime,
  onBack,
  onContinue,
}: CareScheduleViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const activeDateOption =
    dateOptions.find((d) => d.isoDate === selectedDateIso) ??
    dateOptions.find((d) => d.status === 'open') ??
    dateOptions[0];

  const pagiSlots = (activeDateOption?.slots ?? []).filter((s) => s.group === 'pagi');
  const siangSlots = (activeDateOption?.slots ?? []).filter((s) => s.group === 'siang');
  const soreSlots = (activeDateOption?.slots ?? []).filter((s) => s.group === 'sore_malam');
  const hasSelectedOpenSlot = (activeDateOption?.slots ?? []).some(
    (s) => s.start === selectedTimeStart && !s.full,
  );

  return (
    <div className="flex w-full flex-col gap-5">
      <CareStepHeader
        backLabel={isRescheduling ? 'Kembali ke Sesi Saya' : 'Kembali ke Profil Psikolog'}
        activeStep={2}
        onBack={onBack}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex flex-col justify-between rounded-[22px] border border-[#E3ECEA] bg-white p-6">
          <div>
            <h1 className="text-[20px] font-bold text-[#111817]">Pilih Jadwal &amp; Format</h1>

            <div className="mt-5">
              <p className="text-[13.5px] font-bold text-[#111817]">1. Format pertemuan</p>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onSelectFormat('video')}
                  className={`flex flex-col rounded-[16px] border-[1.5px] p-4 text-left transition-colors ${
                    selectedFormat === 'video'
                      ? 'border-[#2F5952] bg-[#EAF4EF]'
                      : 'border-[#DCE8E4] bg-[#F8FBFA] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-white text-[#2F5952]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <rect
                          x="3"
                          y="6"
                          width="13"
                          height="12"
                          rx="2.5"
                          stroke="currentColor"
                          strokeWidth="1.9"
                        />
                        <path
                          d="M16 10l5-3v10l-5-3v-4Z"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-uwind-mono text-[10px] font-bold uppercase ${
                        selectedFormat === 'video'
                          ? 'bg-[#2F5952] text-white'
                          : 'bg-white text-[#5E6E6B]'
                      }`}
                    >
                      {selectedFormat === 'video' ? 'DIPILIH · 50 MNT' : 'ALTERNATIF · 50 MNT'}
                    </span>
                  </div>
                  <p className="mt-3 text-[14.5px] font-bold text-[#111817]">Online · Video Call</p>
                  <p className="mt-0.5 text-[12px] text-[#4B5B58]">
                    Kamera boleh dimatikan kapan saja.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!psychologist.formats.includes('chat')}
                  onClick={() => onSelectFormat('chat')}
                  className={`flex flex-col rounded-[16px] border-[1.5px] p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    selectedFormat === 'chat'
                      ? 'border-[#2F5952] bg-[#EAF4EF]'
                      : 'border-[#DCE8E4] bg-[#F8FBFA] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-white text-[#2F5952]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M4 5h16v11H8l-4 3V5Z"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-uwind-mono text-[10px] font-bold uppercase ${
                        selectedFormat === 'chat'
                          ? 'bg-[#2F5952] text-white'
                          : 'bg-white text-[#5E6E6B]'
                      }`}
                    >
                      {selectedFormat === 'chat' ? 'DIPILIH · 50 MNT' : 'ALTERNATIF · 50 MNT'}
                    </span>
                  </div>
                  <p className="mt-3 text-[14.5px] font-bold text-[#111817]">
                    Online · Chat Terstruktur
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#4B5B58]">
                    Cukup lewat tulisan tanpa panggilan.
                  </p>
                </button>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-[13.5px] font-bold text-[#111817]">2. Tanggal tersedia</p>
              <div className="mt-2.5 grid grid-cols-4 gap-2 sm:grid-cols-7">
                {dateOptions.map((opt) => {
                  const active = opt.isoDate === selectedDateIso;
                  const disabled = opt.status !== 'open';
                  return (
                    <button
                      key={opt.isoDate}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelectDate(opt.isoDate)}
                      className={`flex flex-col items-center justify-center rounded-[13px] border py-2.5 text-center transition-colors ${
                        active
                          ? 'border-[#2F5952] bg-[#2F5952] text-white'
                          : disabled
                            ? 'cursor-not-allowed border-transparent bg-[#F2F6F5] text-[#95A4A1]'
                            : 'border-[#DCE8E4] bg-white text-[#111817] hover:bg-[#F5F9F8]'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold ${
                          active ? 'text-[#CFE6DE]' : disabled ? 'text-[#95A4A1]' : 'text-[#5E6E6B]'
                        }`}
                      >
                        {opt.shortDay}
                      </span>
                      <span className="mt-0.5 text-[16px] font-bold leading-[20px] tabular-nums">
                        {opt.dayNum}
                      </span>
                      <span
                        className={`mt-0.5 text-[10.5px] font-semibold ${
                          active ? 'text-[#F2D08B]' : disabled ? 'text-[#95A4A1]' : 'text-[#4B5B58]'
                        }`}
                      >
                        {active
                          ? 'Dipilih'
                          : opt.status === 'full'
                            ? 'Penuh'
                            : opt.status === 'off'
                              ? 'Libur'
                              : `${opt.slotsAvailable} slot`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6">
              <p className="text-[13.5px] font-bold text-[#111817]">
                3. Jam sesi · {formatSlotShortDate(selectedDateIso)} ({tzLabel})
              </p>

              {pagiSlots.length > 0 && (
                <>
                  <p className="mt-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#5E6E6B]">
                    PAGI
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {pagiSlots.map((slot) => {
                      const active = selectedTimeStart === slot.start && !slot.full;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={slot.full}
                          onClick={() => onSelectTime(slot.start, slot.end)}
                          className={`h-11 rounded-[12px] border px-4 font-uwind-mono text-[12.5px] font-bold transition-colors ${
                            active
                              ? 'border-[#2F5952] bg-[#E8F3EE] text-[#111817]'
                              : slot.full
                                ? 'cursor-not-allowed border-transparent bg-[#F2F6F5] text-[#95A4A1]'
                                : 'border-[#DCE8E4] bg-white text-[#111817] hover:bg-[#F5F9F8]'
                          }`}
                        >
                          {slot.full
                            ? `${slot.start} · Penuh`
                            : `${slot.start} - ${slot.end} ${active ? '· Dipilih' : tzLabel}`}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {siangSlots.length > 0 && (
                <>
                  <p className="mt-3 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#5E6E6B]">
                    SIANG
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {siangSlots.map((slot) => {
                      const active = selectedTimeStart === slot.start && !slot.full;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={slot.full}
                          onClick={() => onSelectTime(slot.start, slot.end)}
                          className={`h-11 rounded-[12px] border px-4 font-uwind-mono text-[12.5px] font-bold transition-colors ${
                            active
                              ? 'border-[#2F5952] bg-[#E8F3EE] text-[#111817]'
                              : slot.full
                                ? 'cursor-not-allowed border-transparent bg-[#F2F6F5] text-[#95A4A1]'
                                : 'border-[#DCE8E4] bg-white text-[#111817] hover:bg-[#F5F9F8]'
                          }`}
                        >
                          {slot.full
                            ? `${slot.start} · Penuh`
                            : `${slot.start} - ${slot.end} ${active ? '· Dipilih' : tzLabel}`}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {soreSlots.length > 0 && (
                <>
                  <p className="mt-4 font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#5E6E6B]">
                    SORE &amp; MALAM
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {soreSlots.map((slot) => {
                      const active = selectedTimeStart === slot.start && !slot.full;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={slot.full}
                          onClick={() => onSelectTime(slot.start, slot.end)}
                          className={`h-11 rounded-[12px] border px-4 font-uwind-mono text-[12.5px] font-bold transition-colors ${
                            active
                              ? 'border-[#2F5952] bg-[#E8F3EE] text-[#111817]'
                              : slot.full
                                ? 'cursor-not-allowed border-transparent bg-[#F2F6F5] text-[#95A4A1]'
                                : 'border-[#DCE8E4] bg-white text-[#111817] hover:bg-[#F5F9F8]'
                          }`}
                        >
                          {slot.full
                            ? `${slot.start} · Penuh`
                            : `${slot.start} - ${slot.end} ${active ? '· Dipilih' : tzLabel}`}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2 border-t border-[#EDF3F1] pt-4 text-[12.5px] text-[#4B5B58]">
            <span>Zona waktu {tzLabel} · Bisa dijadwalkan ulang gratis maksimal H-12 jam.</span>
          </div>
        </section>

        <aside className="flex flex-col justify-between rounded-[22px] border border-[#CFE2DB] bg-white p-6">
          <div>
            <h2 className="text-[18px] font-bold text-[#111817]">Ringkasan Sesi</h2>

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

            <div className="mt-4 rounded-[14px] bg-[#EBF5F1] px-4 py-3 text-[12.5px] font-medium text-[#234A42]">
              Curhat harianmu di Uwind tetap terisolasi penuh.
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!hasSelectedOpenSlot}
              onClick={onContinue}
              className="inline-flex h-12 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Lanjut ke Konfirmasi
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#F4F8F7] px-5 text-[13.5px] font-semibold text-[#111817] transition-colors hover:bg-[#E7F0EE]"
            >
              {isRescheduling ? 'Kembali ke Sesi Saya' : 'Kembali ke Profil'}
            </button>
          </div>
        </aside>
      </div>

      <CareEmergencyStrip />
    </div>
  );
}
