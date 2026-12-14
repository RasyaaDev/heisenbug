import { useEffect, useMemo, useState } from 'react';
import {
  buildCareMonthCalendar,
  formatCareFormatsSummary,
  formatCareFullDate,
  formatPracticeDaysSummary,
  formatSlotShortDate,
  getSlotsForCareDate,
  type CareSessionFormat,
  type PsychologistProfile,
} from '../../utils/careStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';

interface CareProfileViewProps {
  psychologist: PsychologistProfile;
  todayIso: string;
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
  onContinueToConfirm: () => void;
}

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

function parseYearMonth(isoDate: string): { year: number; monthIndex: number } {
  const [yStr, mStr] = isoDate.split('-');
  const year = Number(yStr) || 2026;
  const monthIndex = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  return { year, monthIndex };
}

function addMonths(year: number, monthIndex: number, delta: number): { year: number; monthIndex: number } {
  const dt = new Date(Date.UTC(year, monthIndex + delta, 1));
  return { year: dt.getUTCFullYear(), monthIndex: dt.getUTCMonth() };
}

function compareYearMonth(
  a: { year: number; monthIndex: number },
  b: { year: number; monthIndex: number },
): number {
  if (a.year !== b.year) return a.year - b.year;
  return a.monthIndex - b.monthIndex;
}

