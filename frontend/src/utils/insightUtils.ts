import type { OnboardingProfile, PlanHistoryItem } from '../types/api';
import { getTimezoneShortLabel } from './onboardingUtils';
import type { RehatSessionLog } from './rehatStorage';
import { loadAllTutupHariRecords } from './tutupHariStorage';

export type WeeklyMoodId = 'lega' | 'capek' | 'senang' | 'biasa' | 'jenuh';
export type HistoryMoodId = 'semangat' | 'agak_capek' | 'kepala_penuh';

export interface MoodMeta {
  id: WeeklyMoodId;
  label: string;
  mascot: string;
  barColor: string;
  pillBg: string;
  pillText: string;
}

export const WEEKLY_MOOD_LIST: MoodMeta[] = [
  {
    id: 'lega',
    label: 'Lega',
    mascot: '/insight/mascots/mood-lega.png',
    barColor: '#2F5E56',
    pillBg: '#E5F2EC',
    pillText: '#234A42',
  },
  {
    id: 'capek',
    label: 'Capek',
    mascot: '/insight/mascots/mood-capek.png',
    barColor: '#C67B5A',
    pillBg: '#FBECE8',
    pillText: '#8A3B28',
  },
  {
    id: 'senang',
    label: 'Senang',
    mascot: '/insight/mascots/mood-senang.png',
    barColor: '#DFAA54',
    pillBg: '#FBF2E0',
    pillText: '#7A5316',
  },
  {
    id: 'biasa',
    label: 'Biasa Aja',
    mascot: '/insight/mascots/mood-biasa.png',
    barColor: '#2B7188',
    pillBg: '#E4F3F7',
    pillText: '#1B4F61',
  },
  {
    id: 'jenuh',
    label: 'Jenuh',
    mascot: '/insight/mascots/mood-jenuh.png',
    barColor: '#94A5A1',
    pillBg: '#EEF2F1',
    pillText: '#5B6B68',
  },
];

export interface WeekDaySlot {
  isoDate: string;
  shortDay: string;
  dayNumber: number;
  axisLabel: string;
  plan: PlanHistoryItem | null;
  mood: WeeklyMoodId | null;
  loadScore: number | null;
  loadLabel: string | null;
  rehatCount: number;
}

export interface WeekRangeInfo {
  startIso: string;
  endIso: string;
  rangeLabel: string;
  dates: string[];
}

export interface WeeklyInsightSummary {
  week: WeekRangeInfo;
  days: WeekDaySlot[];
  loggedDaysCount: number;
  moodCounts: Record<WeeklyMoodId, number>;
  dominantMood: MoodMeta | null;
  dominantCount: number;
  dominantPercent: number;
  dominantSubcopy: string;
  averageLoad: number;
  peakDay: WeekDaySlot | null;
  recoveryDay: WeekDaySlot | null;
  loadMoodCorrelation: string;
  bestEnergyTitle: string;
  bestEnergyBody: string;
  bestEnergyFooter: string;
  rehatInsightTitle: string;
  rehatInsightBody: string;
  rehatInsightFooter: string;
  totalRehatSessions: number;
}

const SHORT_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const FULL_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const FULL_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function parseIsoUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function toIsoUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekRange(todayIso: string, offsetWeeks: number): WeekRangeInfo {
  const base = parseIsoUtc(todayIso);
  const dow = base.getUTCDay();
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(base.getTime());
  monday.setUTCDate(base.getUTCDate() + diffToMonday + offsetWeeks * 7);

  const dates: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const cur = new Date(monday.getTime());
    cur.setUTCDate(monday.getUTCDate() + i);
    dates.push(toIsoUtc(cur));
  }

  const startIso = dates[0] ?? todayIso;
  const endIso = dates[6] ?? todayIso;
  const first = parseIsoUtc(startIso);
  const last = parseIsoUtc(endIso);
  const startMonth = SHORT_MONTHS[first.getUTCMonth()] ?? 'Jan';
  const endMonth = SHORT_MONTHS[last.getUTCMonth()] ?? 'Jan';
  const startLabel = `${String(first.getUTCDate()).padStart(2, '0')} ${startMonth}`;
  const endLabel = `${String(last.getUTCDate()).padStart(2, '0')} ${endMonth} ${last.getUTCFullYear()}`;

  return {
    startIso,
    endIso,
    rangeLabel: `${startLabel} - ${endLabel}`,
    dates,
  };
}

