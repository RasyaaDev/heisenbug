import { pool, type DbClient, type Queryable } from '../../db/pool.js';
import type { AiExtractionLogMeta } from '../ai/extractor.js';
import type { CapacityStatus } from './engine/capacity.js';
import type { TaskType } from './engine/priority.js';
import type {
  AiConfidence,
  AiStatus,
  ClarifyingPromptDto,
  DailyPlanRow,
  FactorsEvidence,
  PlanTaskRow,
  TaskSource,
  TaskStatus,
} from './planner.mapper.js';

export interface InsertPlanInput {
  id: string;
  userId: string;
  planDate: string;
  rawDump: string;
  aiStatus: AiStatus;
  aiSummary: string | null;
  clarifyingQuestions: ClarifyingPromptDto[];
  availableWorkMinutes: number;
  totalEstimatedMinutes: number;
  dailyStressScore: number;
  capacityStatus: CapacityStatus;
  llmProvider: string | null;
  llmModel: string | null;
  promptVersion: string | null;
}

export interface InsertTaskInput {
  id: string;
  planId: string;
  userId: string;
  source: TaskSource;
  title: string;
  suggestedType: TaskType | null;
  taskType: TaskType;
  priorityScore: number;
  priorityRank: number;
  userEmphasis: number;
  p1Cognitive: number;
  p2Stakes: number;
  p3TimePressure: number;
  p4Social: number;
  p5Uncertainty: number;
  p6Emotion: number;
  factorsEvidence: FactorsEvidence | null;
  aiMentalLoad: number | null;
  aiEstimatedMinutes: number | null;
  mentalLoad: number;
  estimatedMinutes: number;
  hintFixedStart: string | null;
  hintDeadline: string | null;
  outsideWorkHours: boolean;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  sourceQuote: string | null;
  aiConfidence: AiConfidence | null;
}

export interface UpdateTaskFields {
  title: string;
  taskType: TaskType;
  priorityRank: number;
  mentalLoad: number;
  estimatedMinutes: number;
  isMentalLoadOverridden: boolean;
  isDurationOverridden: boolean;
  isTypeOverridden: boolean;
  outsideWorkHours: boolean;
  hintFixedStart: string | null;
  hintDeadline: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  status: TaskStatus;
  completedAt: Date | null;
}

const PLAN_SELECT_COLUMNS = `
  id,
  user_id,
  TO_CHAR(plan_date, 'YYYY-MM-DD') AS plan_date,
  raw_dump,
  ai_status,
  ai_summary,
  clarifying_questions_json,
  available_work_minutes,
  total_estimated_minutes,
  daily_stress_score,
  capacity_status,
  llm_provider,
  llm_model,
  prompt_version,
  created_at,
  updated_at
`;

const TASK_SELECT_COLUMNS = `
  id,
  plan_id,
  user_id,
  source,
  title,
  suggested_type,
  task_type,
  priority_score,
  priority_rank,
  user_emphasis,
  p1_cognitive,
  p2_stakes,
  p3_time_pressure,
  p4_social,
  p5_uncertainty,
  p6_emotion,
  factors_evidence_json,
  ai_mental_load,
  ai_estimated_minutes,
  mental_load,
  estimated_minutes,
  is_mental_load_overridden,
  is_duration_overridden,
  is_type_overridden,
  TO_CHAR(hint_fixed_start, 'HH24:MI') AS hint_fixed_start,
  TO_CHAR(hint_deadline, 'HH24:MI') AS hint_deadline,
  outside_work_hours,
  TO_CHAR(scheduled_start, 'HH24:MI') AS scheduled_start,
  TO_CHAR(scheduled_end, 'HH24:MI') AS scheduled_end,
  source_quote,
  ai_confidence,
  status,
  completed_at,
  created_at,
  updated_at
`;

function toSqlTime(hhmm: string | null): string | null {
  return hhmm ? `${hhmm}:00` : null;
}

export class PlannerRepository {
  async findPlanByUserAndDate(
    userId: string,
    planDate: string,
    conn: Queryable = pool,
    forUpdate = false,
  ): Promise<DailyPlanRow | null> {
    const lockClause = forUpdate ? 'FOR UPDATE' : '';
    const { rows } = await conn.query<DailyPlanRow>(
      `SELECT ${PLAN_SELECT_COLUMNS}
       FROM daily_plans
       WHERE user_id = $1 AND plan_date = $2
       LIMIT 1 ${lockClause}`,
      [userId, planDate],
    );
    return rows[0] ?? null;
  }

  async findPlanById(
    planId: string,
    userId: string,
    conn: Queryable = pool,
    forUpdate = false,
  ): Promise<DailyPlanRow | null> {
    const lockClause = forUpdate ? 'FOR UPDATE' : '';
    const { rows } = await conn.query<DailyPlanRow>(
      `SELECT ${PLAN_SELECT_COLUMNS}
       FROM daily_plans
       WHERE id = $1 AND user_id = $2
       LIMIT 1 ${lockClause}`,
      [planId, userId],
    );
    return rows[0] ?? null;
  }