export function CareProfileView({
  psychologist,
  todayIso,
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
  onContinueToConfirm,
}: CareProfileViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const minMonth = useMemo(() => parseYearMonth(todayIso), [todayIso]);
  const maxMonth = useMemo(() => addMonths(minMonth.year, minMonth.monthIndex, 3), [minMonth]);

  const [displayMonth, setDisplayMonth] = useState<{ year: number; monthIndex: number }>(() =>
    parseYearMonth(selectedDateIso || todayIso),
  );

  useEffect(() => {
    const target = parseYearMonth(selectedDateIso || todayIso);
    if (compareYearMonth(target, minMonth) >= 0 && compareYearMonth(target, maxMonth) <= 0) {
      setDisplayMonth(target);
    }
  }, [selectedDateIso, todayIso, minMonth, maxMonth]);

  const calendar = useMemo(
    () =>
      buildCareMonthCalendar(
        displayMonth.year,
        displayMonth.monthIndex,
        todayIso,
        psychologist.availability,
        psychologist.bookedSlots,
      ),
    [
      displayMonth.year,
      displayMonth.monthIndex,
      todayIso,
      psychologist.availability,
      psychologist.bookedSlots,
    ],
  );

  const selectedDayDetails = useMemo(
    () =>
      getSlotsForCareDate(
        selectedDateIso,
        todayIso,
        psychologist.availability,
        psychologist.bookedSlots,
      ),
    [selectedDateIso, todayIso, psychologist.availability, psychologist.bookedSlots],
  );

  const hasSelectedOpenSlot = selectedDayDetails.slots.some(
    (slot) => slot.start === selectedTimeStart && !slot.full,
  );
  const canGoPrevMonth = compareYearMonth(displayMonth, minMonth) > 0;
  const canGoNextMonth = compareYearMonth(displayMonth, maxMonth) < 0;

  const practiceDaysLabel = formatPracticeDaysSummary(psychologist.availability?.days);
  const formatsSummary = formatCareFormatsSummary(psychologist.formats);
  const canUseVideo = psychologist.formats.includes('video');
  const canUseChat = psychologist.formats.includes('chat');

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-1 flex-col overflow-hidden rounded-[22px] border border-[#E3ECEA] bg-white shadow-[var(--uwind-shadow-sm)]">
        <div className="flex items-center justify-between border-b border-[#E6EFEC] bg-[#F7FAF8] px-5 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] pr-2 text-[13px] font-semibold text-[#111817] transition-colors duration-150 hover:text-[#2F5952]"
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
            <span>{isRescheduling ? 'Kembali ke Sesi Saya' : 'Daftar Psikolog'}</span>
          </button>
          <span className="font-uwind-mono text-[11.5px] font-semibold text-[#5E6E6B] tabular-nums">
            1 / 2
          </span>
        </div>

        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.14fr)]">
          <section className="flex flex-col justify-between gap-4 border-b border-[#E6EFEC] bg-[#F7FAF8] p-5 lg:border-b-0 lg:border-r lg:px-7 lg:py-6">
            <div>
              <div className="flex items-center gap-4">
                <div
                  style={{ backgroundColor: psychologist.avatarBg }}
                  className="flex h-[70px] w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-full ring-4 ring-white shadow-[var(--uwind-shadow-sm)] sm:h-[76px] sm:w-[76px]"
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
                    {psychologist.profileTag}
                  </span>
                  <h2 className="mt-1.5 text-[19px] font-bold leading-[1.25] tracking-[-0.02em] text-[#111817] sm:text-[21px]">
                    {psychologist.fullName}
                  </h2>
                  <p className="mt-0.5 font-uwind-mono text-[11.5px] font-medium text-[#5E6E6B]">
                    {psychologist.sippNote}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-[13.5px] leading-[1.6] text-[#354643]">
                {psychologist.approach}
              </p>

              <dl className="mt-4 grid grid-cols-1 gap-2.5 rounded-[14px] bg-white/85 p-3.5 text-[12.5px] text-[#354643] sm:grid-cols-2">
                <div className="flex items-center gap-2.5">
                  <dt className="sr-only">Jadwal praktik</dt>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0 text-[#2F5952]"
                  >
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                    <path
                      d="M12 7v5l3.5 2"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <dd className="font-semibold text-[#111817]">{practiceDaysLabel} · 50 menit</dd>
                </div>

                <div className="flex items-center gap-2.5">
                  <dt className="sr-only">Format sesi</dt>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0 text-[#2F5952]"
                  >
                    <rect
                      x="3"
                      y="6"
                      width="13"
                      height="12"
                      rx="2.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M16 10l5-3v10l-5-3v-4Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <dd>{formatsSummary}</dd>
                </div>

                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <dt className="sr-only">Pendidikan</dt>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#2F5952]"
                  >
                    <path
                      d="M12 4 3 9l9 5 9-5-9-5Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M6.5 11.5v4.8c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.8"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                  <dd>{psychologist.education}</dd>
                </div>

                <div className="flex items-center gap-2.5 sm:col-span-2">
                  <dt className="sr-only">Bahasa</dt>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0 text-[#2F5952]"
                  >
                    <path
                      d="M4 5h16v11H8l-4 3V5Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <dd>Bahasa {psychologist.languages}</dd>
                </div>
              </dl>
            </div>

            <div className="border-t border-[#E6EFEC] pt-4">
              <h3 className="text-[13px] font-bold text-[#111817]">Cocok untuk kamu yang</h3>
              <ul className="mt-2.5 flex flex-col gap-2">
                {psychologist.suitableFor.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[13px] leading-[1.45] text-[#354643]">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E4F2EC] text-[#234A42]"
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M5 12.5 9.5 17 19 7"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="flex flex-col justify-between gap-4 bg-white p-5 lg:px-7 lg:py-5">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={isRescheduling ? 'Kembali ke Sesi Saya' : 'Kembali ke Daftar Psikolog'}
                    onClick={onBack}
                    className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2F6F5] text-[#111817] transition-colors duration-150 before:absolute before:-inset-1 before:content-[''] hover:bg-[#E4EEEB] lg:inline-flex"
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
                    {isRescheduling ? 'Ubah Jadwal Sesi' : 'Pilih Tanggal & Jam'}
                  </h1>
                </div>

                <span className="hidden font-uwind-mono text-[11.5px] font-semibold text-[#5E6E6B] tabular-nums lg:inline-flex">
                  1 / 2
                </span>
              </div>

              <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[12px] font-bold text-[#4B5B58]">Format Sesi</p>
                <div
                  role="group"
                  aria-label="Format sesi konseling"
                  className="grid w-full grid-cols-2 gap-1 rounded-[12px] bg-[#F2F6F5] p-1 sm:w-auto sm:min-w-[320px]"
                >
                  <button
                    type="button"
                    disabled={!canUseVideo}
                    aria-pressed={selectedFormat === 'video'}
                    onClick={() => onSelectFormat('video')}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 lg:h-8.5 ${
                      selectedFormat === 'video'
                        ? 'bg-white text-[#111817] shadow-xs ring-1 ring-[#2F5952]/20'
                        : 'text-[#4B5B58] hover:text-[#111817]'
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
                    <span>Video Call</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canUseChat}
                    aria-pressed={selectedFormat === 'chat'}
                    onClick={() => onSelectFormat('chat')}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 lg:h-8.5 ${
                      selectedFormat === 'chat'
                        ? 'bg-white text-[#111817] shadow-xs ring-1 ring-[#2F5952]/20'
                        : 'text-[#4B5B58] hover:text-[#111817]'
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M4 5h16v11H8l-4 3V5Z"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Chat Terstruktur</span>
                  </button>
                </div>
              </div>

              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Bulan sebelumnya"
                    disabled={!canGoPrevMonth}
                    onClick={() =>
                      setDisplayMonth((prev) => addMonths(prev.year, prev.monthIndex, -1))
                    }
                    className="relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F6F5] text-[#111817] transition-colors duration-150 before:absolute before:-inset-1 before:content-[''] hover:bg-[#E4EEEB] disabled:cursor-not-allowed disabled:opacity-35 lg:h-9 lg:w-9"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M15 18l-6-6 6-6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>

                  <p className="text-[14.5px] font-bold text-[#111817]">{calendar.label}</p>

                  <button
                    type="button"
                    aria-label="Bulan berikutnya"
                    disabled={!canGoNextMonth}
                    onClick={() =>
                      setDisplayMonth((prev) => addMonths(prev.year, prev.monthIndex, 1))
                    }
                    className="relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F6F5] text-[#111817] transition-colors duration-150 before:absolute before:-inset-1 before:content-[''] hover:bg-[#E4EEEB] disabled:cursor-not-allowed disabled:opacity-35 lg:h-9 lg:w-9"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M9 18l6-6-6-6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-7 gap-1 text-center">
                  {WEEKDAY_LABELS.map((day) => (
                    <span
                      key={day}
                      className="py-0.5 text-[11px] font-semibold text-[#5E6E6B]"
                    >
                      {day}
                    </span>
                  ))}

                  {Array.from({ length: calendar.leadingEmptyDays }).map((_, idx) => (
                    <div key={`empty-${idx}`} aria-hidden="true" className="h-11 lg:h-9" />
                  ))}

                  {calendar.cells.map((cell) => {
                    const isOpen = cell.status === 'open';
                    const isSelected = cell.isoDate === selectedDateIso && isOpen;
                    const statusLabel =
                      cell.status === 'full'
                        ? 'Slot penuh'
                        : cell.status === 'off'
                          ? 'Tidak praktik'
                          : cell.status === 'past'
                            ? 'Tanggal lewat'
                            : `${cell.slotsAvailable} slot tersedia`;
                    return (
                      <button
                        key={cell.isoDate}
                        type="button"
                        disabled={!isOpen}
                        aria-label={`${formatCareFullDate(cell.isoDate)}, ${statusLabel}`}
                        aria-pressed={isSelected}
                        onClick={() => onSelectDate(cell.isoDate)}
                        className={`relative flex h-11 w-full flex-col items-center justify-center rounded-[10px] text-[13px] font-semibold tabular-nums transition-colors duration-150 lg:h-9 ${
                          isSelected
                            ? 'bg-[#2F5952] font-bold text-white shadow-xs'
                            : isOpen
                              ? 'bg-[#F2F6F5] text-[#111817] hover:bg-[#E4EEEB]'
                              : 'cursor-not-allowed bg-transparent text-[#A3B0AD]'
                        }`}
                      >
                        <span>{cell.dayNumber}</span>
                        {cell.isToday && (
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 h-1 w-1 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-[#2F5952]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-bold text-[#4B5B58]">Jam Tersedia ({tzLabel})</p>
                  <p className="text-[12px] font-semibold text-[#2F5952]">
                    {formatSlotShortDate(selectedDateIso)}
                  </p>
                </div>

                {selectedDayDetails.slots.length === 0 ? (
                  <div className="mt-2 rounded-[12px] bg-[#F7FAF8] px-4 py-3 text-[12.5px] text-[#4B5B58]">
                    Tidak ada jam praktik pada tanggal ini. Silakan pilih tanggal aktif lain di kalender.
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {selectedDayDetails.slots.map((slot) => {
                      const active = selectedTimeStart === slot.start && !slot.full;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={slot.full}
                          aria-pressed={active}
                          aria-label={
                            slot.full
                              ? `Jam ${slot.start} ${tzLabel} penuh`
                              : `Pilih jam ${slot.start} sampai ${slot.end} ${tzLabel}`
                          }
                          onClick={() => onSelectTime(slot.start, slot.end)}
                          className={`h-11 rounded-[10px] font-uwind-mono text-[12.5px] font-bold tabular-nums transition-colors duration-150 lg:h-9.5 ${
                            active
                              ? 'bg-[#2F5952] text-white shadow-xs'
                              : slot.full
                                ? 'cursor-not-allowed bg-[#F7F9F8] text-[#9AA8A5] line-through'
                                : 'bg-[#F2F6F5] text-[#111817] hover:bg-[#E4EEEB]'
                          }`}
                        >
                          {slot.start}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#EDF3F1] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-[12.5px]">
                <p className="truncate font-bold text-[#111817]">
                  {formatCareFullDate(selectedDateIso)}
                </p>
                <p className="font-uwind-mono font-semibold text-[#2F5952] tabular-nums">
                  {hasSelectedOpenSlot
                    ? `${selectedTimeStart} - ${selectedTimeEnd} ${tzLabel} · ${
                        selectedFormat === 'video' ? 'Video Call' : 'Chat'
                      }`
                    : 'Pilih jam yang tersedia'}
                </p>
              </div>

              <button
                type="button"
                disabled={!hasSelectedOpenSlot}
                onClick={onContinueToConfirm}
                className="inline-flex h-11 w-full shrink-0 items-center justify-center rounded-[12px] bg-[#2F5952] px-6 text-[13.5px] font-bold text-white transition-colors duration-150 hover:bg-[#234A42] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                Lanjut ke Konfirmasi
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