export function getLoadLevelLabel(score: number): string {
  if (score >= 4.5) return 'Sangat berat';
  if (score >= 3.5) return 'Berat';
  if (score >= 2.5) return 'Sedang';
  if (score >= 1.5) return 'Ringan';
  return 'Santai';
}

export function computePlanLoadScore(plan: PlanHistoryItem): number {
  const tasks = [...plan.main_tasks, ...plan.side_tasks];
  if (tasks.length > 0) {
    const avgTaskLoad = tasks.reduce((acc, task) => acc + task.mental_load, 0) / tasks.length;
    const capacityBonus =
      plan.capacity.status === 'overloaded' ? 0.7 : plan.capacity.status === 'tight' ? 0.3 : 0;
    const clamped = Math.max(1, Math.min(5, avgTaskLoad + capacityBonus));
    return Math.round(clamped * 10) / 10;
  }
  const stress = plan.capacity.daily_stress_score;
  const threshold = Math.max(1, plan.capacity.stress_threshold || 12);
  const ratio = Math.min(1, stress / threshold);
  return Math.max(1, Math.min(5, Math.round((1 + ratio * 4) * 10) / 10));
}

export function classifyHistoryMood(plan: PlanHistoryItem): HistoryMoodId {
  const dump = (plan.raw_dump || '').toLowerCase();
  if (dump.includes('kondisi saat ini: kepala terasa penuh')) {
    return 'kepala_penuh';
  }
  if (dump.includes('kondisi saat ini: agak capek')) {
    return 'agak_capek';
  }
  const hasUnnegatedNumpuk =
    /\bnumpuk\b/.test(dump) && !/(tidak|nggak|gak|ga|tak|biar\s+tidak|biar\s+nggak)\s+numpuk/.test(dump);
  if (
    dump.includes('kepala terasa penuh') ||
    dump.includes('kepala penuh') ||
    dump.includes('overwhelm') ||
    hasUnnegatedNumpuk ||
    dump.includes('panik') ||
    dump.includes('stres') ||
    plan.capacity.status === 'overloaded'
  ) {
    return 'kepala_penuh';
  }
  if (
    dump.includes('agak capek') ||
    dump.includes('lelah') ||
    dump.includes('capek') ||
    dump.includes('ngantuk') ||
    plan.capacity.status === 'tight'
  ) {
    return 'agak_capek';
  }
  return 'semangat';
}

export function classifyWeeklyMood(plan: PlanHistoryItem): WeeklyMoodId {
  const dump = (plan.raw_dump || '').toLowerCase();
  const mainTotal = plan.main_tasks.length;
  const mainDone = plan.main_tasks.filter((t) => t.status === 'done').length;
  const doneRatio = mainTotal > 0 ? mainDone / mainTotal : 0;
  const loadScore = computePlanLoadScore(plan);

  if (dump.includes('jenuh') || dump.includes('bosan') || dump.includes('stuck')) {
    return 'jenuh';
  }
  if (doneRatio >= 0.85 && loadScore <= 3.3) {
    return dump.includes('semangat') || dump.includes('senang') ? 'senang' : 'lega';
  }
  if (
    loadScore >= 3.8 ||
    plan.capacity.status === 'overloaded' ||
    dump.includes('capek') ||
    dump.includes('lelah') ||
    dump.includes('kepala terasa penuh')
  ) {
    return 'capek';
  }
  if (dump.includes('semangat') || dump.includes('senang') || dump.includes('ringan')) {
    return doneRatio >= 0.5 ? 'senang' : 'lega';
  }
  if (doneRatio >= 0.5 || loadScore <= 2.6) {
    return 'lega';
  }
  return 'biasa';
}

