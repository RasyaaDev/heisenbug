import {
  WEEKLY_MOOD_LIST,
  getMoodMeta,
  type WeekDaySlot,
  type WeeklyInsightSummary,
} from './insightUtils';

export interface ExportInsightPdfOptions {
  summary: WeeklyInsightSummary;
  userName?: string | null;
  todayIso: string;
  timezone: string;
}

const CANVAS_W = 1654;
const CANVAS_H = 2339;
const MARGIN_X = 88;
const CONTENT_W = CANVAS_W - MARGIN_X * 2;
const FONT_SANS = '"Plus Jakarta Sans", "Manrope", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 2,
) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          const last = lines[lines.length - 1] ?? '';
          lines[lines.length - 1] = `${last.replace(/[.,;:\s]+$/, '')}...`;
          return lines;
        }
      }
      current = word;
    }
  }

  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      const last = lines[lines.length - 1] ?? '';
      lines[lines.length - 1] = `${last.replace(/[.,;:\s]+$/, '')}...`;
    }
  }
  return lines;
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
) {
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
) {
  const ratio = Math.min(boxW / img.width, boxH / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  const drawX = x + (boxW - drawW) / 2;
  const drawY = y + (boxH - drawH) / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

function buildSmoothCurvePoints(
  days: WeekDaySlot[],
  plotX: number,
  plotY: number,
  plotW: number,
  plotH: number,
): Array<{ x: number; y: number; score: number; day: WeekDaySlot; index: number }> {
  const pts: Array<{ x: number; y: number; score: number; day: WeekDaySlot; index: number }> = [];
  const stepX = plotW / Math.max(1, days.length);
  days.forEach((day, index) => {
    if (day.loadScore === null) return;
    const clamped = Math.max(1, Math.min(5, day.loadScore));
    const ratioY = (5 - clamped) / 4;
    const x = plotX + stepX * (index + 0.5);
    const y = plotY + ratioY * plotH;
    pts.push({ x, y, score: clamped, day, index });
  });
  return pts;
}

function traceSmoothCurve(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number }>,
) {
  if (points.length === 0) return;
  if (points.length === 1) {
    const p = points[0]!;
    ctx.moveTo(Math.max(0, p.x - 42), p.y);
    ctx.lineTo(p.x + 42, p.y);
    return;
  }
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
}

function formatExportTimestamp(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
}

export async function exportWeeklyInsightPdf({
  summary,
  userName,
  todayIso,
  timezone,
}: ExportInsightPdfOptions): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const moodUrls = WEEKLY_MOOD_LIST.map((m) => m.mascot);
  const [brandImg, pikoHeroImg, ...moodImgs] = await Promise.all([
    loadImageSafe('/brand/uwind-mark.png'),
    loadImageSafe('/insight/mascots/piko-hero.webp'),
    ...moodUrls.map((src) => loadImageSafe(src)),
  ]);

  const moodImageMap = new Map<string, HTMLImageElement>();
  WEEKLY_MOOD_LIST.forEach((m, idx) => {
    const loaded = moodImgs[idx];
    if (loaded) {
      moodImageMap.set(m.id, loaded);
    }
  });

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia di browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.fillStyle = '#F2F8F5';
  ctx.beginPath();
  ctx.arc(CANVAS_W - 140, 150, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F8FBF9';
  ctx.beginPath();
  ctx.arc(140, CANVAS_H - 180, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const heroY = 76;
  const heroH = 264;
  const heroGrad = ctx.createLinearGradient(MARGIN_X, heroY, MARGIN_X + CONTENT_W, heroY + heroH);
  heroGrad.addColorStop(0, '#E8F4EE');
  heroGrad.addColorStop(0.55, '#EDF6F2');
  heroGrad.addColorStop(1, '#CFE6DE');
  fillRoundedRect(ctx, MARGIN_X, heroY, CONTENT_W, heroH, 34, heroGrad, '#C8DFD7', 2.5);

  ctx.save();
  roundRectPath(ctx, MARGIN_X, heroY, CONTENT_W, heroH, 34);
  ctx.clip();
  ctx.fillStyle = 'rgba(185, 220, 210, 0.42)';
  ctx.beginPath();
  ctx.arc(MARGIN_X + CONTENT_W - 160, heroY + 40, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(229, 179, 92, 0.14)';
  ctx.beginPath();
  ctx.arc(MARGIN_X + CONTENT_W - 360, heroY + heroH - 10, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  fillRoundedRect(ctx, MARGIN_X + 44, heroY + 40, 56, 56, 16, '#3F615C');
  if (brandImg) {
    drawImageContain(ctx, brandImg, MARGIN_X + 55, heroY + 51, 34, 34);
  }

  ctx.fillStyle = '#234A42';
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.fillText('UWIND · JURNAL MINGGUAN', MARGIN_X + 116, heroY + 75);

  const rangeBadgeText = summary.week.rangeLabel;
  ctx.font = `600 21px ${FONT_MONO}`;
  const rangeBadgeW = ctx.measureText(rangeBadgeText).width + 44;
  fillRoundedRect(
    ctx,
    MARGIN_X + 44,
    heroY + 186,
    rangeBadgeW,
    44,
    22,
    '#FFFFFF',
    '#CFE2DB',
    2,
  );
  ctx.fillStyle = '#2F5952';
  ctx.fillText(rangeBadgeText, MARGIN_X + 66, heroY + 215);

  const firstName = (userName || '').trim().split(/\s+/)[0] || '';
  const heroTitle = firstName
    ? `Cerita minggu ini untuk ${firstName},`
    : 'Cerita minggu ini,';
  ctx.fillStyle = '#111817';
  ctx.font = `700 44px ${FONT_SANS}`;
  ctx.fillText(heroTitle, MARGIN_X + 44, heroY + 144);

  const subtitleStartX = MARGIN_X + 44 + rangeBadgeW + 18;
  ctx.fillStyle = '#3B554F';
  ctx.font = `600 24px ${FONT_SANS}`;
  ctx.fillText('rasa, beban mental & ritme harianmu.', subtitleStartX, heroY + 215);

  if (pikoHeroImg) {
    drawImageContain(ctx, pikoHeroImg, MARGIN_X + CONTENT_W - 236, heroY + 32, 196, 196);
  }

  const totalMainTasks = summary.days.reduce(
    (sum, d) => sum + (d.plan?.main_tasks.length ?? 0),
    0,
  );
  const doneMainTasks = summary.days.reduce(
    (sum, d) => sum + (d.plan?.main_tasks.filter((t) => t.status === 'done').length ?? 0),
    0,
  );

  const kpiY = heroY + heroH + 30;
  const kpiH = 128;
  const kpiGap = 22;
  const kpiW = (CONTENT_W - kpiGap * 3) / 4;

  const kpis = [
    {
      label: 'HARI TERCATAT',
      value: `${summary.loggedDaysCount}/7`,
      sub: 'Hari memiliki catatan',
      bg: '#F7FAF9',
      border: '#DCE8E4',
      accent: '#2F5952',
    },
    {
      label: 'RATA-RATA BEBAN',
      value: summary.loggedDaysCount > 0 ? `${summary.averageLoad.toFixed(1)}/5` : '-',
      sub: summary.peakDay?.loadLabel ? `Puncak ${summary.peakDay.loadLabel}` : 'Belum ada data',
      bg: '#FCFBF7',
      border: '#E9DFC9',
      accent: '#8B5E16',
    },
    {
      label: 'TUGAS UTAMA',
      value: `${doneMainTasks}/${totalMainTasks}`,
      sub:
        totalMainTasks > 0
          ? `${Math.round((doneMainTasks / totalMainTasks) * 100)}% tuntas`
          : 'Belum ada tugas utama',
      bg: '#F4FAF7',
      border: '#D4E4DE',
      accent: '#234A42',
    },
    {
      label: 'SESI REHAT',
      value: `${summary.totalRehatSessions}`,
      sub: 'Jeda napas, stretch & mata',
      bg: '#F3F9FB',
      border: '#D2E4EA',
      accent: '#1B576C',
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = MARGIN_X + idx * (kpiW + kpiGap);
    fillRoundedRect(ctx, x, kpiY, kpiW, kpiH, 22, kpi.bg, kpi.border, 2);
    ctx.fillStyle = '#566562';
    ctx.font = `700 17px ${FONT_SANS}`;
    ctx.fillText(kpi.label, x + 24, kpiY + 34);
    ctx.fillStyle = kpi.accent;
    ctx.font = `700 40px ${FONT_MONO}`;
    ctx.fillText(kpi.value, x + 24, kpiY + 82);
    ctx.fillStyle = '#566562';
    ctx.font = `500 18px ${FONT_SANS}`;
    ctx.fillText(kpi.sub, x + 24, kpiY + 110);
  });

  const midY = kpiY + kpiH + 30;
  const midH = 606;
  const midGap = 26;
  const colW = (CONTENT_W - midGap) / 2;

  fillRoundedRect(ctx, MARGIN_X, midY, colW, midH, 28, '#FFFFFF', '#DCE8E4', 2);
  ctx.fillStyle = '#111817';
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillText('Perasaan 7 Hari Terakhir', MARGIN_X + 32, midY + 48);
  ctx.fillStyle = '#566562';
  ctx.font = `500 19px ${FONT_SANS}`;
  ctx.fillText('Dihitung dari curhat & progres harianmu', MARGIN_X + 32, midY + 78);

  const domBoxY = midY + 102;
  const domBoxH = 120;
  fillRoundedRect(ctx, MARGIN_X + 32, domBoxY, colW - 64, domBoxH, 22, '#F2F8F5', '#D4E4DE', 2);

  const domMascotImg = summary.dominantMood
    ? moodImageMap.get(summary.dominantMood.id) ?? null
    : moodImageMap.get('lega') ?? null;
  if (domMascotImg) {
    drawImageContain(ctx, domMascotImg, MARGIN_X + 48, domBoxY + 16, 86, 86);
  }

  ctx.fillStyle = '#356059';
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText('PALING SERING MUNCUL', MARGIN_X + 148, domBoxY + 34);

  ctx.fillStyle = '#111817';
  ctx.font = `700 26px ${FONT_SANS}`;
  const domTitle = summary.dominantMood
    ? `${summary.dominantMood.label} (${summary.dominantCount} hari)`
    : 'Belum ada catatan';
  ctx.fillText(domTitle, MARGIN_X + 148, domBoxY + 68);

  ctx.fillStyle = '#4B5B58';
  ctx.font = `500 18px ${FONT_SANS}`;
  const subLines = wrapTextLines(ctx, summary.dominantSubcopy, colW - 310, 1);
  if (subLines[0]) {
    ctx.fillText(subLines[0], MARGIN_X + 148, domBoxY + 98);
  }

  const pctText = `${summary.dominantPercent}%`;
  fillRoundedRect(ctx, MARGIN_X + colW - 142, domBoxY + 36, 90, 46, 14, '#2F5952');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(pctText, MARGIN_X + colW - 97, domBoxY + 67);
  ctx.textAlign = 'left';

  const barsStartY = domBoxY + domBoxH + 30;
  const barRowGap = 68;
  const maxMoodDays = Math.max(1, summary.loggedDaysCount);
  WEEKLY_MOOD_LIST.forEach((mood, idx) => {
    const rowY = barsStartY + idx * barRowGap;
    const count = summary.moodCounts[mood.id] ?? 0;
    const ratio = count / maxMoodDays;
    const mImg = moodImageMap.get(mood.id);
    if (mImg) {
      drawImageContain(ctx, mImg, MARGIN_X + 32, rowY, 42, 42);
    }
    ctx.fillStyle = '#111817';
    ctx.font = `600 20px ${FONT_SANS}`;
    ctx.fillText(mood.label, MARGIN_X + 86, rowY + 28);

    const trackX = MARGIN_X + 196;
    const trackW = colW - 340;
    fillRoundedRect(ctx, trackX, rowY + 11, trackW, 18, 9, '#EEF4F2');
    if (count > 0) {
      const fillW = Math.max(22, Math.round(trackW * ratio));
      fillRoundedRect(ctx, trackX, rowY + 11, fillW, 18, 9, mood.barColor);
    }

    ctx.fillStyle = '#4B5B58';
    ctx.font = `600 19px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${count} hr`, MARGIN_X + colW - 32, rowY + 28);
    ctx.textAlign = 'left';
  });

  const rightX = MARGIN_X + colW + midGap;
  fillRoundedRect(ctx, rightX, midY, colW, midH, 28, '#FFFFFF', '#DCE8E4', 2);
  ctx.fillStyle = '#111817';
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillText('Ritme Beban Mental', rightX + 32, midY + 48);
  ctx.fillStyle = '#566562';
  ctx.font = `500 19px ${FONT_SANS}`;
  ctx.fillText('Skala 1 (Santai) hingga 5 (Sangat Berat)', rightX + 32, midY + 78);

  const chartBoxX = rightX + 32;
  const chartBoxY = midY + 102;
  const chartBoxW = colW - 64;
  const chartBoxH = 368;
  fillRoundedRect(ctx, chartBoxX, chartBoxY, chartBoxW, chartBoxH, 22, '#FAFDFC', '#E4EEEC', 2);

  const plotX = chartBoxX + 58;
  const plotY = chartBoxY + 42;
  const plotW = chartBoxW - 86;
  const plotH = chartBoxH - 96;

  ctx.save();
  for (let lvl = 1; lvl <= 5; lvl += 1) {
    const y = plotY + ((5 - lvl) / 4) * plotH;
    ctx.strokeStyle = '#E5EEEC';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(plotX, y);
    ctx.lineTo(plotX + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#566562';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(lvl), plotX - 14, y + 6);
  }
  ctx.restore();
  ctx.textAlign = 'left';

  const curvePts = buildSmoothCurvePoints(summary.days, plotX, plotY, plotW, plotH);
  if (curvePts.length > 0) {
    ctx.save();
    ctx.beginPath();
    traceSmoothCurve(ctx, curvePts);
    const firstPt = curvePts[0]!;
    const lastPt = curvePts[curvePts.length - 1]!;
    const startX = curvePts.length === 1 ? Math.max(plotX, firstPt.x - 42) : firstPt.x;
    const endX = curvePts.length === 1 ? Math.min(plotX + plotW, lastPt.x + 42) : lastPt.x;
    ctx.lineTo(endX, plotY + plotH);
    ctx.lineTo(startX, plotY + plotH);
    ctx.closePath();

    const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
    areaGrad.addColorStop(0, 'rgba(47, 89, 82, 0.20)');
    areaGrad.addColorStop(1, 'rgba(47, 89, 82, 0.01)');
    ctx.fillStyle = areaGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    traceSmoothCurve(ctx, curvePts);
    const strokeGrad = ctx.createLinearGradient(plotX, 0, plotX + plotW, 0);
    strokeGrad.addColorStop(0, '#2F5952');
    strokeGrad.addColorStop(0.55, '#DFAA54');
    strokeGrad.addColorStop(1, '#C67B5A');
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    curvePts.forEach((pt) => {
      const isPeak = summary.peakDay?.isoDate === pt.day.isoDate;
      const dotColor = pt.score >= 3.8 ? '#C67B5A' : '#2F5952';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isPeak ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = dotColor;
      ctx.stroke();

      const labelText = pt.score.toFixed(1);
      ctx.font = `700 16px ${FONT_MONO}`;
      const pillW = ctx.measureText(labelText).width + 18;
      const pillY = pt.score >= 4.4 ? pt.y + 16 : pt.y - 36;
      fillRoundedRect(
        ctx,
        pt.x - pillW / 2,
        pillY,
        pillW,
        24,
        12,
        isPeak ? '#162220' : '#FFFFFF',
        isPeak ? '#162220' : '#D4E4DE',
        1.5,
      );
      ctx.fillStyle = isPeak ? '#FFFFFF' : '#111817';
      ctx.textAlign = 'center';
      ctx.fillText(labelText, pt.x, pillY + 17);
      ctx.textAlign = 'left';
    });
  } else {
    ctx.fillStyle = '#566562';
    ctx.font = `500 20px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('Belum ada data beban minggu ini', chartBoxX + chartBoxW / 2, chartBoxY + chartBoxH / 2);
    ctx.textAlign = 'left';
  }

  const dayStepX = plotW / 7;
  summary.days.forEach((day, idx) => {
    const cx = plotX + dayStepX * (idx + 0.5);
    ctx.fillStyle = '#4B5B58';
    ctx.font = `600 17px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(day.shortDay, cx, chartBoxY + chartBoxH - 18);
  });
  ctx.textAlign = 'left';

  const corrY = chartBoxY + chartBoxH + 18;
  fillRoundedRect(ctx, chartBoxX, corrY, chartBoxW, 92, 18, '#FBF2E0', '#EEDBBE', 2);
  ctx.fillStyle = '#7A5216';
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.fillText('KAITAN BEBAN & PERASAAN', chartBoxX + 20, corrY + 28);
  ctx.fillStyle = '#3B2B10';
  ctx.font = `500 18px ${FONT_SANS}`;
  const corrLines = wrapTextLines(ctx, summary.loadMoodCorrelation, chartBoxW - 40, 2);
  drawTextLines(ctx, corrLines, chartBoxX + 20, corrY + 54, 24);

  const stripY = midY + midH + 30;
  const stripH = 310;
  fillRoundedRect(ctx, MARGIN_X, stripY, CONTENT_W, stripH, 28, '#FFFFFF', '#DCE8E4', 2);

  ctx.fillStyle = '#111817';
  ctx.font = `700 26px ${FONT_SANS}`;
  ctx.fillText('Jejak Harian (Senin - Minggu)', MARGIN_X + 32, stripY + 46);

  const dayGap = 16;
  const dayCardW = (CONTENT_W - 64 - dayGap * 6) / 7;
  const dayCardY = stripY + 70;
  const dayCardH = 212;

  summary.days.forEach((day, idx) => {
    const dx = MARGIN_X + 32 + idx * (dayCardW + dayGap);
    const hasMood = Boolean(day.mood);
    const moodMeta = day.mood ? getMoodMeta(day.mood) : null;
    const isPeak = summary.peakDay?.isoDate === day.isoDate;

    fillRoundedRect(
      ctx,
      dx,
      dayCardY,
      dayCardW,
      dayCardH,
      20,
      hasMood ? '#F7FAF9' : '#FAFBFB',
      isPeak ? '#C67B5A' : hasMood ? '#CFE2DB' : '#E6ECEA',
      isPeak ? 2.5 : 2,
    );

    ctx.fillStyle = isPeak ? '#9A3C22' : '#111817';
    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${day.shortDay} ${day.dayNumber}`, dx + dayCardW / 2, dayCardY + 32);

    const mascotImg = moodMeta ? moodImageMap.get(moodMeta.id) : null;
    if (mascotImg) {
      drawImageContain(ctx, mascotImg, dx + dayCardW / 2 - 30, dayCardY + 46, 60, 60);
    } else {
      ctx.save();
      ctx.strokeStyle = '#CBD9D4';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(dx + dayCardW / 2, dayCardY + 76, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#8FA09D';
      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillText('-', dx + dayCardW / 2, dayCardY + 82);
    }

    ctx.fillStyle = moodMeta ? moodMeta.pillText : '#7A8A86';
    ctx.font = `700 17px ${FONT_SANS}`;
    const emptyShort = day.isoDate > todayIso ? 'Belum tiba' : 'Kosong';
    ctx.fillText(moodMeta ? moodMeta.label : emptyShort, dx + dayCardW / 2, dayCardY + 132);

    if (day.loadScore !== null) {
      fillRoundedRect(
        ctx,
        dx + 18,
        dayCardY + 148,
        dayCardW - 36,
        28,
        14,
        day.loadScore >= 3.8 ? '#FBECE8' : '#E5F2EC',
      );
      ctx.fillStyle = day.loadScore >= 3.8 ? '#8E3522' : '#234A42';
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillText(`Beban ${day.loadScore}/5`, dx + dayCardW / 2, dayCardY + 167);
    }

    const tasksTotal = day.plan?.main_tasks.length ?? 0;
    const tasksDone = day.plan?.main_tasks.filter((t) => t.status === 'done').length ?? 0;
    const footerMeta =
      tasksTotal > 0
        ? `${tasksDone}/${tasksTotal} tugas${day.rehatCount > 0 ? ` · ${day.rehatCount} rehat` : ''}`
        : day.rehatCount > 0
          ? `${day.rehatCount} rehat`
          : '';
    if (footerMeta) {
      ctx.fillStyle = '#566562';
      ctx.font = `500 14px ${FONT_SANS}`;
      ctx.fillText(footerMeta, dx + dayCardW / 2, dayCardY + 196);
    }
    ctx.textAlign = 'left';
  });

  const insightsY = stripY + stripH + 30;
  const insightsH = 264;

  fillRoundedRect(ctx, MARGIN_X, insightsY, colW, insightsH, 26, '#F7FAF9', '#DCE8E4', 2);
  ctx.fillStyle = '#7A5216';
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText('POLA ENERGI TERBAIK', MARGIN_X + 32, insightsY + 44);
  ctx.fillStyle = '#111817';
  ctx.font = `700 28px ${FONT_SANS}`;
  const energyTitleLines = wrapTextLines(ctx, summary.bestEnergyTitle, colW - 64, 1);
  if (energyTitleLines[0]) {
    ctx.fillText(energyTitleLines[0], MARGIN_X + 32, insightsY + 82);
  }
  ctx.fillStyle = '#4B5B58';
  ctx.font = `500 19px ${FONT_SANS}`;
  const energyBodyLines = wrapTextLines(ctx, summary.bestEnergyBody, colW - 64, 3);
  drawTextLines(ctx, energyBodyLines, MARGIN_X + 32, insightsY + 118, 27);
  fillRoundedRect(ctx, MARGIN_X + 32, insightsY + insightsH - 54, colW - 64, 34, 12, '#FFFFFF', '#DCE8E4', 1.5);
  ctx.fillStyle = '#2F5952';
  ctx.font = `600 16px ${FONT_MONO}`;
  const energyFooterLines = wrapTextLines(ctx, summary.bestEnergyFooter, colW - 92, 1);
  if (energyFooterLines[0]) {
    ctx.fillText(energyFooterLines[0], MARGIN_X + 48, insightsY + insightsH - 31);
  }

  fillRoundedRect(ctx, rightX, insightsY, colW, insightsH, 26, '#F2F8F5', '#D4E4DE', 2);
  ctx.fillStyle = '#234A42';
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText('KAITAN REHAT & PERASAAN', rightX + 32, insightsY + 44);
  ctx.fillStyle = '#111817';
  ctx.font = `700 28px ${FONT_SANS}`;
  const rehatTitleLines = wrapTextLines(ctx, summary.rehatInsightTitle, colW - 64, 1);
  if (rehatTitleLines[0]) {
    ctx.fillText(rehatTitleLines[0], rightX + 32, insightsY + 82);
  }
  ctx.fillStyle = '#4B5B58';
  ctx.font = `500 19px ${FONT_SANS}`;
  const rehatBodyLines = wrapTextLines(ctx, summary.rehatInsightBody, colW - 64, 3);
  drawTextLines(ctx, rehatBodyLines, rightX + 32, insightsY + 118, 27);
  fillRoundedRect(ctx, rightX + 32, insightsY + insightsH - 54, colW - 64, 34, 12, '#FFFFFF', '#CBE0D8', 1.5);
  ctx.fillStyle = '#234A42';
  ctx.font = `600 16px ${FONT_MONO}`;
  const rehatFooterLines = wrapTextLines(ctx, summary.rehatInsightFooter, colW - 92, 1);
  if (rehatFooterLines[0]) {
    ctx.fillText(rehatFooterLines[0], rightX + 48, insightsY + insightsH - 31);
  }

  const footerY = insightsY + insightsH + 34;
  fillRoundedRect(ctx, MARGIN_X, footerY, CONTENT_W, 114, 22, '#FCFBF7', '#E7E0D3', 2);
  fillRoundedRect(ctx, MARGIN_X, footerY, 10, 114, 5, '#2F5952');

  ctx.fillStyle = '#234A42';
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.fillText('Catatan Tenang Minggu Ini', MARGIN_X + 36, footerY + 42);

  const closingQuote =
    summary.loggedDaysCount > 0
      ? 'Ritme yang baik bukan tentang selalu produktif, tapi tahu kapan melaju dan kapan memberi ruang napas untuk diri sendiri.'
      : 'Mulai curhat singkat atau catat satu rencana ringan minggu ini untuk melihat pola energi dan perasaanmu.';
  ctx.fillStyle = '#4B5B58';
  ctx.font = `500 19px ${FONT_SANS}`;
  const quoteLines = wrapTextLines(ctx, closingQuote, CONTENT_W - 72, 2);
  drawTextLines(ctx, quoteLines, MARGIN_X + 36, footerY + 72, 26);

  const stampY = CANVAS_H - 64;
  ctx.fillStyle = '#566562';
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillText('Uwind · Teman ngobrol & pengatur ritme harian', MARGIN_X, stampY);
  ctx.font = `500 17px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Diunduh ${formatExportTimestamp(timezone)}`, MARGIN_X + CONTENT_W, stampY);
  ctx.textAlign = 'left';

  const imgData = canvas.toDataURL('image/png');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');

  const filename = `uwind-insight-${summary.week.startIso}.pdf`;
  pdf.save(filename);
  return filename;
}