  async findTasksByPlanId(
    planId: string,
    conn: Queryable = pool,
    forUpdate = false,
  ): Promise<PlanTaskRow[]> {
    const lockClause = forUpdate ? 'FOR UPDATE' : '';
    const { rows } = await conn.query<PlanTaskRow>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM plan_tasks
       WHERE plan_id = $1
       ORDER BY CASE task_type WHEN 'main' THEN 1 ELSE 2 END, priority_rank ASC, created_at ASC ${lockClause}`,
      [planId],
    );
    return rows;
  }

  async findTaskById(
    taskId: string,
    userId: string,
    conn: Queryable = pool,
    forUpdate = false,
  ): Promise<PlanTaskRow | null> {
    const lockClause = forUpdate ? 'FOR UPDATE' : '';
    const { rows } = await conn.query<PlanTaskRow>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM plan_tasks
       WHERE id = $1 AND user_id = $2
       LIMIT 1 ${lockClause}`,
      [taskId, userId],
    );
    return rows[0] ?? null;
  }

  async insertPlan(conn: DbClient, data: InsertPlanInput): Promise<void> {
    await conn.query(
      `INSERT INTO daily_plans (
         id, user_id, plan_date, raw_dump, ai_status, ai_summary,
         clarifying_questions_json, available_work_minutes, total_estimated_minutes,
         daily_stress_score, capacity_status, llm_provider, llm_model, prompt_version
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $12, $13, $14)`,
      [
        data.id,
        data.userId,
        data.planDate,
        data.rawDump,
        data.aiStatus,
        data.aiSummary,
        JSON.stringify(data.clarifyingQuestions),
        data.availableWorkMinutes,
        data.totalEstimatedMinutes,
        data.dailyStressScore,
        data.capacityStatus,
        data.llmProvider,
        data.llmModel,
        data.promptVersion,
      ],
    );
  }

  async replacePlanContent(conn: DbClient, data: Omit<InsertPlanInput, 'userId' | 'planDate'>): Promise<void> {
    await conn.query(
      `UPDATE daily_plans
       SET raw_dump = $1,
           ai_status = $2,
           ai_summary = $3,
           clarifying_questions_json = $4::jsonb,
           available_work_minutes = $5,
           total_estimated_minutes = $6,
           daily_stress_score = $7,
           capacity_status = $8,
           llm_provider = $9,
           llm_model = $10,
           prompt_version = $11,
           updated_at = NOW()
       WHERE id = $12`,
      [
        data.rawDump,
        data.aiStatus,
        data.aiSummary,
        JSON.stringify(data.clarifyingQuestions),
        data.availableWorkMinutes,
        data.totalEstimatedMinutes,
        data.dailyStressScore,
        data.capacityStatus,
        data.llmProvider,
        data.llmModel,
        data.promptVersion,
        data.id,
      ],
    );

    await conn.query('DELETE FROM plan_tasks WHERE plan_id = $1', [data.id]);
  }

  async insertTask(conn: DbClient, data: InsertTaskInput): Promise<void> {
    await conn.query(
      `INSERT INTO plan_tasks (
         id, plan_id, user_id, source, title,
         suggested_type, task_type, priority_score, priority_rank, user_emphasis,
         p1_cognitive, p2_stakes, p3_time_pressure, p4_social, p5_uncertainty, p6_emotion,
         factors_evidence_json, ai_mental_load, ai_estimated_minutes, mental_load, estimated_minutes,
         hint_fixed_start, hint_deadline, outside_work_hours, scheduled_start, scheduled_end,
         source_quote, ai_confidence
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17::jsonb, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28)`,
      [
        data.id,
        data.planId,
        data.userId,
        data.source,
        data.title,
        data.suggestedType,
        data.taskType,
        data.priorityScore,
        data.priorityRank,
        data.userEmphasis,
        data.p1Cognitive,
        data.p2Stakes,
        data.p3TimePressure,
        data.p4Social,
        data.p5Uncertainty,
        data.p6Emotion,
        data.factorsEvidence ? JSON.stringify(data.factorsEvidence) : null,
        data.aiMentalLoad,
        data.aiEstimatedMinutes,
        data.mentalLoad,
        data.estimatedMinutes,
        toSqlTime(data.hintFixedStart),
        toSqlTime(data.hintDeadline),
        data.outsideWorkHours,
        toSqlTime(data.scheduledStart),
        toSqlTime(data.scheduledEnd),
        data.sourceQuote,
        data.aiConfidence,
      ],
    );
  }

  async updateTask(conn: DbClient, taskId: string, fields: UpdateTaskFields): Promise<void> {
    await conn.query(
      `UPDATE plan_tasks
       SET title = $1,
           task_type = $2,
           priority_rank = $3,
           mental_load = $4,
           estimated_minutes = $5,
           is_mental_load_overridden = $6,
           is_duration_overridden = $7,
           is_type_overridden = $8,
           outside_work_hours = $9,
           hint_fixed_start = $10,
           hint_deadline = $11,
           scheduled_start = $12,
           scheduled_end = $13,
           status = $14,
           completed_at = $15,
           updated_at = NOW()
       WHERE id = $16`,
      [
        fields.title,
        fields.taskType,
        fields.priorityRank,
        fields.mentalLoad,
        fields.estimatedMinutes,
        fields.isMentalLoadOverridden,
        fields.isDurationOverridden,
        fields.isTypeOverridden,
        fields.outsideWorkHours,
        toSqlTime(fields.hintFixedStart),
        toSqlTime(fields.hintDeadline),
        toSqlTime(fields.scheduledStart),
        toSqlTime(fields.scheduledEnd),
        fields.status,
        fields.completedAt,
        taskId,
      ],
    );
  }

  async deleteTask(conn: DbClient, taskId: string, userId: string): Promise<boolean> {
    const result = await conn.query(
      'DELETE FROM plan_tasks WHERE id = $1 AND user_id = $2',
      [taskId, userId],
    );
    return result.rowCount === 1;
  }

  async updateTaskPriorityRank(
    conn: DbClient,
    params: {
      taskId: string;
      userId: string;
      planId: string;
      taskType: 'main' | 'side';
      priorityRank: number;
    },
  ): Promise<void> {
    await conn.query(
      `UPDATE plan_tasks
       SET priority_rank = $1,
           updated_at = NOW()
       WHERE id = $2 AND user_id = $3 AND plan_id = $4 AND task_type = $5`,
      [params.priorityRank, params.taskId, params.userId, params.planId, params.taskType],
    );
  }

  async updatePlanCapacity(
    conn: DbClient,
    planId: string,
    summary: {
      totalEstimatedMinutes: number;
      dailyStressScore: number;
      capacityStatus: CapacityStatus;
    },
  ): Promise<void> {
    await conn.query(
      `UPDATE daily_plans
       SET total_estimated_minutes = $1,
           daily_stress_score = $2,
           capacity_status = $3,
           updated_at = NOW()
       WHERE id = $4`,
      [
        summary.totalEstimatedMinutes,
        summary.dailyStressScore,
        summary.capacityStatus,
        planId,
      ],
    );
  }

  async findAllPlansByUser(userId: string, conn: Queryable = pool): Promise<DailyPlanRow[]> {
    const { rows } = await conn.query<DailyPlanRow>(
      `SELECT ${PLAN_SELECT_COLUMNS}
       FROM daily_plans
       WHERE user_id = $1
       ORDER BY plan_date DESC, updated_at DESC`,
      [userId],
    );
    return rows;
  }

  async findPlansByUserInRange(
    userId: string,
    options: { start?: string; end?: string; limit: number },
    conn: Queryable = pool,
  ): Promise<DailyPlanRow[]> {
    const params: unknown[] = [userId];
    const clauses: string[] = ['user_id = $1'];
    if (options.start) {
      params.push(options.start);
      clauses.push(`plan_date >= $${params.length}`);
    }
    if (options.end) {
      params.push(options.end);
      clauses.push(`plan_date <= $${params.length}`);
    }
    params.push(options.limit);
    const { rows } = await conn.query<DailyPlanRow>(
      `SELECT ${PLAN_SELECT_COLUMNS}
       FROM daily_plans
       WHERE ${clauses.join(' AND ')}
       ORDER BY plan_date DESC, updated_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return rows;
  }

  async findTasksByPlanIds(planIds: readonly string[], conn: Queryable = pool): Promise<PlanTaskRow[]> {
    if (planIds.length === 0) return [];
    const { rows } = await conn.query<PlanTaskRow>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM plan_tasks
       WHERE plan_id = ANY($1::uuid[])
       ORDER BY CASE task_type WHEN 'main' THEN 1 ELSE 2 END, priority_rank ASC, created_at ASC`,
      [planIds],
    );
    return rows;
  }

  async findAllTasksByUser(userId: string, conn: Queryable = pool): Promise<PlanTaskRow[]> {
    const { rows } = await conn.query<PlanTaskRow>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM plan_tasks
       WHERE user_id = $1
       ORDER BY created_at ASC`,
      [userId],
    );
    return rows;
  }

  async deleteAllPlansByUser(userId: string, conn: Queryable = pool): Promise<number> {
    const result = await conn.query('DELETE FROM daily_plans WHERE user_id = $1', [userId]);
    return result.rowCount ?? 0;
  }

  async insertAiLog(
    conn: Queryable,
    data: {
      id: string;
      userId: string;
      planId: string | null;
      meta: AiExtractionLogMeta;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO ai_generation_logs (
         id, user_id, plan_id, provider, model, prompt_version,
         status, retry_count, latency_ms, input_tokens, output_tokens, error_code
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        data.id,
        data.userId,
        data.planId,
        data.meta.provider,
        data.meta.model,
        data.meta.promptVersion,
        data.meta.status,
        data.meta.retryCount,
        data.meta.latencyMs,
        data.meta.inputTokens,
        data.meta.outputTokens,
        data.meta.errorCode,
      ],
    );
  }
}

export const plannerRepository = new PlannerRepository();
