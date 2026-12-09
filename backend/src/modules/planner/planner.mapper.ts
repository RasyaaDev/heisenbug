import { fromMysqlDateOnly, fromMysqlDateTime, fromMysqlTimeOnly } from '../../utils/dates.js';
import { parseJsonColumn } from '../../utils/json.js';
import {
  computeCapacitySummary,
  type CapacityStatus,
  type CapacitySummary,
} from './engine/capacity.js';
import {
  getMentalLoadLabel,
  type FactorScore,
  type MentalLoadLabel,
  type MentalLoadLevel,
} from './engine/mentalLoad.js';
import type { TaskType } from './engine/priority.js';

export type AiStatus = 'ok' | 'needs_clarification' | 'no_tasks' | 'safety';
export type TaskSource = 'ai' | 'manual';
export type TaskStatus = 'todo' | 'done' | 'skipped';
export type AiConfidence = 'low' | 'medium' | 'high';

export interface FactorsEvidence {
  cognitive: string;
  stakes: string;
  time_pressure: string;
  social: string;
  uncertainty: string;
  emotion: string;
}

export interface DailyPlanRow {
  id: string;
  user_id: string;
  plan_date: Date | string;
  raw_dump: string;
  ai_status: AiStatus;
  ai_summary: string | null;
  clarifying_questions_json: unknown;
  available_work_minutes: number;
  total_estimated_minutes: number;
  daily_stress_score: string | number;
  capacity_status: CapacityStatus;
  llm_provider: string | null;
  llm_model: string | null;
  prompt_version: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface PlanTaskRow {
  id: string;
  plan_id: string;
  user_id: string;
  source: TaskSource;
  title: string;
  suggested_type: TaskType | null;
  task_type: TaskType;
  priority_score: string | number;
  priority_rank: number;
  user_emphasis: number;
  p1_cognitive: number;
  p2_stakes: number;
  p3_time_pressure: number;
  p4_social: number;
  p5_uncertainty: number;
  p6_emotion: number;
  factors_evidence_json: unknown;
  ai_mental_load: number | null;
  ai_estimated_minutes: number | null;
  mental_load: number;
  estimated_minutes: number;
  is_mental_load_overridden: number | boolean;
  is_duration_overridden: number | boolean;
  is_type_overridden: number | boolean;
  hint_fixed_start: string | null;
  hint_deadline: string | null;
  outside_work_hours: number | boolean;
  scheduled_start: string | null;
  scheduled_end: string | null;
  source_quote: string | null;
  ai_confidence: AiConfidence | null;
  status: TaskStatus;
  completed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface FactorDetailDto {
  score: FactorScore;
  evidence: string;
}

export interface TaskFactorsDto {
  cognitive: FactorDetailDto;
  stakes: FactorDetailDto;
  time_pressure: FactorDetailDto;
  social: FactorDetailDto;
  uncertainty: FactorDetailDto;
  emotion: FactorDetailDto;
}

export interface PlanTaskDto {
  id: string;
  plan_id: string;
  source: TaskSource;
  title: string;
  task_type: TaskType;
  priority_score: number;
  priority_rank: number;
  mental_load: MentalLoadLevel;
  mental_load_label: MentalLoadLabel;
  estimated_minutes: number;
  factors: TaskFactorsDto | null;
  time_hint: {
    fixed_start: string | null;
    deadline: string | null;
  };
  outside_work_hours: boolean;
  scheduled_start: string | null;
  scheduled_end: string | null;
  source_quote: string | null;
  ai_confidence: AiConfidence | null;
  overrides: {
    mental_load: boolean;
    estimated_minutes: boolean;
    task_type: boolean;
  };
  status: TaskStatus;
  completed_at: string | null;
}

export interface ClarifyingPromptDto {
  question: string;
  placeholder: string;
  options: string[];
}

export interface DailyPlanDto {
  id: string;
  plan_date: string;
  ai_status: AiStatus;
  ai_summary: string | null;
  clarifying_questions: string[];
  clarifying_prompts: ClarifyingPromptDto[];
  capacity: CapacitySummary;
  main_tasks: PlanTaskDto[];
  side_tasks: PlanTaskDto[];
  created_at: string | null;
  updated_at: string | null;
}

export function parseClarifyingPrompts(raw: unknown): ClarifyingPromptDto[] {
  const parsed = parseJsonColumn<unknown[]>(raw, []);
  if (!Array.isArray(parsed)) return [];
  const results: ClarifyingPromptDto[] = [];
  for (const item of parsed) {
    if (typeof item === 'string') {
      const q = item.trim();
      if (q.length > 0) {
        results.push({ question: q, placeholder: '', options: [] });
      }
      continue;
    }
    if (item && typeof item === 'object' && 'question' in item) {
      const candidate = item as {
        question?: unknown;
        placeholder?: unknown;
        options?: unknown;
      };
      const q = typeof candidate.question === 'string' ? candidate.question.trim() : '';
      if (!q) continue;
      const placeholder =
        typeof candidate.placeholder === 'string' ? candidate.placeholder.trim() : '';
      const options = Array.isArray(candidate.options)
        ? candidate.options
            .filter((opt): opt is string => typeof opt === 'string')
            .map((opt) => opt.trim())
            .filter((opt) => opt.length > 0)
            .slice(0, 5)
        : [];
      results.push({ question: q, placeholder, options });
    }
  }
  return results.slice(0, 2);
}

const EMPTY_EVIDENCE: FactorsEvidence = {
  cognitive: '',
  stakes: '',
  time_pressure: '',
  social: '',
  uncertainty: '',
  emotion: '',
};

export function serializeTask(row: PlanTaskRow): PlanTaskDto {
  const mentalLoad = row.mental_load as MentalLoadLevel;
  const evidence = parseJsonColumn<FactorsEvidence>(row.factors_evidence_json, EMPTY_EVIDENCE);

  const factors: TaskFactorsDto | null =
    row.source === 'ai'
      ? {
          cognitive: { score: row.p1_cognitive as FactorScore, evidence: evidence.cognitive ?? '' },
          stakes: { score: row.p2_stakes as FactorScore, evidence: evidence.stakes ?? '' },
          time_pressure: {
            score: row.p3_time_pressure as FactorScore,
            evidence: evidence.time_pressure ?? '',
          },
          social: { score: row.p4_social as FactorScore, evidence: evidence.social ?? '' },
          uncertainty: {
            score: row.p5_uncertainty as FactorScore,
            evidence: evidence.uncertainty ?? '',
          },
          emotion: { score: row.p6_emotion as FactorScore, evidence: evidence.emotion ?? '' },
        }
      : null;

  return {
    id: row.id,
    plan_id: row.plan_id,
    source: row.source,
    title: row.title,
    task_type: row.task_type,
    priority_score: Number(row.priority_score),
    priority_rank: row.priority_rank,
    mental_load: mentalLoad,
    mental_load_label: getMentalLoadLabel(mentalLoad),
    estimated_minutes: row.estimated_minutes,
    factors,
    time_hint: {
      fixed_start: fromMysqlTimeOnly(row.hint_fixed_start),
      deadline: fromMysqlTimeOnly(row.hint_deadline),
    },
    outside_work_hours: Boolean(row.outside_work_hours),
    scheduled_start: fromMysqlTimeOnly(row.scheduled_start),
    scheduled_end: fromMysqlTimeOnly(row.scheduled_end),
    source_quote: row.source_quote,
    ai_confidence: row.ai_confidence,
    overrides: {
      mental_load: Boolean(row.is_mental_load_overridden),
      estimated_minutes: Boolean(row.is_duration_overridden),
      task_type: Boolean(row.is_type_overridden),
    },
    status: row.status,
    completed_at: fromMysqlDateTime(row.completed_at),
  };
}

export function serializePlan(plan: DailyPlanRow, taskRows: readonly PlanTaskRow[]): DailyPlanDto {
  const serializedTasks = taskRows.map(serializeTask);
  const capacity = computeCapacitySummary(
    serializedTasks.map((t) => ({
      estimated_minutes: t.estimated_minutes,
      mental_load: t.mental_load,
      outside_work_hours: t.outside_work_hours,
      status: t.status,
    })),
    plan.available_work_minutes,
  );

  const mainTasks = serializedTasks
    .filter((t) => t.task_type === 'main')
    .sort((a, b) => a.priority_rank - b.priority_rank);
  const sideTasks = serializedTasks
    .filter((t) => t.task_type === 'side')
    .sort((a, b) => a.priority_rank - b.priority_rank);

  const clarifyingPrompts = parseClarifyingPrompts(plan.clarifying_questions_json);

  return {
    id: plan.id,
    plan_date: fromMysqlDateOnly(plan.plan_date),
    ai_status: plan.ai_status,
    ai_summary: plan.ai_summary,
    clarifying_questions: clarifyingPrompts.map((item) => item.question),
    clarifying_prompts: clarifyingPrompts,
    capacity,
    main_tasks: mainTasks,
    side_tasks: sideTasks,
    created_at: fromMysqlDateTime(plan.created_at),
    updated_at: fromMysqlDateTime(plan.updated_at),
  };
}
