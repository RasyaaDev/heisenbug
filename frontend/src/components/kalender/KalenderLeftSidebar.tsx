import type { MentalLoadLevel, OnboardingProfile, PlanHistoryItem } from '../../types/api';
import {
  buildMonthGridDates,
  checkSlotRhythmSafety,
  formatDdMmYyyy,
  formatMonthYearId,
  formatShortDayDateId,
  getEventVisualStyle,
  getMentalLoadText,
  getWeekDates,
  parseIsoDateUtc,
  type CalendarCategoryId,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import { getTimezoneShortLabel, normalizeHhmm, normalizeWorkDays } from '../../utils/onboardingUtils';
import { loadTutupHariByDate } from '../../utils/tutupHariStorage';

export type KalenderViewMode = 'week' | 'month' | 'day' | 'add' | 'edit';

export interface KalenderFilters {
  fokus: boolean;
  meeting: boolean;
  rehat: boolean;
  care: boolean;
  showShutdownLine: boolean;
}

export interface EventDraftPreview {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: CalendarCategoryId;
  mentalLoad: MentalLoadLevel;
}

interface KalenderLeftSidebarProps {
  view: KalenderViewMode;
  selectedDate: string;
  todayIso: string;
  miniYear: number;
  miniMonth: number;
  onChangeMiniMonth: (delta: number) => void;
  onSelectDate: (iso: string) => void;
  filters: KalenderFilters;
  onToggleFilter: (key: keyof KalenderFilters) => void;
  onboardingProfile: OnboardingProfile | null;
  timezone: string;
  nextUpcomingEvent: CalendarEventItem | null;
  monthEventsCount: number;
  monthCareCount: number;
  dayPlan: PlanHistoryItem | null;
  dayRehatCount: number;
  dayHydrationCount: number;
  draftPreview: EventDraftPreview;
  onOpenEventDetail: (event: CalendarEventItem) => void;
  onOpenTodayDetail: () => void;
}

const WEEKDAY_MINI = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];
const pikoReminder = '/kalender/mascots/piko-reminder.png';

const CATEGORY_PREVIEW_LABEL: Record<CalendarCategoryId, string> = {
  fokus: 'Fokus',
  meeting: 'Kerja',
  rehat: 'Rehat',
  care: 'Care',
};

