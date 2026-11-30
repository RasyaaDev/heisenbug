export type FactorScore = 0 | 1 | 2;
export type MentalLoadLevel = 1 | 2 | 3 | 4 | 5;

export type MentalLoadLabel = 'Santai' | 'Ringan' | 'Sedang' | 'Berat' | 'Sangat berat';

export interface MentalLoadFactors {
  cognitive: FactorScore;
  stakes: FactorScore;
  time_pressure: FactorScore;
  social: FactorScore;
  uncertainty: FactorScore;
  emotion: FactorScore;
}

export interface FactorWeights {
  cognitive: number;
  stakes: number;
  time_pressure: number;
  social: number;
  uncertainty: number;
  emotion: number;
}

export const DEFAULT_FACTOR_WEIGHTS: FactorWeights = {
  cognitive: 1,
  stakes: 1,
  time_pressure: 1,
  social: 1,
  uncertainty: 1,
  emotion: 1,
};

export type DurationMultipliers = {
  '0': number;
  '1': number;
  '2': number;
};

export const DEFAULT_DURATION_MULTIPLIERS: DurationMultipliers = {
  '0': 1,
  '1': 1,
  '2': 1,
};

const FACTOR_KEYS: readonly (keyof MentalLoadFactors)[] = [
  'cognitive',
  'stakes',
  'time_pressure',
  'social',
  'uncertainty',
  'emotion',
];

const MENTAL_LOAD_LABELS: Record<MentalLoadLevel, MentalLoadLabel> = {
  1: 'Santai',
  2: 'Ringan',
  3: 'Sedang',
  4: 'Berat',
  5: 'Sangat berat',
};

function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1.5, Math.max(0.5, value));
}

export function computeNormalizedFactorTotal(
  factors: MentalLoadFactors,
  weights: FactorWeights = DEFAULT_FACTOR_WEIGHTS,
): number {
  let weightedSum = 0;
  let weightSum = 0;

  for (const key of FACTOR_KEYS) {
    const w = clampWeight(weights[key]);
    weightedSum += w * factors[key];
    weightSum += w;
  }

  // Rescale to 0-12 so personalized factor weights preserve level thresholds.
  const scaled = weightSum > 0 ? (weightedSum / weightSum) * 6 : 0;
  return Math.round(scaled * 10) / 10;
}

export function mapTotalToMentalLoadLevel(normalizedTotal: number): MentalLoadLevel {
  if (normalizedTotal < 1.5) return 1;
  if (normalizedTotal < 3.5) return 2;
  if (normalizedTotal < 6.5) return 3;
  if (normalizedTotal < 9.5) return 4;
  return 5;
}

export function computeMentalLoad(
  factors: MentalLoadFactors,
  weights: FactorWeights = DEFAULT_FACTOR_WEIGHTS,
): { normalizedTotal: number; level: MentalLoadLevel; label: MentalLoadLabel } {
  const normalizedTotal = computeNormalizedFactorTotal(factors, weights);
  const level = mapTotalToMentalLoadLevel(normalizedTotal);
  return {
    normalizedTotal,
    level,
    label: MENTAL_LOAD_LABELS[level],
  };
}

export function getMentalLoadLabel(level: MentalLoadLevel): MentalLoadLabel {
  return MENTAL_LOAD_LABELS[level];
}

export function normalizeDurationMinutes(
  rawMinutes: number,
  uncertaintyScore: FactorScore = 0,
  multipliers: DurationMultipliers = DEFAULT_DURATION_MULTIPLIERS,
): number {
  const key = String(uncertaintyScore) as keyof DurationMultipliers;
  const rawMultiplier = multipliers[key];
  const safeMultiplier = Number.isFinite(rawMultiplier)
    ? Math.min(2.5, Math.max(0.5, rawMultiplier))
    : 1;

  const adjusted = rawMinutes * safeMultiplier;
  const rounded = Math.round(adjusted / 5) * 5;
  return Math.min(480, Math.max(5, rounded));
}
