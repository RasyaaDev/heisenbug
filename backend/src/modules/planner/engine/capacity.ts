export type CapacityStatus = 'safe' | 'tight' | 'overloaded';

export interface WorkBreak {
  start: string;
  end: string;
  label: string;
}

export interface CapacityTaskInput {
  id?: string;
  title?: string;
  estimated_minutes: number;
  mental_load: number;
  outside_work_hours: boolean;
  status?: 'todo' | 'done' | 'skipped';
  scheduled_start?: string | null;
  scheduled_end?: string | null;
}

export interface CapacitySummary {
  available_work_minutes: number;
  total_estimated_minutes: number;
  outside_work_minutes: number;
  utilization_ratio: number;
  daily_stress_score: number;
  stress_threshold: number;
  status: CapacityStatus;
  warning: string | null;
}

export interface ScheduleWarning {
  code: 'BREAK_CONFLICT' | 'OUTSIDE_WORK_HOURS' | 'TASK_OVERLAP';
  message: string;
  related_task_id?: string;
}

export function hhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m)) {
    throw new Error(`Invalid HH:MM time string: ${hhmm}`);
  }
  return h * 60 + m;
}

export function computeAvailableWorkMinutes(
  workStart: string,
  workEnd: string,
  breaks: readonly WorkBreak[],
): number {
  const startMin = hhmmToMinutes(workStart);
  const endMin = hhmmToMinutes(workEnd);
  const breakMinutes = breaks.reduce((acc, b) => {
    const bStart = hhmmToMinutes(b.start);
    const bEnd = hhmmToMinutes(b.end);
    return acc + Math.max(0, bEnd - bStart);
  }, 0);
  return Math.max(0, endMin - startMin - breakMinutes);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function intervalsOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

export function computeCapacitySummary(
  tasks: readonly CapacityTaskInput[],
  availableWorkMinutes: number,
): CapacitySummary {
  const activeTasks = tasks.filter((t) => t.status !== 'skipped');

  let totalWorkMinutes = 0;
  let outsideWorkMinutes = 0;
  let stressScore = 0;

  for (const task of activeTasks) {
    if (task.outside_work_hours) {
      outsideWorkMinutes += task.estimated_minutes;
    } else {
      totalWorkMinutes += task.estimated_minutes;
    }
    stressScore += task.mental_load * (task.estimated_minutes / 60);
  }

  const dailyStressScore = round2(stressScore);
  const stressThreshold = round2(Math.max(8, (availableWorkMinutes / 60) * 2.5));
  const utilizationRatio = availableWorkMinutes > 0 ? round2(totalWorkMinutes / availableWorkMinutes) : 0;

  let status: CapacityStatus = 'safe';
  let warning: string | null = null;

  if (utilizationRatio > 1 || dailyStressScore > stressThreshold) {
    status = 'overloaded';
    if (utilizationRatio > 1) {
      const overMinutes = totalWorkMinutes - availableWorkMinutes;
      const overText =
        overMinutes >= 60
          ? `sekitar ${round2(overMinutes / 60)} jam`
          : `${overMinutes} menit`;
      warning = `Besok kelihatannya agak sesak nih, lewat ${overText} dari jam kerjamu. Mau geser beberapa tugas sampingan ke hari lain biar masih ada ruang bernapas?`;
    } else {
      warning =
        'Beban mental besok cukup tinggi meskipun waktunya masih masuk. Coba selingi jeda istirahat atau kurangi tugas sampingan kalau terasa berat ya.';
    }
  } else if (utilizationRatio > 0.85 || dailyStressScore > stressThreshold * 0.85) {
    status = 'tight';
    warning =
      'Jadwal kerjamu besok lumayan padat. Sisakan sedikit jeda di antara tugas berat biar nggak gampang kewalahan.';
  }

  return {
    available_work_minutes: availableWorkMinutes,
    total_estimated_minutes: totalWorkMinutes,
    outside_work_minutes: outsideWorkMinutes,
    utilization_ratio: utilizationRatio,
    daily_stress_score: dailyStressScore,
    stress_threshold: stressThreshold,
    status,
    warning,
  };
}

export function checkManualScheduleWarnings(
  target: {
    id: string;
    outside_work_hours: boolean;
    scheduled_start: string | null;
    scheduled_end: string | null;
  },
  allPlanTasks: readonly {
    id: string;
    title: string;
    status: 'todo' | 'done' | 'skipped';
    scheduled_start: string | null;
    scheduled_end: string | null;
  }[],
  profile: {
    work_start: string;
    work_end: string;
    breaks: readonly WorkBreak[];
  },
): ScheduleWarning[] {
  if (!target.scheduled_start || !target.scheduled_end) {
    return [];
  }

  const warnings: ScheduleWarning[] = [];
  const targetStart = hhmmToMinutes(target.scheduled_start);
  const targetEnd = hhmmToMinutes(target.scheduled_end);
  const workStart = hhmmToMinutes(profile.work_start);
  const workEnd = hhmmToMinutes(profile.work_end);

  if (!target.outside_work_hours && (targetStart < workStart || targetEnd > workEnd)) {
    warnings.push({
      code: 'OUTSIDE_WORK_HOURS',
      message: `Jam yang kamu pilih di luar jam kerjamu (${profile.work_start}-${profile.work_end}). Tetap aku simpan ya.`,
    });
  }

  for (const brk of profile.breaks) {
    const bStart = hhmmToMinutes(brk.start);
    const bEnd = hhmmToMinutes(brk.end);
    if (intervalsOverlap(targetStart, targetEnd, bStart, bEnd)) {
      warnings.push({
        code: 'BREAK_CONFLICT',
        message: `Jam ini bentrok sama waktu "${brk.label}" (${brk.start}-${brk.end}). Jangan lupa tetap rehat ya.`,
      });
      break;
    }
  }

  for (const other of allPlanTasks) {
    if (other.id === target.id || other.status === 'skipped') continue;
    if (!other.scheduled_start || !other.scheduled_end) continue;
    const oStart = hhmmToMinutes(other.scheduled_start);
    const oEnd = hhmmToMinutes(other.scheduled_end);
    if (intervalsOverlap(targetStart, targetEnd, oStart, oEnd)) {
      warnings.push({
        code: 'TASK_OVERLAP',
        message: `Waktunya beririsan dengan "${other.title}" (${other.scheduled_start}-${other.scheduled_end}).`,
        related_task_id: other.id,
      });
    }
  }

  return warnings;
}
