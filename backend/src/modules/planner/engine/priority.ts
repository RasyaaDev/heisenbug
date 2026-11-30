import type { FactorScore, MentalLoadLevel } from './mentalLoad.js';

export type TaskType = 'main' | 'side';

export interface PriorityCandidate {
  suggested_type: TaskType;
  stakes: FactorScore;
  time_pressure: FactorScore;
  user_emphasis: FactorScore;
  estimated_minutes: number;
  mental_load: MentalLoadLevel;
}

export interface RankedTaskResult<T extends PriorityCandidate> {
  item: T;
  priority_score: number;
  task_type: TaskType;
  priority_rank: number;
}

export const MAX_MAIN_TASKS = 3;

export function computeDurationNorm(minutes: number): FactorScore {
  if (minutes < 30) return 0;
  if (minutes <= 90) return 1;
  return 2;
}

export function computePriorityScore(candidate: {
  stakes: FactorScore;
  time_pressure: FactorScore;
  user_emphasis: FactorScore;
  estimated_minutes: number;
}): number {
  const durationNorm = computeDurationNorm(candidate.estimated_minutes);
  const score =
    0.4 * candidate.stakes +
    0.3 * candidate.time_pressure +
    0.2 * candidate.user_emphasis +
    0.1 * durationNorm;
  return Math.round(score * 1000) / 1000;
}

interface InternalEntry<T extends PriorityCandidate> {
  item: T;
  originalIndex: number;
  priority_score: number;
  resolvedType: TaskType;
}

function compareEntries<T extends PriorityCandidate>(a: InternalEntry<T>, b: InternalEntry<T>): number {
  if (b.priority_score !== a.priority_score) return b.priority_score - a.priority_score;
  if (b.item.mental_load !== a.item.mental_load) return b.item.mental_load - a.item.mental_load;
  if (b.item.time_pressure !== a.item.time_pressure) return b.item.time_pressure - a.item.time_pressure;
  if (b.item.estimated_minutes !== a.item.estimated_minutes) {
    return b.item.estimated_minutes - a.item.estimated_minutes;
  }
  return a.originalIndex - b.originalIndex;
}

export function rankAndEnforceTasks<T extends PriorityCandidate>(
  candidates: readonly T[],
): RankedTaskResult<T>[] {
  if (candidates.length === 0) return [];

  const entries: InternalEntry<T>[] = candidates.map((item, originalIndex) => {
    const priority_score = computePriorityScore(item);
    // Demote trivial tasks marked main unless the user explicitly emphasized them.
    const isTrivial = priority_score < 0.4 && item.user_emphasis < 2;
    const resolvedType: TaskType = item.suggested_type === 'main' && !isTrivial ? 'main' : 'side';

    return { item, originalIndex, priority_score, resolvedType };
  });

  const mainCandidates = entries.filter((e) => e.resolvedType === 'main').sort(compareEntries);

  for (const extra of mainCandidates.slice(MAX_MAIN_TASKS)) {
    extra.resolvedType = 'side';
  }

  // Promote one heavy task when the LLM returns zero main tasks on a demanding day.
  if (mainCandidates.length === 0) {
    const topOverall = [...entries].sort(compareEntries)[0];
    if (topOverall && (topOverall.priority_score >= 1.2 || topOverall.item.mental_load >= 4)) {
      topOverall.resolvedType = 'main';
    }
  }

  const finalMain = entries.filter((e) => e.resolvedType === 'main').sort(compareEntries);
  const finalSide = entries.filter((e) => e.resolvedType === 'side').sort(compareEntries);

  const rankedMain: RankedTaskResult<T>[] = finalMain.map((entry, idx) => ({
    item: entry.item,
    priority_score: entry.priority_score,
    task_type: 'main',
    priority_rank: idx + 1,
  }));

  const rankedSide: RankedTaskResult<T>[] = finalSide.map((entry, idx) => ({
    item: entry.item,
    priority_score: entry.priority_score,
    task_type: 'side',
    priority_rank: idx + 1,
  }));

  return [...rankedMain, ...rankedSide];
}