const FALLBACK_MOOD_META: MoodMeta = {
  id: 'lega',
  label: 'Lega',
  mascot: '/insight/mascots/mood-lega.png',
  barColor: '#2F5E56',
  pillBg: '#E5F2EC',
  pillText: '#234A42',
};

export function getMoodMeta(id: WeeklyMoodId): MoodMeta {
  return WEEKLY_MOOD_LIST.find((m) => m.id === id) ?? FALLBACK_MOOD_META;
}

export function cleanCurhatSnippet(plan: PlanHistoryItem): string {
  const raw = (plan.raw_dump || '').trim();
  if (!raw) {
    return plan.ai_summary || 'Plan harian tersimpan.';
  }
  const beforeCondition = raw.split(/\n\nKondisi saat ini:/i)[0] ?? raw;
  const stripped = (beforeCondition.split(/\n\nJawaban tambahan:/i)[0] ?? beforeCondition).trim();

  if (stripped.startsWith('- ')) {
    const titles = stripped
      .split(/\r?\n/)
      .map((line) => line.replace(/^-\s*/, '').trim())
      .filter(Boolean);
    if (titles.length > 0) {
      return `Plan langsung: ${titles.join(', ')}`;
    }
  }
  return stripped || raw;
}

export function formatHistoryDateHeader(
  isoDate: string,
  createdAt: string | null,
  timezone: string,
): string {
  const dateObj = parseIsoUtc(isoDate);
  const dayName = (FULL_DAYS[dateObj.getUTCDay()] ?? 'Senin').toUpperCase();
  const dayNum = dateObj.getUTCDate();
  const monthName = (FULL_MONTHS[dateObj.getUTCMonth()] ?? 'Januari').toUpperCase();
  const year = dateObj.getUTCFullYear();
  const tzShort = getTimezoneShortLabel(timezone);

  if (createdAt) {
    try {
      const clock = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(createdAt));
      return `${dayName}, ${dayNum} ${monthName} ${year} · ${clock} ${tzShort}`;
    } catch {
      return `${dayName}, ${dayNum} ${monthName} ${year}`;
    }
  }

  return `${dayName}, ${dayNum} ${monthName} ${year}`;
}

