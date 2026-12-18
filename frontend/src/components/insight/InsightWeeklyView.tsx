import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  WEEKLY_MOOD_LIST,
  getMoodMeta,
  type WeekDaySlot,
  type WeeklyInsightSummary,
} from '../../utils/insightUtils';

interface InsightWeeklyViewProps {
  summary: WeeklyInsightSummary;
  todayIso: string;
  canGoNextWeek: boolean;
  loading: boolean;
  exportingPdf?: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onSwitchToHistory: () => void;
  onExportSummary: () => void;
}

interface ChartPoint {
  x: number;
  y: number;
  dayIndex: number;
  day: WeekDaySlot;
}

interface EmptyDayStatus {
  short: string;
  detail: string;
  tone: 'missed' | 'today' | 'future';
}

const CHART_WIDTH = 420;
const CHART_HEIGHT = 180;
const PLOT_LEFT = 0;
const PLOT_RIGHT = 420;
const DAY_X_STEP = 60;
const DAY_X_START = 30;
const PLOT_TOP = 26;
const PLOT_BOTTOM = 150;
const Y_SCALE_LEVELS = [5, 4, 3, 2, 1] as const;

function xForDayIndex(index: number): number {
  return DAY_X_START + index * DAY_X_STEP;
}

function yForLoadScore(score: number): number {
  const clamped = Math.max(1, Math.min(5, score));
  return PLOT_BOTTOM - ((clamped - 1) / 4) * (PLOT_BOTTOM - PLOT_TOP);
}

function getEmptyDayStatus(isoDate: string, todayIso: string): EmptyDayStatus {
  if (isoDate < todayIso) {
    return {
      short: 'Terlewat',
      detail: 'Hari ini terlewat tanpa catatan perasaan atau beban harian.',
      tone: 'missed',
    };
  }
  if (isoDate === todayIso) {
    return {
      short: 'Belum diisi',
      detail: 'Hari ini belum diisi. Catat perasaanmu di Tutup Hari atau buat plan di Beranda.',
      tone: 'today',
    };
  }
  return {
    short: 'Belum tiba',
    detail: 'Hari ini belum berlangsung.',
    tone: 'future',
  };
}

