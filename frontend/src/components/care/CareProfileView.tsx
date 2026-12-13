import type {
  CareDateOption,
  CareSessionFormat,
  PsychologistProfile,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { CareEmergencyStrip, CareStepHeader } from './CareEmergencyStrip';

interface CareProfileViewProps {
  psychologist: PsychologistProfile;
  dateOptions: CareDateOption[];
  selectedFormat: CareSessionFormat;
  selectedDateIso: string;
  selectedTimeStart: string;
  timezone: string;
  onSelectFormat: (fmt: CareSessionFormat) => void;
  onSelectDate: (iso: string) => void;
  onSelectTime: (start: string, end: string) => void;
  onBack: () => void;
  onContinueToSchedule: () => void;
}

const CHECK_BADGE_COLORS = [
  { bg: '#E4F2EC', ink: '#234A42' },
  { bg: '#FBF0D9', ink: '#7A5216' },
  { bg: '#E4F2F7', ink: '#1B576C' },
];

export function CareProfileView({
  psychologist,
  dateOptions,
  selectedFormat,
  selectedDateIso,
  selectedTimeStart,
  timezone,
  onSelectFormat,
  onSelectDate,
  onSelectTime,
  onBack,
  onContinueToSchedule,
}: CareProfileViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const quickDates = dateOptions.filter((d) => d.status === 'open').slice(0, 3);
  const selectedDayOption =
    dateOptions.find((d) => d.isoDate === selectedDateIso) ?? quickDates[0];
  const quickSlots = (selectedDayOption?.slots ?? []).filter((s) => !s.full).slice(0, 3);

  return (
    <div className="flex w-full flex-col gap-5">
      <CareStepHeader
        backLabel="Kembali ke Daftar Psikolog"
        badgeText="MITRA TERVERIFIKASI"
        activeStep={1}
        onBack={onBack}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex flex-col justify-between rounded-[22px] border border-[#E3ECEA] bg-white p-6">
          <div>
            <div className="flex items-start gap-4 border-b border-[#EDF3F1] pb-5">
              <div
                style={{ backgroundColor: psychologist.avatarBg }}
                className="flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-[18px]"
              >
                <img
                  src={psychologist.avatar}
                  alt={psychologist.name}
                  className="h-15 w-15 object-contain"
                />
              </div>
              <div>
                <span
                  style={{ backgroundColor: psychologist.tagBg, color: psychologist.tagInk }}
                  className="inline-flex h-6 items-center rounded-full px-3 text-[11px] font-bold"
                >
                  {psychologist.profileTag}
                </span>
                <h1 className="mt-1.5 text-[20px] font-bold leading-[27px] text-[#111817]">
                  {psychologist.fullName}
                </h1>
                <p className="mt-1 font-uwind-mono text-[11.5px] text-[#5E6E6B]">
                  {psychologist.sippNote} · {psychologist.languages}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-[16px] font-bold text-[#111817]">Pendekatan Konseling</h2>
              <p className="mt-2 text-[14px] leading-[22px] text-[#354643]">
                {psychologist.approach}
              </p>

              <p className="mt-5 text-[13.5px] font-bold text-[#111817]">
                Cocok buat kamu yang sedang:
              </p>
              <ul className="mt-3 flex flex-col gap-2.5">
                {psychologist.suitableFor.map((item, idx) => {
                  const badge = CHECK_BADGE_COLORS[idx] ?? CHECK_BADGE_COLORS[0];
                  return (
                    <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-[#354643]">
                      <span
                        style={{
                          backgroundColor: badge?.bg ?? '#E4F2EC',
                          color: badge?.ink ?? '#234A42',
                        }}
                        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                      >
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-6 border-t border-[#EDF3F1] pt-5">
              <h2 className="text-[16px] font-bold text-[#111817]">Kredensial &amp; Privasi</h2>
              <p className="mt-2 text-[13.5px] text-[#354643]">
                Pendidikan: {psychologist.education}
              </p>
              <p className="mt-1 font-uwind-mono text-[12px] text-[#5E6E6B]">
                Izin Praktik: {psychologist.sippNote}
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3 rounded-[14px] bg-[#EBF5F1] px-4 py-3.5 text-[13px] font-medium text-[#234A42]">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#2F5952]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>Jurnal curhat harianmu di Uwind tetap terisolasi penuh dan tidak dibaca psikolog.</span>
          </div>
        </section>

        <aside className="flex flex-col justify-between rounded-[22px] border border-[#CFE2DB] bg-white p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-bold text-[#111817]">Jadwalkan Sesi</h2>
              <span className="inline-flex h-7 items-center rounded-full bg-[#E8F3EE] px-3 text-[11.5px] font-bold text-[#234A42]">
                50 mnt · Online
              </span>
            </div>

            <div className="mt-5">
              <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
                PILIH FORMAT
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectFormat('video')}
                  className={`flex h-11 items-center justify-center gap-2 rounded-[12px] border-[1.5px] text-[13px] font-bold transition-colors ${
                    selectedFormat === 'video'
                      ? 'border-[#2F5952] bg-[#E8F3EE] text-[#111817]'
                      : 'border-[#DCE8E4] bg-white text-[#4B5B58] hover:bg-[#F7FAF9]'
                  }`}
                >
                  <span>Video Call</span>
                </button>
                <button
                  type="button"
                  disabled={!psychologist.formats.includes('chat')}
                  onClick={() => onSelectFormat('chat')}
                  className={`flex h-11 items-center justify-center gap-2 rounded-[12px] border-[1.5px] text-[13px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    selectedFormat === 'chat'
                      ? 'border-[#2F5952] bg-[#E8F3EE] text-[#111817]'
                      : 'border-[#DCE8E4] bg-white text-[#4B5B58] hover:bg-[#F7FAF9]'
                  }`}
                >
                  <span>Chat Terstruktur</span>
                </button>
              </div>
            </div>

            <div className="mt-5">
              <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
                TANGGAL TERDEKAT
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {quickDates.map((d) => {
                  const active = d.isoDate === selectedDateIso;
                  const mm = d.isoDate.slice(5, 7);
                  return (
                    <button
                      key={d.isoDate}
                      type="button"
                      onClick={() => onSelectDate(d.isoDate)}
                      className={`flex flex-col items-center justify-center rounded-[12px] border py-2.5 transition-colors ${
                        active
                          ? 'border-[#2F5952] bg-[#2F5952] text-white'
                          : 'border-[#DCE8E4] bg-white text-[#111817] hover:bg-[#F5F9F8]'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold ${
                          active ? 'text-[#F2D08B]' : 'text-[#5E6E6B]'
                        }`}
                      >
                        {d.shortDay}
                      </span>
                      <span className="mt-0.5 text-[15px] font-bold">
                        {d.dayNum}/{mm}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
                SLOT TERSEDIA ({tzLabel})
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {quickSlots.map((slot) => {
                  const active = selectedTimeStart === slot.start;
                  return (
                    <button
                      key={slot.start}
                      type="button"
                      onClick={() => onSelectTime(slot.start, slot.end)}
                      className={`h-10 rounded-[11px] border font-uwind-mono text-[12.5px] font-bold transition-colors ${
                        active
                          ? 'border-[#D59C43] bg-[#FBF2DE] text-[#7A5216]'
                          : 'border-[#DCE8E4] bg-white text-[#111817] hover:bg-[#F5F9F8]'
                      }`}
                    >
                      {slot.start}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 border-l-[3px] border-[#E0A94A] pl-3.5 text-[12px] leading-[18px] text-[#566562]">
              Tarif &amp; pembayaran diurus mitra via email setelah sesi dikonfirmasi.
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={onContinueToSchedule}
              className="inline-flex h-12 w-full items-center justify-center rounded-[12px] bg-[#2F5952] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#244741]"
            >
              Lanjut Pilih Jadwal &amp; Format
            </button>
            <p className="mt-2.5 text-center text-[11.5px] text-[#6A7B77]">
              Gratis ubah jadwal maksimal H-12 jam.
            </p>
          </div>
        </aside>
      </div>

      <CareEmergencyStrip />
    </div>
  );
}
