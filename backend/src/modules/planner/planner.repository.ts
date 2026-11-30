import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db/pool.js';
import { toMysqlDateTime } from '../../utils/dates.js';
import type { AiExtractionLogMeta } from '../ai/extractor.js';
import type { CapacityStatus } from './engine/capacity.js';
import type { TaskType } from './engine/priority.js';
import type {
  AiConfidence,
  AiStatus,
  DailyPlanRow,
  FactorsEvidence,
  PlanTaskRow,
  TaskSource,
  TaskStatus,
} from './planner.mapper.js';

type Queryable = typeof pool | PoolConnection;

interface DailyPlanPacket extends RowDataPacket, DailyPlanRow {}
interface PlanTaskPacket extends RowDataPacket, PlanTaskRow {}

export interface InsertPlanInput {
  id: string;
  userId: string;
  planDate: string;
  rawDump: string;
  aiStatus: AiStatus;
  aiSummary: string | null;
  clarifyingQuestions: string[];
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
  DATE_FORMAT(plan_date, '%Y-%m-%d') AS plan_date,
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
  TIME_FORMAT(hint_fixed_start, '%H:%i') AS hint_fixed_start,
  TIME_FORMAT(hint_deadline, '%H:%i') AS hint_deadline,
  outside_work_hours,
  TIME_FORMAT(scheduled_start, '%H:%i') AS scheduled_start,
  TIME_FORMAT(scheduled_end, '%H:%i') AS scheduled_end,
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
    const [rows] = await conn.execute<DailyPlanPacket[]>(
      `SELECT ${PLAN_SELECT_COLUMNS}
       FROM daily_plans
       WHERE user_id = ? AND plan_date = ?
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
    const [rows] = await conn.execute<DailyPlanPacket[]>(
      `SELECT ${PLAN_SELECT_COLUMNS}
       FROM daily_plans
       WHERE id = ? AND user_id = ?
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
    const [rows] = await conn.execute<PlanTaskPacket[]>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM plan_tasks
       WHERE plan_id = ?
       ORDER BY FIELD(task_type, 'main', 'side'), priority_rank ASC, created_at ASC ${lockClause}`,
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
    const [rows] = await conn.execute<PlanTaskPacket[]>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM plan_tasks
       WHERE id = ? AND user_id = ?
       LIMIT 1 ${lockClause}`,
      [taskId, userId],
    );
    return rows[0] ?? null;
  }

  async insertPlan(conn: PoolConnection, data: InsertPlanInput): Promise<void> {
    await conn.execute(
      `INSERT INTO daily_plans (
         id, user_id, plan_date, raw_dump, ai_status, ai_summary,
         clarifying_questions_json, available_work_minutes, total_estimated_minutes,
         daily_stress_score, capacity_status, llm_provider, llm_model, prompt_version
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

  async replacePlanContent(conn: PoolConnection, data: Omit<InsertPlanInput, 'userId' | 'planDate'>): Promise<void> {
    await conn.execute(
      `UPDATE daily_plans
       SET raw_dump = ?,
           ai_status = ?,
           ai_summary = ?,
           clarifying_questions_json = ?,
           available_work_minutes = ?,
           total_estimated_minutes = ?,
           daily_stress_score = ?,
           capacity_status = ?,
           llm_provider = ?,
           llm_model = ?,
           prompt_version = ?
       WHERE id = ?`,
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

    await conn.execute('DELETE FROM plan_tasks WHERE plan_id = ?', [data.id]);
  }

  async insertTask(conn: PoolConnection, data: InsertTaskInput): Promise<void> {
    await conn.execute(
      `INSERT INTO plan_tasks (
         id, plan_id, user_id, source, title,
         suggested_type, task_type, priority_score, priority_rank, user_emphasis,
         p1_cognitive, p2_stakes, p3_time_pressure, p4_social, p5_uncertainty, p6_emotion,
         factors_evidence_json, ai_mental_load, ai_estimated_minutes, mental_load, estimated_minutes,
         hint_fixed_start, hint_deadline, outside_work_hours, scheduled_start, scheduled_end,
         source_quote, ai_confidence
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        data.outsideWorkHours ? 1 : 0,
        toSqlTime(data.scheduledStart),
        toSqlTime(data.scheduledEnd),
        data.sourceQuote,
        data.aiConfidence,
      ],
    );
  }

  async updateTask(conn: PoolConnection, taskId: string, fields: UpdateTaskFields): Promise<void> {
    await conn.execute(
      `UPDATE plan_tasks
       SET title = ?,
           task_type = ?,
           priority_rank = ?,
           mental_load = ?,
           estimated_minutes = ?,
           is_mental_load_overridden = ?,
           is_duration_overridden = ?,
           is_type_overridden = ?,
           outside_work_hours = ?,
           hint_fixed_start = ?,
           hint_deadline = ?,
           scheduled_start = ?,
           scheduled_end = ?,
           status = ?,
           completed_at = ?
       WHERE id = ?`,
      [
        fields.title,
        fields.taskType,
        fields.priorityRank,
        fields.mentalLoad,
        fields.estimatedMinutes,
        fields.isMentalLoadOverridden ? 1 : 0,
        fields.isDurationOverridden ? 1 : 0,
        fields.isTypeOverridden ? 1 : 0,
        fields.outsideWorkHours ? 1 : 0,
        toSqlTime(fields.hintFixedStart),
        toSqlTime(fields.hintDeadline),
        toSqlTime(fields.scheduledStart),
        toSqlTime(fields.scheduledEnd),
        fields.status,
        fields.completedAt ? toMysqlDateTime(fields.completedAt) : null,
        taskId,
      ],
    );
  }

  async deleteTask(conn: PoolConnection, taskId: string, userId: string): Promise<boolean> {
    const [result] = await conn.execute<ResultSetHeader>(
      'DELETE FROM plan_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    return result.affectedRows === 1;
  }

  async updatePlanCapacity(
    conn: PoolConnection,
    planId: string,
    summary: {
      totalEstimatedMinutes: number;
      dailyStressScore: number;
      capacityStatus: CapacityStatus;
    },
  ): Promise<void> {
    await conn.execute(
      `UPDATE daily_plans
       SET total_estimated_minutes = ?,
           daily_stress_score = ?,
           capacity_status = ?
       WHERE id = ?`,
      [
        summary.totalEstimatedMinutes,
        summary.dailyStressScore,
        summary.capacityStatus,
        planId,
      ],
    );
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
    await conn.execute(
      `INSERT INTO ai_generation_logs (
         id, user_id, plan_id, provider, model, prompt_version,
         status, retry_count, latency_ms, input_tokens, output_tokens, error_code
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