function buildSmoothCurvePath(points: ChartPoint[]): string {
  const firstPoint = points[0];
  if (!firstPoint) return '';
  if (points.length === 1) {
    return `M ${Math.max(PLOT_LEFT + 6, firstPoint.x - 36)} ${firstPoint.y} Q ${firstPoint.x} ${firstPoint.y - 3} ${Math.min(PLOT_RIGHT - 6, firstPoint.x + 36)} ${firstPoint.y}`;
  }
  let d = `M ${firstPoint.x.toFixed(1)} ${firstPoint.y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (!p1 || !p2) continue;
    const p0 = points[Math.max(0, i - 1)] ?? p1;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(PLOT_TOP, Math.min(PLOT_BOTTOM, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(PLOT_TOP, Math.min(PLOT_BOTTOM, p2.y - (p3.y - p1.y) / 6));

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function InsightWeeklyView({
  summary,
  todayIso,
  canGoNextWeek,
  loading,
  exportingPdf = false,
  onPrevWeek,
  onNextWeek,
  onSwitchToHistory,
  onExportSummary,
}: InsightWeeklyViewProps) {
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [draggingChart, setDraggingChart] = useState(false);
  const plotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedIso(null);
  }, [summary.week.startIso]);

  const focusedDay = useMemo<WeekDaySlot | null>(() => {
    if (selectedIso) {
      const matched = summary.days.find((d) => d.isoDate === selectedIso);
      if (matched) return matched;
    }
    if (summary.peakDay) return summary.peakDay;
    const firstMoodDay = summary.days.find((d) => d.mood !== null);
    if (firstMoodDay) return firstMoodDay;
    const todaySlot = summary.days.find((d) => d.isoDate === todayIso);
    return todaySlot ?? summary.days[0] ?? null;
  }, [selectedIso, summary.days, summary.peakDay, todayIso]);

  const focusedDayIndex = useMemo(() => {
    if (!focusedDay) return -1;
    return summary.days.findIndex((d) => d.isoDate === focusedDay.isoDate);
  }, [focusedDay, summary.days]);

  const chartPoints = useMemo<ChartPoint[]>(() => {
    const pts: ChartPoint[] = [];
    summary.days.forEach((day, idx) => {
      if (day.loadScore === null) return;
      pts.push({
        x: xForDayIndex(idx),
        y: yForLoadScore(day.loadScore),
        dayIndex: idx,
        day,
      });
    });
    return pts;
  }, [summary.days]);

  const curvePath = useMemo(() => buildSmoothCurvePath(chartPoints), [chartPoints]);
  const areaPath = useMemo(() => {
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    if (!first || !last || !curvePath) return '';
    if (chartPoints.length === 1) {
      const leftX = Math.max(PLOT_LEFT + 6, first.x - 36);
      const rightX = Math.min(PLOT_RIGHT - 6, first.x + 36);
      return `${curvePath} L ${rightX} ${PLOT_BOTTOM + 12} L ${leftX} ${PLOT_BOTTOM + 12} Z`;
    }
    return `${curvePath} L ${last.x.toFixed(1)} ${PLOT_BOTTOM + 12} L ${first.x.toFixed(1)} ${PLOT_BOTTOM + 12} Z`;
  }, [chartPoints, curvePath]);

  const focusedPoint = useMemo(() => {
    if (!focusedDay) return null;
    return chartPoints.find((p) => p.day.isoDate === focusedDay.isoDate) ?? null;
  }, [chartPoints, focusedDay]);

  const focusedMoodMeta = focusedDay?.mood ? getMoodMeta(focusedDay.mood) : null;
  const focusedEmptyStatus = focusedDay
    ? getEmptyDayStatus(focusedDay.isoDate, todayIso)
    : null;

  const dominantMascot = summary.dominantMood?.mascot ?? '/insight/mascots/mood-lega.png';
  const correlationMascot =
    summary.peakDay && (summary.peakDay.loadScore ?? 0) >= 3.5
      ? '/insight/mascots/mood-capek.png'
      : '/insight/mascots/mood-lega.png';

  function selectDayFromClientX(clientX: number) {
    const plotEl = plotRef.current;
    if (!plotEl || summary.days.length === 0) return;
    const rect = plotEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    const rawIdx = Math.floor(ratio * summary.days.length);
    const clampedIdx = Math.max(0, Math.min(summary.days.length - 1, rawIdx));
    const targetDay = summary.days[clampedIdx];
    if (targetDay) {
      setSelectedIso(targetDay.isoDate);
    }
  }

  function handleChartPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingChart(true);
    selectDayFromClientX(event.clientX);
  }

  function handleChartPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!draggingChart) return;
    selectDayFromClientX(event.clientX);
  }

  function handleChartPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDraggingChart(false);
  }

  function handleChartKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (summary.days.length === 0) return;
    const currentIdx = focusedDayIndex >= 0 ? focusedDayIndex : 0;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const nextDay = summary.days[Math.min(summary.days.length - 1, currentIdx + 1)];
      if (nextDay) setSelectedIso(nextDay.isoDate);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prevDay = summary.days[Math.max(0, currentIdx - 1)];
      if (prevDay) setSelectedIso(prevDay.isoDate);
    }
  }

  const activeGuidePct =
    focusedDayIndex >= 0 ? ((focusedDayIndex + 0.5) / Math.max(1, summary.days.length)) * 100 : null;
  const focusedYPct = focusedPoint ? (focusedPoint.y / CHART_HEIGHT) * 100 : null;

  return (
    <div className="flex w-full flex-col gap-3.5">
      <section
        className="relative overflow-hidden rounded-[20px] border border-[#D8E7E1] px-5 py-3 sm:px-6 sm:py-[var(--uwind-insight-hero-py)]"
        style={{
          background: 'linear-gradient(125deg, #ECF5F0 0%, #E7F2ED 54%, #CFE6DE 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-14 h-[180px] w-[260px] rounded-full bg-[#B9DCD2] opacity-45 blur-[55px]"
        />

        <div className="relative z-10 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-2.5">
            <h1 className="flex flex-wrap items-center gap-2 text-[19px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111817] sm:text-[22px]">
              <span>Cerita minggu ini,</span>
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#356059]/30 bg-white px-2.5 text-[12px] font-bold text-[#234A42] shadow-xs">
                <img
                  src="/insight/mascots/mood-lega.png"
                  alt=""
                  width={16}
                  height={16}
                  className="h-4 w-4 object-contain"
                />
                <span>7 Hari</span>
              </span>
              <span>rasa &amp; ritmemu.</span>
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex h-10 items-center gap-1 rounded-[10px] border border-[#D8E7E1] bg-white px-1 sm:h-9">
                <button
                  type="button"
                  aria-label="Minggu sebelumnya"
                  onClick={onPrevWeek}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] text-[13px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1] sm:h-7 sm:w-7"
                >
                  &lt;
                </button>
                <span className="px-2 font-uwind-mono text-[11.5px] font-semibold text-[#111817]">
                  {summary.week.rangeLabel}
                </span>
                <button
                  type="button"
                  aria-label="Minggu berikutnya"
                  disabled={!canGoNextWeek}
                  onClick={onNextWeek}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] text-[13px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1] disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
                >
                  &gt;
                </button>
              </div>

              <div
                role="tablist"
                aria-label="Tampilan Insight"
                className="inline-flex h-9 items-center rounded-[10px] bg-[#D5E6DF] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected="true"
                  className="inline-flex h-7 items-center rounded-[8px] bg-white px-3 text-[12px] font-semibold text-[#111817] shadow-xs"
                >
                  Ringkasan Minggu
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected="false"
                  onClick={onSwitchToHistory}
                  className="inline-flex h-7 items-center rounded-[8px] px-3 text-[12px] font-semibold text-[#3B554F] transition-colors hover:text-[#111817]"
                >
                  Riwayat Curhat
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 lg:justify-end">
            <img
              src="/insight/mascots/piko-hero.webp"
              alt="Piko membawa papan catatan mingguan"
              width={70}
              height={70}
              className="h-[62px] w-auto shrink-0 object-contain drop-shadow-sm sm:h-[var(--uwind-insight-piko-h)]"
            />
            <button
              type="button"
              disabled={exportingPdf}
              onClick={onExportSummary}
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[10px] border border-[#D4E4DE] bg-white px-3.5 text-[12.5px] font-semibold text-[#111817] shadow-xs transition-colors hover:bg-[#F7FAF9] disabled:cursor-wait disabled:opacity-65"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 4v11m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{exportingPdf ? 'Menyiapkan PDF...' : 'Unduh Ringkasan PDF'}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
        <section className="flex flex-col justify-between rounded-[20px] border border-[#E3ECEA] bg-white p-4 sm:p-5">
          <div>
            <h2 className="text-[17px] font-bold leading-[22px] tracking-[-0.01em] text-[#111817]">
              Bagaimana perasaanmu 7 hari terakhir?
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Dihitung dari catatan curhat &amp; progres plan harianmu (Sen - Min).
            </p>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-[15px] border border-[#DCEAE4] bg-[#F2F8F5] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#E2EEE9] bg-white">
                  <img
                    src={dominantMascot}
                    alt={summary.dominantMood?.label ?? 'Piko'}
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#356059]">
                    PALING SERING MUNCUL
                  </p>
                  <p className="mt-0.5 truncate text-[14.5px] font-bold text-[#111817]">
                    {summary.dominantMood && summary.dominantCount > 0
                      ? `${summary.dominantMood.label} · ${summary.dominantCount} dari ${summary.loggedDaysCount} hari`
                      : loading
                        ? 'Memuat catatan...'
                        : 'Belum ada catatan minggu ini'}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-[16.5px] text-[#4E615D]">
                    {summary.dominantSubcopy}
                  </p>
                </div>
              </div>

              <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#2E564F] px-3 font-uwind-mono text-[11.5px] font-bold text-white">
                {summary.dominantPercent}%
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-1.5">
              {WEEKLY_MOOD_LIST.map((meta) => {
                const count = summary.moodCounts[meta.id];
                const pct =
                  summary.loggedDaysCount > 0
                    ? Math.round((count / summary.loggedDaysCount) * 100)
                    : 0;
                return (
                  <div
                    key={meta.id}
                    className="flex items-center gap-2.5 rounded-[10px] bg-[#F8FBFA] px-2.5 py-1.5"
                  >
                    <img
                      src={meta.mascot}
                      alt={meta.label}
                      width={24}
                      height={24}
                      className={`h-6 w-6 shrink-0 object-contain ${count === 0 ? 'opacity-45 grayscale' : ''}`}
                    />
                    <span
                      className={`w-[70px] shrink-0 text-[12.5px] font-semibold ${
                        count === 0 ? 'text-[#566562]' : 'text-[#111817]'
                      }`}
                    >
                      {meta.label}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EFED]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: meta.barColor,
                        }}
                      />
                    </div>
                    <span
                      className={`w-[46px] shrink-0 text-right font-uwind-mono text-[11.5px] font-semibold ${
                        count === 0 ? 'text-[#566562]' : 'text-[#111817]'
                      }`}
                    >
                      {count} hari
                    </span>
                    <span
                      className="inline-flex w-[42px] shrink-0 items-center justify-center rounded-full py-0.5 font-uwind-mono text-[10.5px] font-semibold"
                      style={{
                        backgroundColor: count > 0 ? meta.pillBg : '#EEF2F1',
                        color: count > 0 ? meta.pillText : '#566562',
                      }}
                    >
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 rounded-[14px] border border-[#E5EEEC] bg-[#FBFDFC] px-3.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
                JEJAK PERASAAN HARIAN (SEN - MIN)
              </p>
              <span className="text-[11px] font-medium text-[#566562]">
                Klik hari untuk sinkron ke grafik beban
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-7 gap-1.5">
              {summary.days.map((day) => {
                const moodMeta = day.mood ? getMoodMeta(day.mood) : null;
                const emptyStatus = getEmptyDayStatus(day.isoDate, todayIso);
                const isFocused = focusedDay?.isoDate === day.isoDate;
                const isHeavy = (day.loadScore ?? 0) >= 3.8;

                return (
                  <button
                    key={day.isoDate}
                    type="button"
                    aria-pressed={isFocused}
                    title={
                      moodMeta
                        ? `${day.axisLabel}: ${moodMeta.label}${day.loadScore !== null ? ` · Beban ${day.loadScore}/5` : ''}`
                        : `${day.axisLabel}: ${emptyStatus.short}`
                    }
                    onClick={() => setSelectedIso(day.isoDate)}
                    className={`flex flex-col items-center gap-0.5 rounded-[11px] border px-1 py-1.5 transition-colors ${
                      isFocused
                        ? isHeavy
                          ? 'border-[#C65537] bg-[#FEF6F2]'
                          : 'border-[#356059] bg-[#EFF6F3]'
                        : 'border-transparent hover:border-[#DCE8E4] hover:bg-[#F2F7F5]'
                    }`}
                  >
                    {moodMeta ? (
                      <img
                        src={moodMeta.mascot}
                        alt={`${day.shortDay}: ${moodMeta.label}`}
                        width={28}
                        height={28}
                        className="h-7 w-7 object-contain"
                      />
                    ) : (
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full border border-dashed text-[11px] font-bold ${
                          emptyStatus.tone === 'today'
                            ? 'border-[#C89B49] bg-[#FBF6E8] text-[#7A5216]'
                            : 'border-[#C7D6D2] bg-white text-[#566562]'
                        }`}
                      >
                        -
                      </span>
                    )}
                    <span
                      className={`text-[10.5px] font-bold ${
                        isFocused
                          ? isHeavy
                            ? 'text-[#9A3C22]'
                            : 'text-[#234A42]'
                          : 'text-[#111817]'
                      }`}
                    >
                      {day.shortDay}
                    </span>
                    <span
                      className={`max-w-full truncate text-[9.5px] font-semibold leading-[12px] ${
                        moodMeta
                          ? 'text-[#356059]'
                          : emptyStatus.tone === 'today'
                            ? 'text-[#7A5216]'
                            : 'text-[#566562]'
                      }`}
                    >
                      {moodMeta ? moodMeta.label : emptyStatus.short}
                    </span>
                  </button>
                );
              })}
            </div>

            {focusedDay && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E5EEEC] bg-white px-3 py-2 text-[11.5px]">
                <span className="text-[#4B5B58]">
                  <strong className="font-bold text-[#111817]">{focusedDay.axisLabel}:</strong>{' '}
                  {focusedMoodMeta ? (
                    <>
                      Perasaan <strong className="text-[#234A42]">{focusedMoodMeta.label}</strong>
                      {focusedDay.loadScore !== null
                        ? ` · Beban ${focusedDay.loadScore}/5 (${focusedDay.loadLabel})`
                        : ' · Beban harian belum tercatat'}
                    </>
                  ) : (
                    focusedEmptyStatus?.detail
                  )}
                </span>

                {!focusedMoodMeta && focusedDay.isoDate === todayIso && (
                  <Link
                    to="/tutup-hari"
                    className="shrink-0 font-semibold text-[#356059] underline hover:text-[#234A42]"
                  >
                    Isi Tutup Hari
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[20px] border border-[#E3ECEA] bg-white p-4 sm:p-5">
          <div className="flex flex-1 flex-col">
            <h2 className="text-[17px] font-bold leading-[22px] tracking-[-0.01em] text-[#111817]">
              Hari apa beban mental terasa paling berat?
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#566562]">
              Skala 1 (Santai) sampai 5 (Berat). Klik atau geser grafik untuk membaca tiap hari.
            </p>

            <div className="relative mt-3 flex flex-1 flex-col justify-between rounded-[16px] border border-[#E6EFEC] bg-[#FCFDFD] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <circle cx="16" cy="16" r="12" stroke="#E5EEEC" strokeWidth="4" />
                    <path
                      d="M16 4 A12 12 0 0 1 28 16"
                      stroke="#DFAA54"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M28 16 A12 12 0 0 1 16 28"
                      stroke="#2F5E56"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M16 28 A12 12 0 0 1 6 9"
                      stroke="#C67B5A"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div>
                    <p className="text-[13px] font-bold leading-[17px] text-[#111817]">
                      Ritme Beban
                    </p>
                    <p className="text-[12px] text-[#566562]">
                      {summary.loggedDaysCount > 0
                        ? `Rata-rata ${summary.averageLoad.toFixed(1)} / 5`
                        : 'Belum ada data minggu ini'}
                    </p>
                  </div>
                </div>

                {focusedDay && (
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="relative flex items-center gap-2.5 rounded-[14px] border border-[#E4ECEA] bg-white px-3 py-2 shadow-xs">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-[9px] ${
                          focusedDay.loadScore !== null && focusedDay.loadScore >= 3.8
                            ? 'bg-[#FBECE8] text-[#9A3C22]'
                            : focusedDay.loadScore !== null
                              ? 'bg-[#E5F2EC] text-[#234A42]'
                              : 'bg-[#F2F6F5] text-[#566562]'
                        }`}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M3 17l6-6 4 4 8-8M15 7h6v6"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <div>
                        <p className="text-[12px] font-bold leading-[16px] text-[#111817]">
                          {summary.peakDay?.isoDate === focusedDay.isoDate &&
                          focusedDay.loadScore !== null
                            ? 'Puncak'
                            : 'Terpilih'}{' '}
                          · {focusedDay.axisLabel}
                        </p>
                        <p className="text-[11px] font-medium text-[#566562]">
                          {focusedDay.loadScore !== null
                            ? `Skala ${focusedDay.loadScore}/5 · ${focusedDay.loadLabel}${
                                focusedMoodMeta ? ` · ${focusedMoodMeta.label}` : ''
                              }`
                            : `${focusedEmptyStatus?.short ?? 'Kosong'}${
                                focusedMoodMeta ? ` · ${focusedMoodMeta.label}` : ' · Beban belum tercatat'
                              }`}
                        </p>
                      </div>
                      {focusedDay.loadScore !== null && focusedDay.loadScore >= 3.8 && (
                        <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#C64527] text-[10px] font-bold text-white">
                          !
                        </span>
                      )}
                    </div>

                    {summary.recoveryDay && summary.recoveryDay.loadScore !== null && (
                      <div className="rounded-[12px] border border-[#E4EEEC] bg-white px-2.5 py-1.5 text-right shadow-xs">
                        <p className="text-[10.5px] font-semibold text-[#566562]">Pemulihan</p>
                        <span className="mt-0.5 inline-flex rounded-full bg-[#E5F2EC] px-2 py-0.5 text-[11px] font-semibold text-[#234A42]">
                          {summary.recoveryDay.axisLabel} turun ke {summary.recoveryDay.loadScore}/5
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-2 w-full">
                <div className="flex items-stretch">
                  <div
                    aria-hidden="true"
                    className="relative w-7 shrink-0 select-none border-r border-[#DCE8E4] pr-2 text-right font-uwind-mono text-[11px] font-semibold text-[#566562]"
                  >
                    {Y_SCALE_LEVELS.map((level) => {
                      const pct = (yForLoadScore(level) / CHART_HEIGHT) * 100;
                      return (
                        <span
                          key={level}
                          style={{ top: `${pct}%` }}
                          className="absolute right-2 -translate-y-1/2 leading-none"
                        >
                          {level}
                        </span>
                      );
                    })}
                  </div>

                  <div
                    ref={plotRef}
                    tabIndex={0}
                    role="slider"
                    aria-label="Grafik interaktif beban mental mingguan skala 1 sampai 5"
                    aria-valuemin={1}
                    aria-valuemax={7}
                    aria-valuenow={focusedDayIndex >= 0 ? focusedDayIndex + 1 : 1}
                    aria-valuetext={
                      focusedDay
                        ? focusedDay.loadScore !== null
                          ? `${focusedDay.axisLabel}, skala ${focusedDay.loadScore} dari 5`
                          : `${focusedDay.axisLabel}, ${focusedEmptyStatus?.short ?? 'belum diisi'}`
                        : undefined
                    }
                    onPointerDown={handleChartPointerDown}
                    onPointerMove={handleChartPointerMove}
                    onPointerUp={handleChartPointerUp}
                    onPointerCancel={handleChartPointerUp}
                    onKeyDown={handleChartKeyDown}
                    style={{ touchAction: 'none' }}
                    className={`relative h-[var(--uwind-insight-chart-h)] min-w-0 flex-1 select-none rounded-[10px] outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356059] ${
                      draggingChart ? 'cursor-grabbing' : 'cursor-pointer'
                    }`}
                  >
                    <svg
                      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="pointer-events-none block h-full w-full"
                    >
                      <defs>
                        <linearGradient id="uwindLoadStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#659B8F" />
                          <stop offset="52%" stopColor="#B8563A" />
                          <stop offset="100%" stopColor="#2B5B51" />
                        </linearGradient>
                        <linearGradient id="uwindLoadFill" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#5E9588" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#5E9588" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {Y_SCALE_LEVELS.map((level) => {
                        const yLine = yForLoadScore(level);
                        return (
                          <line
                            key={level}
                            x1={PLOT_LEFT}
                            y1={yLine}
                            x2={PLOT_RIGHT}
                            y2={yLine}
                            stroke="#EAF1EE"
                            strokeWidth="1"
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })}

                      {summary.days.map((day, idx) => {
                        const x = xForDayIndex(idx);
                        return (
                          <line
                            key={day.isoDate}
                            x1={x}
                            y1={PLOT_TOP - 4}
                            x2={x}
                            y2={PLOT_BOTTOM + 12}
                            stroke="#F0F5F3"
                            strokeWidth="1"
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })}

                      {chartPoints.length > 0 ? (
                        <>
                          <path d={areaPath} fill="url(#uwindLoadFill)" />
                          <path
                            d={curvePath}
                            fill="none"
                            stroke="url(#uwindLoadStroke)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        </>
                      ) : (
                        <line
                          x1={PLOT_LEFT + 12}
                          y1={yForLoadScore(2)}
                          x2={PLOT_RIGHT - 12}
                          y2={yForLoadScore(2)}
                          stroke="#C9DAD5"
                          strokeWidth="2"
                          strokeDasharray="6 6"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </svg>

                    {activeGuidePct !== null && (
                      <div
                        aria-hidden="true"
                        style={{ left: `${activeGuidePct}%` }}
                        className={`pointer-events-none absolute bottom-3 top-3 -translate-x-1/2 border-l border-dashed ${
                          focusedPoint ? 'border-[#C65537]' : 'border-[#8CA39D]'
                        }`}
                      />
                    )}

                    {focusedPoint && focusedYPct !== null && activeGuidePct !== null && (
                      <div
                        aria-hidden="true"
                        style={{
                          top: `${focusedYPct}%`,
                          width: `${activeGuidePct}%`,
                        }}
                        className="pointer-events-none absolute left-0 -translate-y-1/2 border-t border-dashed border-[#D99B84]"
                      />
                    )}

                    {chartPoints.map((pt) => {
                      const leftPct = ((pt.dayIndex + 0.5) / Math.max(1, summary.days.length)) * 100;
                      const topPct = (pt.y / CHART_HEIGHT) * 100;
                      const isFocusedPt = focusedPoint?.day.isoDate === pt.day.isoDate;
                      return (
                        <span
                          key={pt.day.isoDate}
                          aria-hidden="true"
                          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                          className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                            draggingChart ? '' : 'transition-[transform,border-color] duration-150'
                          } ${
                            isFocusedPt
                              ? 'z-20 flex h-4 w-4 items-center justify-center border-[2.5px] border-[#C65537] bg-white shadow-xs'
                              : 'z-10 h-2.5 w-2.5 border-2 border-[#356059] bg-white'
                          }`}
                        >
                          {isFocusedPt && <span className="h-1.5 w-1.5 rounded-full bg-[#C65537]" />}
                        </span>
                      );
                    })}

                    {focusedPoint && focusedYPct !== null && activeGuidePct !== null && (
                      <div
                        aria-hidden="true"
                        style={{
                          left: `${Math.max(12, Math.min(88, activeGuidePct))}%`,
                          top: `${focusedYPct < 30 ? focusedYPct + 14 : focusedYPct - 16}%`,
                        }}
                        className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-[#162220] px-2.5 py-1 font-uwind-mono text-[11px] font-bold text-white shadow-sm"
                      >
                        {focusedPoint.day.loadScore?.toFixed(1)} / 5
                      </div>
                    )}

                    {chartPoints.length === 0 && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="rounded-[10px] bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-[#566562]">
                          Belum ada catatan beban mental di minggu ini
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-1.5 grid grid-cols-7 pl-7 text-center">
                  {summary.days.map((day) => {
                    const isFocused = focusedDay?.isoDate === day.isoDate;
                    const hasScore = day.loadScore !== null;
                    return (
                      <button
                        key={day.isoDate}
                        type="button"
                        aria-pressed={isFocused}
                        onClick={() => setSelectedIso(day.isoDate)}
                        className={`mx-auto inline-flex items-center justify-center rounded-full px-2 py-1 text-[11px] transition-colors ${
                          isFocused
                            ? hasScore
                              ? 'bg-[#FBECE8] font-bold text-[#9A3C22]'
                              : 'bg-[#EFF6F3] font-bold text-[#234A42]'
                            : hasScore
                              ? 'font-semibold text-[#111817] hover:bg-[#EFF5F1]'
                              : 'font-medium text-[#566562] hover:bg-[#F2F7F5]'
                        }`}
                      >
                        {day.axisLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3 rounded-[14px] border border-[#F0D9D0] bg-[#FBECE8] px-3.5 py-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-white">
              <img
                src={correlationMascot}
                alt="Ekspresi Piko"
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
            </div>
            <div>
              <p className="font-uwind-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#8E3B25]">
                KAITAN BEBAN &amp; PERASAAN
              </p>
              <p className="mt-0.5 text-[12.5px] leading-[18px] text-[#4E2A20]">
                {summary.loadMoodCorrelation}
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-[20px] border border-[#D4E6DF] bg-[#ECF5F0] p-5">
          <div>
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#2F5E56] shadow-xs">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
                  <path
                    d="M12 7v5l3 2"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div>
                <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#2F5E56]">
                  POLA ENERGI TERBAIK
                </p>
                <h3 className="mt-0.5 text-[17px] font-bold leading-[23px] text-[#111817]">
                  {summary.bestEnergyTitle}
                </h3>
              </div>
            </div>
            <p className="mt-3 text-[13.5px] leading-[21px] text-[#354E48]">
              {summary.bestEnergyBody}
            </p>
          </div>

          <div className="mt-4 rounded-[12px] border border-[#D7E7E1] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#234A42]">
            {summary.bestEnergyFooter}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[20px] border border-[#D2E4ED] bg-[#ECF5F9] p-5">
          <div>
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#1B576C] shadow-xs">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M19 5C11 5 6 10 6 19c9 0 13-5 13-14Z"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M6 19c2.5-3 6-6 10-8"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <div>
                <p className="font-uwind-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#1B576C]">
                  KAITAN REHAT &amp; PERASAAN
                </p>
                <h3 className="mt-0.5 text-[17px] font-bold leading-[23px] text-[#111817]">
                  {summary.rehatInsightTitle}
                </h3>
              </div>
            </div>
            <p className="mt-3 text-[13.5px] leading-[21px] text-[#284855]">
              {summary.rehatInsightBody}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#D4E5EE] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#1B4F61]">
            <span>{summary.rehatInsightFooter}</span>
            {summary.totalRehatSessions === 0 && (
              <Link to="/rehat" className="text-[#1B576C] underline hover:opacity-80">
                Buka Ruang Rehat
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