export function KalenderLeftSidebar({
  view,
  selectedDate,
  todayIso,
  miniYear,
  miniMonth,
  onChangeMiniMonth,
  onSelectDate,
  filters,
  onToggleFilter,
  onboardingProfile,
  timezone,
  nextUpcomingEvent,
  monthEventsCount,
  monthCareCount,
  dayPlan,
  dayRehatCount,
  dayHydrationCount,
  draftPreview,
  onOpenEventDetail,
  onOpenTodayDetail,
}: KalenderLeftSidebarProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const workStart = normalizeHhmm(onboardingProfile?.work_start, '09:00');
  const workEnd = normalizeHhmm(onboardingProfile?.work_end, '17:00');
  const firstBreak = onboardingProfile?.breaks?.[0]?.start ?? '12:00';
  const workDays = normalizeWorkDays(onboardingProfile?.work_days);
  const workDaysLabel =
    workDays.length === 5 && workDays[0] === 1 && workDays[4] === 5
      ? 'Sen-Jum'
      : workDays.length === 6
        ? 'Sen-Sab'
        : `${workDays.length} hari/pekan`;

  const gridDates = buildMonthGridDates(miniYear, miniMonth);
  const activeWeekSet = new Set(getWeekDates(selectedDate));

  const slotSafety = checkSlotRhythmSafety(
    draftPreview.startTime,
    draftPreview.endTime,
    onboardingProfile,
    timezone,
  );

  const previewStyle = getEventVisualStyle({
    id: 'preview',
    title: draftPreview.title || 'Acara Baru',
    date: draftPreview.date,
    startTime: draftPreview.startTime,
    endTime: draftPreview.endTime,
    category: draftPreview.category,
    mentalLoad: draftPreview.mentalLoad,
    note: '',
    source: 'custom',
  });

  const dayMainDone = dayPlan?.main_tasks.filter((t) => t.status === 'done').length ?? 0;
  const dayMainTotal = dayPlan?.main_tasks.length ?? 0;
  const dayShutdown = loadTutupHariByDate(selectedDate);

  return (
    <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-104px)] lg:w-[272px] lg:overflow-y-auto lg:pr-1">
      <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-bold text-[#111817]">
            {formatMonthYearId(miniYear, miniMonth)}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => onChangeMiniMonth(-1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E5EEEC] text-[13px] font-bold text-[#4B5B58] hover:bg-[#EFF5F1]"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => onChangeMiniMonth(1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E5EEEC] text-[13px] font-bold text-[#4B5B58] hover:bg-[#EFF5F1]"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
          {WEEKDAY_MINI.map((label, idx) => (
            <span
              key={label}
              className={`py-1 text-[11px] font-semibold ${
                idx === 1 ? 'text-[#2F5952]' : 'text-[#6A7B77]'
              }`}
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mt-1 flex flex-col gap-1">
          {Array.from({ length: Math.ceil(gridDates.length / 7) }, (_, rowIdx) => {
            const row = gridDates.slice(rowIdx * 7, rowIdx * 7 + 7);
            const isRowActiveWeek = row.some((iso) => activeWeekSet.has(iso));
            return (
              <div
                key={row[0] ?? rowIdx}
                className={`grid grid-cols-7 items-center rounded-full py-0.5 ${
                  isRowActiveWeek ? 'bg-[#E5F2EC]' : ''
                }`}
              >
                {row.map((iso) => {
                  const dt = parseIsoDateUtc(iso);
                  const inMonth = dt.getUTCMonth() === miniMonth;
                  const isSelected = iso === selectedDate;
                  const isToday = iso === todayIso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => onSelectDate(iso)}
                      className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold transition-colors ${
                        isSelected
                          ? 'bg-[#2F5952] text-white'
                          : isToday
                            ? 'border border-[#2F5952] text-[#2F5952]'
                            : inMonth
                              ? 'text-[#111817] hover:bg-white/70'
                              : 'text-[#9BA9A6] hover:bg-white/60'
                      }`}
                    >
                      {dt.getUTCDate()}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {view === 'add' || view === 'edit' ? (
        <>
          <div className="relative overflow-hidden rounded-[20px] bg-[#2E564F] p-4 text-white">
            <div className="flex items-start gap-3">
              <img src={pikoReminder} alt="Piko" className="h-11 w-11 shrink-0 object-contain" />
              <div>
                <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#A8D5C5]">
                  JAGA RITME KERJA
                </p>
                <p className="mt-0.5 text-[14.5px] font-bold leading-[20px] text-white">
                  {slotSafety.headline}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-[18px] text-[#D7EAE3]">{slotSafety.detail}</p>
          </div>

          <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
            <h3 className="text-[14px] font-bold text-[#111817]">Pratinjau Kartu Jadwal</h3>
            <div
              style={{
                backgroundColor: previewStyle.bg,
                borderColor: previewStyle.border,
              }}
              className="mt-3 rounded-[14px] border p-3.5"
            >
              <p
                style={{ color: previewStyle.metaColor }}
                className="font-uwind-mono text-[10.5px] font-semibold uppercase"
              >
                {draftPreview.startTime} - {draftPreview.endTime} {tzLabel} ·{' '}
                {formatShortDayDateId(draftPreview.date)}
              </p>
              <p className="mt-1 text-[14px] font-bold text-[#111817]">
                {draftPreview.title.trim() || 'Judul acara barumu'}
              </p>
              <p style={{ color: previewStyle.metaColor }} className="mt-1 text-[11.5px] font-semibold">
                Kategori: {CATEGORY_PREVIEW_LABEL[draftPreview.category]} · Beban{' '}
                {getMentalLoadText(draftPreview.mentalLoad)} ({draftPreview.mentalLoad}/5)
              </p>
            </div>
            <p className="mt-3 text-[12px] leading-[18px] text-[#5E6E6B]">
              Pengingat lembut akan muncul 10 menit sebelum acara dimulai.
            </p>
          </div>
        </>
      ) : view === 'month' ? (
        <>
          <div className="relative overflow-hidden rounded-[20px] bg-[#2E564F] p-4 text-white">
            <div className="flex items-start gap-3">
              <img src={pikoReminder} alt="Piko" className="h-11 w-11 shrink-0 object-contain" />
              <div>
                <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#A8D5C5]">
                  RINGKASAN {formatMonthYearId(miniYear, miniMonth).split(' ')[0]?.toUpperCase() ?? 'BULAN'}
                </p>
                <p className="mt-0.5 text-[14.5px] font-bold leading-[20px] text-white">
                  Ritme bulan ini terjaga rapi.
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-[18px] text-[#D7EAE3]">
              {monthEventsCount} jadwal terencana · {monthCareCount} sesi Care terjadwal.
            </p>
            <button
              type="button"
              onClick={onOpenTodayDetail}
              className="mt-3.5 inline-flex h-10 w-full items-center justify-center rounded-[11px] bg-[#E5B35C] text-[13px] font-bold text-[#111817] transition-colors hover:bg-[#DDA84C]"
            >
              Buka Detail Hari Ini
            </button>
          </div>

          <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
            <h3 className="text-[14px] font-bold text-[#111817]">Penanda Beban &amp; Kategori</h3>
            <div className="mt-3 flex flex-col gap-2">
              <div className="rounded-[10px] bg-[#E8F3EE] px-3 py-2 text-[12px] font-semibold text-[#234A42]">
                Fokus / Beban Ringan (1-2/5)
              </div>
              <div className="rounded-[10px] bg-[#FBF2DE] px-3 py-2 text-[12px] font-semibold text-[#7A5216]">
                Meeting / Beban Sedang (3/5)
              </div>
              <div className="rounded-[10px] bg-[#FBECE8] px-3 py-2 text-[12px] font-semibold text-[#8E3522]">
                Prioritas Berat (4-5/5)
              </div>
              <div className="rounded-[10px] bg-[#E4F2F7] px-3 py-2 text-[12px] font-semibold text-[#1B576C]">
                Istirahat &amp; Rehat Fisik
              </div>
              <div className="rounded-[10px] bg-[#E5F2EE] px-3 py-2 text-[12px] font-semibold text-[#234A42]">
                Sesi Psikolog (Care)
              </div>
            </div>
          </div>
        </>
      ) : view === 'day' ? (
        <>
          <div className="relative overflow-hidden rounded-[20px] bg-[#2E564F] p-4 text-white">
            <div className="flex items-start gap-3">
              <img src={pikoReminder} alt="Piko" className="h-11 w-11 shrink-0 object-contain" />
              <div>
                <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#A8D5C5]">
                  {selectedDate < todayIso
                    ? 'ARSIP HARI LAMPAU'
                    : selectedDate === todayIso
                      ? 'RINGKASAN HARI INI'
                      : 'RENCANA MENDATANG'}
                </p>
                <p className="mt-0.5 text-[14.5px] font-bold leading-[20px] text-white">
                  {formatDdMmYyyy(selectedDate)}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-[18px] text-[#D7EAE3]">
              {dayMainTotal > 0
                ? `${dayMainDone} dari ${dayMainTotal} tugas utama selesai · ${dayRehatCount}x rehat · ${dayHydrationCount} gelas air.`
                : `Belum ada plan utama tersimpan · ${dayRehatCount}x rehat · batas tutup hari ${workEnd} ${tzLabel}.`}
            </p>
          </div>

          <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
            <h3 className="text-[14px] font-bold text-[#111817]">Refleksi Tutup Hari</h3>
            <div className="mt-3 rounded-[14px] bg-[#E8F3EE] p-3.5">
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#234A42]">
                {dayShutdown?.reflection ? 'YANG BIKIN LEGA HARI ITU' : 'RINGKASAN PIKO'}
              </p>
              <p className="mt-1.5 text-[12.5px] leading-[19px] text-[#223531]">
                {dayShutdown?.reflection
                  ? `"${dayShutdown.reflection}"`
                  : dayPlan?.ai_summary
                    ? `"${dayPlan.ai_summary}"`
                    : 'Belum ada catatan refleksi pada tanggal ini. Tutup harimu lewat Ritual Tutup Hari agar terekam rapi.'}
              </p>
            </div>
            <div className="mt-3 rounded-[14px] bg-[#F5F8F7] p-3.5">
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
                RITME HARIAN
              </p>
              <p className="mt-1 text-[12.5px] leading-[18px] text-[#354643]">
                Jam kerja {workStart}-{workEnd} {tzLabel} dengan jeda utama mulai {firstBreak} {tzLabel}.
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-[20px] bg-[#2E564F] p-4 text-white">
            <div className="flex items-start gap-3">
              <img src={pikoReminder} alt="Piko" className="h-11 w-11 shrink-0 object-contain" />
              <div className="min-w-0">
                <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#A8D5C5]">
                  PENGINGAT JADWAL
                </p>
                <p className="mt-0.5 truncate text-[14.5px] font-bold leading-[20px] text-white">
                  {nextUpcomingEvent ? nextUpcomingEvent.title : 'Belum ada jadwal padat'}
                </p>
              </div>
            </div>
            <p className="mt-2.5 font-uwind-mono text-[11.5px] text-[#D7EAE3]">
              {nextUpcomingEvent
                ? `${nextUpcomingEvent.startTime}-${nextUpcomingEvent.endTime} ${tzLabel} · Beban ${getMentalLoadText(nextUpcomingEvent.mentalLoad)} ${nextUpcomingEvent.mentalLoad}/5`
                : `Jam aktif ${workStart}-${workEnd} ${tzLabel} masih longgar`}
            </p>
            <button
              type="button"
              onClick={() => {
                if (nextUpcomingEvent) {
                  onOpenEventDetail(nextUpcomingEvent);
                } else {
                  onOpenTodayDetail();
                }
              }}
              className="mt-3.5 inline-flex h-10 w-full items-center justify-center rounded-[11px] bg-[#E5B35C] text-[13px] font-bold text-[#111817] transition-colors hover:bg-[#DDA84C]"
            >
              {nextUpcomingEvent ? 'Buka Detail Acara' : 'Buka Detail Hari Ini'}
            </button>
          </div>

          <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
            <h3 className="text-[14px] font-bold text-[#111817]">Filter Kategori</h3>
            <div className="mt-3 flex flex-col gap-2.5">
              {(
                [
                  { key: 'fokus', label: 'Sesi Fokus & Tugas Utama' },
                  { key: 'meeting', label: 'Meeting & Jadwal Kerja' },
                  { key: 'rehat', label: 'Istirahat & Rehat Fisik' },
                  { key: 'care', label: 'Sesi Psikolog (Care)' },
                  { key: 'showShutdownLine', label: `Batas Tutup Hari (${workEnd})` },
                ] as const
              ).map((row) => {
                const checked = filters[row.key];
                return (
                  <label
                    key={row.key}
                    className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#111817]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleFilter(row.key)}
                      className="h-4 w-4 rounded border-[#B7CBC5] accent-[#2F5952]"
                    />
                    <span className={checked ? 'text-[#111817]' : 'text-[#6A7B77]'}>
                      {row.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="rounded-[20px] border border-[#E5EEEC] bg-white p-4">
            <h3 className="text-[14px] font-bold text-[#111817]">Ritme Kerja Aktif</h3>
            <p className="mt-1.5 font-uwind-mono text-[11.5px] text-[#4B5B58]">
              {workDaysLabel} · {workStart}-{workEnd} {tzLabel} · Rehat {firstBreak}
            </p>
          </div>
        </>
      )}
    </aside>
  );
}