export function buildWeeklyInsight(
  plans: PlanHistoryItem[],
  rehatSessions: RehatSessionLog[],
  todayIso: string,
  offsetWeeks: number,
  onboardingProfile: OnboardingProfile | null,
  timezone: string,
): WeeklyInsightSummary {
  const week = getWeekRange(todayIso, offsetWeeks);
  const planByDate = new Map<string, PlanHistoryItem>();
  for (const item of plans) {
    if (item.plan_date >= week.startIso && item.plan_date <= week.endIso) {
      planByDate.set(item.plan_date, item);
    }
  }

  const rehatCountByDate = new Map<string, number>();
  let totalRehatSessions = 0;
  for (const session of rehatSessions) {
    if (session.date >= week.startIso && session.date <= week.endIso) {
      totalRehatSessions += 1;
      rehatCountByDate.set(session.date, (rehatCountByDate.get(session.date) ?? 0) + 1);
    }
  }

  const moodCounts: Record<WeeklyMoodId, number> = {
    lega: 0,
    capek: 0,
    senang: 0,
    biasa: 0,
    jenuh: 0,
  };

  const tutupHariMap = loadAllTutupHariRecords();

  const days: WeekDaySlot[] = week.dates.map((isoDate) => {
    const dt = parseIsoUtc(isoDate);
    const shortDay = SHORT_DAYS[dt.getUTCDay()] ?? 'Sen';
    const dayNumber = dt.getUTCDate();
    const plan = planByDate.get(isoDate) ?? null;
    const shutdownRecord = tutupHariMap[isoDate] ?? null;
    const mood: WeeklyMoodId | null = shutdownRecord
      ? shutdownRecord.mood
      : plan
        ? classifyWeeklyMood(plan)
        : null;
    const loadScore = plan ? computePlanLoadScore(plan) : null;

    if (mood) {
      moodCounts[mood] += 1;
    }

    return {
      isoDate,
      shortDay,
      dayNumber,
      axisLabel: `${shortDay} ${dayNumber}`,
      plan,
      mood,
      loadScore,
      loadLabel: loadScore !== null ? getLoadLevelLabel(loadScore) : null,
      rehatCount: rehatCountByDate.get(isoDate) ?? 0,
    };
  });

  const loggedDays = days.filter((d) => d.plan !== null);
  const moodLoggedCount = days.filter((d) => d.mood !== null).length;
  const loggedDaysCount = Math.max(loggedDays.length, moodLoggedCount);

  let dominantMood: MoodMeta | null = null;
  let dominantCount = 0;
  for (const meta of WEEKLY_MOOD_LIST) {
    if (moodCounts[meta.id] > dominantCount) {
      dominantCount = moodCounts[meta.id];
      dominantMood = meta;
    }
  }
  const dominantPercent =
    loggedDaysCount > 0 ? Math.round((dominantCount / loggedDaysCount) * 100) : 0;

  let dominantSubcopy = 'Tulis curhat atau susun plan di Dashboard agar Piko mulai memetakan rasamu.';
  if (dominantMood && dominantCount > 0) {
    if (dominantMood.id === 'lega') {
      dominantSubcopy = `${dominantCount} hari tercatat ditutup dengan kepala lebih ringan.`;
    } else if (dominantMood.id === 'capek') {
      dominantSubcopy = `${dominantCount} hari terasa cukup menguras energi, sisipkan jeda lebih awal ya.`;
    } else if (dominantMood.id === 'senang') {
      dominantSubcopy = `${dominantCount} hari berjalan dengan ritme positif dan energi terjaga.`;
    } else if (dominantMood.id === 'jenuh') {
      dominantSubcopy = `${dominantCount} hari terasa agak jenuh, coba variasi sesi pendek 25 menit.`;
    } else {
      dominantSubcopy = `${dominantCount} hari berjalan stabil tanpa lonjakan beban berarti.`;
    }
  }

  const averageLoad =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((acc, d) => acc + (d.loadScore ?? 0), 0) / loggedDays.length) * 10,
        ) / 10
      : 0;

  let peakDay: WeekDaySlot | null = null;
  for (const day of loggedDays) {
    if (!peakDay || (day.loadScore ?? 0) > (peakDay.loadScore ?? 0)) {
      peakDay = day;
    }
  }

  let recoveryDay: WeekDaySlot | null = null;
  if (peakDay) {
    const peakIndex = days.findIndex((d) => d.isoDate === peakDay.isoDate);
    for (let i = peakIndex + 1; i < days.length; i += 1) {
      const candidate = days[i];
      if (
        candidate &&
        candidate.loadScore !== null &&
        peakDay.loadScore !== null &&
        candidate.loadScore < peakDay.loadScore
      ) {
        recoveryDay = candidate;
        break;
      }
    }
  }

  let loadMoodCorrelation =
    'Belum ada catatan plan di rentang minggu ini. Begitu kamu membuat plan harian, Piko akan membaca pola beban dan perasaanmu di sini.';
  if (peakDay && peakDay.loadScore !== null) {
    if (recoveryDay && recoveryDay.loadScore !== null) {
      loadMoodCorrelation = `Beban memuncak di ${peakDay.axisLabel} (${peakDay.loadScore}/5 · ${peakDay.loadLabel}), lalu kembali melandai di ${recoveryDay.axisLabel} (${recoveryDay.loadScore}/5).`;
    } else if (peakDay.loadScore >= 3.8) {
      loadMoodCorrelation = `Beban tertinggi muncul di ${peakDay.axisLabel} (${peakDay.loadScore}/5 · ${peakDay.loadLabel}). Kurangi tugas sampingan saat jadwal padat agar sore tetap lega.`;
    } else {
      loadMoodCorrelation = `Sepanjang ${loggedDaysCount} hari tercatat minggu ini, beban mentalmu terjaga di rata-rata ${averageLoad.toFixed(1)}/5 tanpa lonjakan berat.`;
    }
  }

  const workStart = onboardingProfile?.work_start ?? '09:00';
  const [wsH = 9, wsM = 0] = workStart.split(':').map(Number);
  const focusEndMins = wsH * 60 + wsM + 150;
  const focusEndH = String(Math.floor(focusEndMins / 60) % 24).padStart(2, '0');
  const focusEndM = String(focusEndMins % 60).padStart(2, '0');
  const tzLabel = getTimezoneShortLabel(timezone);

  const allMainTasks = loggedDays.flatMap((d) => d.plan?.main_tasks ?? []);
  const doneMainTasks = allMainTasks.filter((t) => t.status === 'done');
  const avgTaskMinutes =
    allMainTasks.length > 0
      ? Math.round(
          allMainTasks.reduce((acc, t) => acc + t.estimated_minutes, 0) / allMainTasks.length,
        )
      : 35;
  const doneMainPct =
    allMainTasks.length > 0 ? Math.round((doneMainTasks.length / allMainTasks.length) * 100) : 0;

  const bestEnergyTitle = `Pagi ${workStart} - ${focusEndH}:${focusEndM} ${tzLabel} paling fokus`;
  const bestEnergyBody =
    allMainTasks.length > 0
      ? `${doneMainPct}% tugas utama minggu ini terselesaikan (${doneMainTasks.length} dari ${allMainTasks.length}). Taruh Tugas #1 di sesi awal agar sore tetap longgar.`
      : 'Simpan Tugas #1 di dua setengah jam pertama setelah mulai kerja agar energi terbaikmu tidak habis untuk urusan kecil.';
  const bestEnergyFooter =
    allMainTasks.length > 0
      ? `Rata-rata fokus: ${avgTaskMinutes} mnt/tugas · ${loggedDaysCount} dari 7 hari tercatat`
      : `Jadwal aktifmu mulai ${workStart} ${tzLabel} · Belum ada plan tercatat minggu ini`;

  const daysWithRehat = days.filter((d) => d.rehatCount > 0);
  const rehatCalmDays = daysWithRehat.filter(
    (d) => d.mood === 'lega' || d.mood === 'senang' || d.mood === 'biasa',
  );

  let rehatInsightTitle = 'Rehat 3 menit bantu sore berakhir Lega';
  let rehatInsightBody =
    'Ambil jeda stretch bahu, napas tenang, atau rehat mata di Ruang Rehat di sela blok fokus agar beban mental tidak menumpuk.';
  let rehatInsightFooter = 'Rehat fisik minggu ini: 0 sesi · Mulai jeda pertamamu di Ruang Rehat';

  if (totalRehatSessions > 0) {
    rehatInsightTitle =
      rehatCalmDays.length > 0
        ? 'Rehat singkat jaga ritme tetap ringan'
        : `${totalRehatSessions} sesi rehat tercatat minggu ini`;
    rehatInsightBody = `Di ${daysWithRehat.length} hari kamu mengambil jeda di Ruang Rehat${
      rehatCalmDays.length > 0
        ? `, ${rehatCalmDays.length} hari di antaranya ditutup dengan kondisi lebih lega.`
        : '. Pertahankan jeda rutin di tengah jadwal padatmu.'
    }`;
    rehatInsightFooter = `Rehat fisik minggu ini: ${totalRehatSessions} sesi · Aktif di ${daysWithRehat.length} hari`;
  }

  return {
    week,
    days,
    loggedDaysCount,
    moodCounts,
    dominantMood,
    dominantCount,
    dominantPercent,
    dominantSubcopy,
    averageLoad,
    peakDay,
    recoveryDay,
    loadMoodCorrelation,
    bestEnergyTitle,
    bestEnergyBody,
    bestEnergyFooter,
    rehatInsightTitle,
    rehatInsightBody,
    rehatInsightFooter,
    totalRehatSessions,
  };
}
