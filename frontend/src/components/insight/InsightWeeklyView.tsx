import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  WEEKLY_MOOD_LIST,
  getMoodMeta,
  type WeekDaySlot,
  type WeeklyInsightSummary,
} from '../../utils/insightUtils';

interface InsightWeeklyViewProps {
  summary: WeeklyInsightSummary;
  canGoNextWeek: boolean;
  loading: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onSwitchToHistory: () => void;
  onExportSummary: () => void;
}

interface ChartPoint {
  x: number;
  y: number;
  day: WeekDaySlot;
}

function buildSmoothCurvePath(points: ChartPoint[]): string {
  const firstPoint = points[0];
  if (!firstPoint) return '';
  if (points.length === 1) {
    return `M ${Math.max(16, firstPoint.x - 45)} ${firstPoint.y} Q ${firstPoint.x} ${firstPoint.y - 4} ${Math.min(444, firstPoint.x + 45)} ${firstPoint.y}`;
  }
  let d = `M ${firstPoint.x.toFixed(1)} ${firstPoint.y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (!p1 || !p2) continue;
    const p0 = points[Math.max(0, i - 1)] ?? p1;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(20, Math.min(158, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(20, Math.min(158, p2.y - (p3.y - p1.y) / 6));

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function InsightWeeklyView({
  summary,
  canGoNextWeek,
  loading,
  onPrevWeek,
  onNextWeek,
  onSwitchToHistory,
  onExportSummary,
}: InsightWeeklyViewProps) {
  const [selectedIso, setSelectedIso] = useState<string | null>(null);

  const focusedDay = useMemo(() => {
    if (selectedIso) {
      const found = summary.days.find((d) => d.isoDate === selectedIso && d.plan !== null);
      if (found) return found;
    }
    return summary.peakDay;
  }, [selectedIso, summary.days, summary.peakDay]);

  const chartPoints = useMemo<ChartPoint[]>(() => {
    const pts: ChartPoint[] = [];
    summary.days.forEach((day, idx) => {
      if (day.loadScore === null) return;
      const x = 32 + idx * 66;
      const y = 152 - ((day.loadScore - 1) / 4) * 112;
      pts.push({ x, y, day });
    });
    return pts;
  }, [summary.days]);

  const curvePath = useMemo(() => buildSmoothCurvePath(chartPoints), [chartPoints]);
  const areaPath = useMemo(() => {
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    if (!first || !last || !curvePath) return '';
    if (chartPoints.length === 1) {
      const leftX = Math.max(16, first.x - 45);
      const rightX = Math.min(444, first.x + 45);
      return `${curvePath} L ${rightX} 166 L ${leftX} 166 Z`;
    }
    return `${curvePath} L ${last.x.toFixed(1)} 166 L ${first.x.toFixed(1)} 166 Z`;
  }, [chartPoints, curvePath]);

  const focusedPoint = useMemo(() => {
    if (!focusedDay) return null;
    return chartPoints.find((p) => p.day.isoDate === focusedDay.isoDate) ?? null;
  }, [chartPoints, focusedDay]);

  const dominantMascot = summary.dominantMood?.mascot ?? '/insight/mascots/mood-lega.png';
  const correlationMascot =
    summary.peakDay && (summary.peakDay.loadScore ?? 0) >= 3.5
      ? '/insight/mascots/mood-capek.png'
      : '/insight/mascots/mood-lega.png';

  return (
    <div className="flex w-full flex-col gap-3.5">
      <section
        className="relative overflow-hidden rounded-[20px] border border-[#D8E7E1] px-5 py-3 sm:px-6 sm:py-3.5"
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
                  className="h-4 w-4 object-contain"
                />
                <span>7 Hari</span>
              </span>
              <span>rasa &amp; ritmemu.</span>
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-[#D8E7E1] bg-white px-1.5">
                <button
                  type="button"
                  aria-label="Minggu sebelumnya"
                  onClick={onPrevWeek}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] text-[13px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1]"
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
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] text-[13px] font-bold text-[#356059] transition-colors hover:bg-[#EFF5F1] disabled:cursor-not-allowed disabled:opacity-35"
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
              src="/insight/mascots/piko-hero.png"
              alt="Piko membawa papan catatan mingguan"
              className="h-[62px] w-auto shrink-0 object-contain drop-shadow-sm sm:h-[70px]"
            />
            <button
              type="button"
              onClick={onExportSummary}
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[10px] border border-[#D4E4DE] bg-white px-3.5 text-[12.5px] font-semibold text-[#111817] shadow-xs transition-colors hover:bg-[#F7FAF9]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6 9V4h12v5M6 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1M6 14h12v6H6v-6Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Ekspor Ringkasan</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:min-h-[calc(100dvh-150px)] lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-[20px] border border-[#E3ECEA] bg-white p-4 sm:p-5">
          <div>
            <h2 className="text-[17px] font-bold leading-[22px] tracking-[-0.01em] text-[#111817]">
              Bagaimana perasaanmu 7 hari terakhir?
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#5E6E6B]">
              Dihitung dari catatan curhat &amp; progres plan harianmu (Sen - Min).
            </p>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-[15px] border border-[#DCEAE4] bg-[#F2F8F5] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#E2EEE9] bg-white">
                  <img
                    src={dominantMascot}
                    alt={summary.dominantMood?.label ?? 'Piko'}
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
                      className={`h-6 w-6 shrink-0 object-contain ${count === 0 ? 'opacity-45 grayscale' : ''}`}
                    />
                    <span
                      className={`w-[70px] shrink-0 text-[12.5px] font-semibold ${
                        count === 0 ? 'text-[#7A8A87]' : 'text-[#111817]'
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
                        count === 0 ? 'text-[#899996]' : 'text-[#111817]'
                      }`}
                    >
                      {count} hari
                    </span>
                    <span
                      className="inline-flex w-[42px] shrink-0 items-center justify-center rounded-full py-0.5 font-uwind-mono text-[10.5px] font-semibold"
                      style={{
                        backgroundColor: count > 0 ? meta.pillBg : '#EEF2F1',
                        color: count > 0 ? meta.pillText : '#7A8A87',
                      }}
                    >
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 rounded-[14px] border border-[#E5EEEC] bg-[#FBFDFC] px-3.5 py-2.5">
            <p className="font-uwind-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#566562]">
              JEJAK PERASAAN HARIAN (SEN - MIN)
            </p>
            <div className="mt-2 grid grid-cols-7 gap-1.5">
              {summary.days.map((day) => {
                const moodMeta = day.mood ? getMoodMeta(day.mood) : null;
                const isFocused = focusedDay?.isoDate === day.isoDate;
                const isHeavy = (day.loadScore ?? 0) >= 3.8;
                return (
                  <button
                    key={day.isoDate}
                    type="button"
                    disabled={!day.plan}
                    onClick={() => setSelectedIso(day.isoDate)}
                    className={`flex flex-col items-center gap-0.5 rounded-[10px] border px-1 py-1.5 transition-colors ${
                      isFocused
                        ? isHeavy
                          ? 'border-[#D68B6A] bg-[#FEF6F2]'
                          : 'border-[#356059] bg-[#EFF6F3]'
                        : 'border-transparent hover:bg-[#F2F7F5]'
                    } disabled:cursor-default disabled:hover:bg-transparent`}
                  >
                    {moodMeta ? (
                      <img
                        src={moodMeta.mascot}
                        alt={`${day.shortDay}: ${moodMeta.label}`}
                        className="h-7 w-7 object-contain"
                      />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-[#D1DFDC] text-[10.5px] text-[#98A8A5]">
                        -
                      </span>
                    )}
                    <span
                      className={`text-[10.5px] font-semibold ${
                        isFocused
                          ? isHeavy
                            ? 'text-[#9A3C22]'
                            : 'text-[#234A42]'
                          : day.plan
                            ? 'text-[#4B5B58]'
                            : 'text-[#94A4A1]'
                      }`}
                    >
                      {day.shortDay}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[20px] border border-[#E3ECEA] bg-white p-4 sm:p-5">
          <div className="flex flex-1 flex-col">
            <h2 className="text-[17px] font-bold leading-[22px] tracking-[-0.01em] text-[#111817]">
              Hari apa beban mental terasa paling berat?
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#5E6E6B]">
              Skala 1 (Santai) sampai 5 (Berat) dari tugas &amp; curhat harian.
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
                    <p className="text-[12px] text-[#5E6E6B]">
                      {summary.loggedDaysCount > 0
                        ? `Rata-rata ${summary.averageLoad.toFixed(1)} / 5`
                        : 'Belum ada data minggu ini'}
                    </p>
                  </div>
                </div>

                {focusedDay && focusedDay.loadScore !== null && (
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="relative flex items-center gap-2.5 rounded-[14px] border border-[#ECEAE6] bg-white px-3 py-2 shadow-sm">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-[9px] bg-[#FBECE8] text-[#B4462A]">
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
                        <p className="text-[12px] font-bold leading-[16px] text-[#9A3C22]">
                          {summary.peakDay?.isoDate === focusedDay.isoDate ? 'Puncak' : 'Terpilih'} ·{' '}
                          {focusedDay.axisLabel}
                        </p>
                        <p className="text-[11px] text-[#5E6E6B]">
                          Beban {focusedDay.loadScore}/5 · {focusedDay.loadLabel}
                        </p>
                      </div>
                      {focusedDay.loadScore >= 3.8 && (
                        <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#C64527] text-[10px] font-bold text-white">
                          !
                        </span>
                      )}
                    </div>

                    {summary.recoveryDay && summary.recoveryDay.loadScore !== null && (
                      <div className="rounded-[12px] border border-[#E4EEEC] bg-white px-2.5 py-1.5 text-right shadow-xs">
                        <p className="text-[10.5px] font-semibold text-[#5E6E6B]">Pemulihan</p>
                        <span className="mt-0.5 inline-flex rounded-full bg-[#E5F2EC] px-2 py-0.5 text-[11px] font-semibold text-[#234A42]">
                          {summary.recoveryDay.axisLabel} turun ke {summary.recoveryDay.loadScore}/5
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-2 w-full">
                <svg
                  viewBox="0 0 460 176"
                  className="h-[168px] w-full overflow-visible"
                  role="img"
                  aria-label="Grafik beban mental mingguan"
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

                  {[40, 76, 112, 148].map((yLine) => (
                    <line
                      key={yLine}
                      x1="12"
                      y1={yLine}
                      x2="448"
                      y2={yLine}
                      stroke="#EDF3F1"
                      strokeWidth="1"
                    />
                  ))}

                  {summary.days.map((day, idx) => {
                    const x = 32 + idx * 66;
                    return (
                      <line
                        key={day.isoDate}
                        x1={x}
                        y1="26"
                        x2={x}
                        y2="166"
                        stroke="#F0F5F3"
                        strokeWidth="1"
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
                      />

                      {focusedPoint && (
                        <>
                          <line
                            x1={focusedPoint.x}
                            y1={focusedPoint.y}
                            x2={focusedPoint.x}
                            y2="166"
                            stroke="#D99B84"
                            strokeWidth="1.5"
                            strokeDasharray="4 4"
                          />
                          <circle
                            cx={focusedPoint.x}
                            cy={focusedPoint.y}
                            r="7"
                            fill="#FFFFFF"
                            stroke="#C65537"
                            strokeWidth="2.5"
                          />
                          <circle cx={focusedPoint.x} cy={focusedPoint.y} r="3" fill="#C65537" />
                        </>
                      )}

                      {chartPoints
                        .filter((p) => p.day.isoDate !== focusedPoint?.day.isoDate)
                        .map((pt) => (
                          <circle
                            key={pt.day.isoDate}
                            cx={pt.x}
                            cy={pt.y}
                            r="4"
                            fill="#FFFFFF"
                            stroke="#356059"
                            strokeWidth="2"
                          />
                        ))}
                    </>
                  ) : (
                    <>
                      <line
                        x1="28"
                        y1="126"
                        x2="432"
                        y2="126"
                        stroke="#C9DAD5"
                        strokeWidth="2"
                        strokeDasharray="6 6"
                      />
                      <text
                        x="230"
                        y="108"
                        textAnchor="middle"
                        fill="#697B77"
                        fontSize="12.5"
                        fontWeight="600"
                      >
                        Belum ada catatan beban mental di minggu ini
                      </text>
                    </>
                  )}
                </svg>

                <div className="mt-1 grid grid-cols-7 gap-1 text-center">
                  {summary.days.map((day) => {
                    const isFocused = focusedDay?.isoDate === day.isoDate;
                    return (
                      <button
                        key={day.isoDate}
                        type="button"
                        disabled={!day.plan}
                        onClick={() => setSelectedIso(day.isoDate)}
                        className={`rounded-full px-1 py-1 text-[11px] transition-colors ${
                          isFocused
                            ? 'bg-[#FBECE8] font-bold text-[#9A3C22]'
                            : day.plan
                              ? 'font-semibold text-[#4B5B58] hover:bg-[#EFF5F1]'
                              : 'text-[#96A6A3]'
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

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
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
