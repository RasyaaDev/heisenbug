import { Link } from 'react-router-dom';
import type { PlanHistoryItem } from '../../types/api';
import { cleanCurhatSnippet } from '../../utils/insightUtils';
import {
  formatDdMm,
  formatDdMmYyyy,
  formatShortDayDateId,
  getEventVisualStyle,
  getMentalLoadText,
  shiftIsoDate,
  type CalendarEventItem,
} from '../../utils/kalenderStorage';
import { getTimezoneShortLabel } from '../../utils/onboardingUtils';
import { loadTutupHariByDate } from '../../utils/tutupHariStorage';

interface KalenderDayDetailViewProps {
  selectedDate: string;
  todayIso: string;
  dayPlan: PlanHistoryItem | null;
  dayEvents: CalendarEventItem[];
  rehatCount: number;
  hydrationCount: number;
  workEnd: string;
  timezone: string;
  onSelectDate: (iso: string) => void;
  onBackToCalendar: () => void;
  onEditCustomEvent: (event: CalendarEventItem, anchorEl?: HTMLElement | null) => void;
  onOpenAddEvent: (anchorEl?: HTMLElement | null) => void;
}

export function KalenderDayDetailView({
  selectedDate,
  todayIso,
  dayPlan,
  dayEvents,
  rehatCount,
  hydrationCount,
  workEnd,
  timezone,
  onSelectDate,
  onBackToCalendar,
  onEditCustomEvent,
  onOpenAddEvent,
}: KalenderDayDetailViewProps) {
  const tzLabel = getTimezoneShortLabel(timezone);
  const yesterdayIso = shiftIsoDate(todayIso, -1);
  const tomorrowIso = shiftIsoDate(todayIso, 1);
  const dayShutdown = loadTutupHariByDate(selectedDate);

  const quickDateTabs = [
    { iso: yesterdayIso, label: `${formatDdMm(yesterdayIso)} · Arsip` },
    { iso: todayIso, label: `${formatDdMm(todayIso)} · Hari Ini` },
    { iso: tomorrowIso, label: `${formatDdMm(tomorrowIso)} · Rencana` },
  ];

  const mainTasks = dayPlan?.main_tasks ?? [];
  const mainDone = mainTasks.filter((t) => t.status === 'done').length;
  const mainRemaining = mainTasks.length - mainDone;
  const customOrCareEvents = dayEvents.filter((e) => e.source === 'custom' || e.source === 'care');

  const totalFocusMinutes = dayPlan
    ? [...dayPlan.main_tasks, ...dayPlan.side_tasks].reduce(
        (acc, t) => acc + t.estimated_minutes,
        0,
      )
    : 0;
  const totalSessions = dayPlan ? dayPlan.main_tasks.length + dayPlan.side_tasks.length : 0;

  const energyLabel =
    dayPlan?.capacity.status === 'overloaded'
      ? 'Padat'
      : dayPlan?.capacity.status === 'tight'
        ? 'Agak Padat'
        : 'Stabil';

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E5EEEC] bg-white px-5 py-3">
        <h1 className="text-[18px] font-bold tracking-[-0.01em] text-[#111817]">
          {formatDdMmYyyy(selectedDate)}
        </h1>

        <div className="inline-flex h-10 max-w-full items-center overflow-x-auto rounded-[9px] bg-[#EEF4F2] p-1">
          {quickDateTabs.map((tab) => {
            const active = selectedDate === tab.iso;
            return (
              <button
                key={tab.iso}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectDate(tab.iso)}
                className={`inline-flex h-8 shrink-0 items-center rounded-[7px] px-3 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-[#111817] shadow-xs'
                    : 'text-[#566562] hover:text-[#111817]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onBackToCalendar}
          className="inline-flex h-10 items-center justify-center rounded-[8px] bg-[#E5B35C] px-4 text-[13px] font-bold text-[#111817] transition-colors hover:bg-[#DDA84C]"
        >
          Kembali ke Kalender
        </button>
      </div>

      <div className="flex flex-col gap-5 rounded-[14px] border border-[#E5EEEC] bg-white p-5 sm:p-6">
        <div className="rounded-[10px] bg-[#EDF5F1] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#2F5952]">
              CURHAT PAGI · {formatShortDayDateId(selectedDate)}
            </span>
            <span className="text-[12px] font-semibold text-[#234A42]">
              Energi: {dayPlan ? energyLabel : 'Belum tercatat'}
            </span>
          </div>
          <p className="mt-2 text-[14px] leading-[22px] text-[#111817]">
            {dayPlan
              ? `"${cleanCurhatSnippet(dayPlan)}"`
              : 'Belum ada curhat atau plan harian pada tanggal ini.'}
          </p>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-[#111817]">
              {mainTasks.length > 0
                ? `Hasil Tugas Utama (${mainDone} Selesai · ${mainRemaining} Aktif)`
                : 'Daftar Tugas & Jadwal Hari Ini'}
            </h2>
            <div className="flex items-center gap-2">
              {selectedDate === todayIso && !dayPlan && (
                <Link
                  to="/dashboard?view=curhat"
                  className="inline-flex h-8 items-center rounded-[9px] bg-[#2F5952] px-3 text-[12px] font-semibold text-white hover:bg-[#244741]"
                >
                  + Curhat ke Piko
                </Link>
              )}
              <button
                type="button"
                data-calendar-trigger="true"
                onClick={(e) => onOpenAddEvent(e.currentTarget)}
                className="inline-flex h-8 items-center rounded-[9px] bg-[#F2F7F5] px-3 text-[12px] font-semibold text-[#234A42] hover:bg-[#E5F2EC]"
              >
                + Tambah Acara
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-col gap-2.5">
            {mainTasks.length === 0 && customOrCareEvents.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[#D5E4DF] bg-[#F9FCFB] px-4 py-8 text-center text-[13.5px] text-[#566562]">
                Belum ada tugas utama atau acara khusus pada {formatDdMmYyyy(selectedDate)}.
              </div>
            ) : (
              <>
                {mainTasks.map((task) => {
                  const isDone = task.status === 'done';
                  const rowBg = isDone ? '#E8F3EE' : '#FBF2DE';
                  const metaColor = isDone ? '#234A42' : '#7A5216';
                  return (
                    <div
                      key={task.id}
                      style={{ backgroundColor: rowBg }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] px-4 py-3.5"
                    >
                      <div>
                        <p
                          style={{ color: metaColor }}
                          className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em]"
                        >
                          {isDone ? 'SELESAI' : 'AKTIF'} · BEBAN {task.mental_load_label.toUpperCase()}{' '}
                          {task.mental_load}/5 · FOKUS {task.estimated_minutes} MNT
                        </p>
                        <p className="mt-1 text-[14.5px] font-bold text-[#111817]">{task.title}</p>
                      </div>
                      <span style={{ color: metaColor }} className="text-[12.5px] font-bold">
                        {isDone ? 'Selesai' : 'Terjadwal'}
                      </span>
                    </div>
                  );
                })}

                {customOrCareEvents.map((evt) => {
                  const style = getEventVisualStyle(evt);
                  return (
                    <div
                      key={evt.id}
                      style={{ backgroundColor: style.bg }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] px-4 py-3.5"
                    >
                      <div>
                        <p
                          style={{ color: style.metaColor }}
                          className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.04em]"
                        >
                          {evt.startTime} - {evt.endTime} {tzLabel} · BEBAN{' '}
                          {getMentalLoadText(evt.mentalLoad).toUpperCase()} {evt.mentalLoad}/5
                        </p>
                        <p className="mt-1 text-[14.5px] font-bold text-[#111817]">{evt.title}</p>
                        {evt.note && (
                          <p className="mt-0.5 text-[12.5px] text-[#4B5B58]">{evt.note}</p>
                        )}
                      </div>
                      {evt.source === 'custom' ? (
                        <button
                          type="button"
                          data-calendar-trigger="true"
                          onClick={(e) => onEditCustomEvent(evt, e.currentTarget)}
                          className="rounded-[9px] bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-[#234A42] hover:bg-white"
                        >
                          Edit Acara
                        </button>
                      ) : (
                        <Link
                          to="/care?view=sessions"
                          className="rounded-[9px] bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-[#234A42] hover:bg-white"
                        >
                          Buka Sesi Care
                        </Link>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
          <div className="flex min-h-[var(--uwind-cal-stat-min-h)] flex-col justify-center rounded-[10px] bg-[#F5F8F7] px-5 py-5">
            <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
              WAKTU FOKUS
            </p>
            <p className="mt-2 text-[20px] font-bold text-[#111817]">
              {totalFocusMinutes} Menit ({totalSessions} Sesi)
            </p>
          </div>

          <div className="flex min-h-[var(--uwind-cal-stat-min-h)] flex-col justify-center rounded-[10px] bg-[#E4F2F7] px-5 py-5">
            <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#1B576C]">
              REHAT DIAMBIL
            </p>
            <p className="mt-2 text-[20px] font-bold text-[#111817]">
              {rehatCount}x Rehat · {hydrationCount} Gelas Air
            </p>
          </div>

          <div className="flex min-h-[var(--uwind-cal-stat-min-h)] flex-col justify-center rounded-[10px] bg-[#E8F3EE] px-5 py-5">
            <p className="font-uwind-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#234A42]">
              TUTUP HARI
            </p>
            <p className="mt-2 text-[20px] font-bold text-[#111817]">
              {dayShutdown
                ? `${dayShutdown.completedTimeLabel} ${tzLabel}`
                : `${workEnd} ${tzLabel}`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
