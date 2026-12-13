import { randomUUID } from 'node:crypto';
import { pool, withTransaction, type DbClient } from '../../db/pool.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  UnprocessableError,
} from '../../utils/errors.js';
import { aiExtractor } from '../ai/extractor.js';
import { authRepository } from '../auth/auth.repository.js';
import { serializeUser, type PublicUserDto } from '../auth/auth.mapper.js';
import { onboardingRepository } from '../onboarding/onboarding.repository.js';
import { serializeOnboardingProfile, type OnboardingProfileDto } from '../onboarding/onboarding.mapper.js';
import {
  checkManualScheduleWarnings,
  computeCapacitySummary,
  hhmmToMinutes,
  type CapacitySummary,
  type ScheduleWarning,
} from './engine/capacity.js';
import {
  computeMentalLoad,
  normalizeDurationMinutes,
  type FactorScore,
} from './engine/mentalLoad.js';
import {
  computePriorityScore,
  MAX_MAIN_TASKS,
  rankAndEnforceTasks,
} from './engine/priority.js';
import {
  serializePlan,
  serializeTask,
  type ClarifyingPromptDto,
  type DailyPlanDto,
  type PlanTaskDto,
  type PlanTaskRow,
} from './planner.mapper.js';
import { plannerRepository, type InsertTaskInput } from './planner.repository.js';
import type {
  CreateManualPlanInput,
  CreateManualTaskInput,
  GeneratePlanInput,
  PlanHistoryQuery,
  ReorderPlanTasksInput,
  UpdateTaskInput,
} from './planner.schema.js';

const inFlightPlans = new Set<string>();

function validateScheduledPair(start: string | null, end: string | null): void {
  if ((start === null) !== (end === null)) {
    throw new BadRequestError(
      'Jam mulai dan jam selesai jadwal manual harus diisi berpasangan.',
      { fieldErrors: { scheduled_end: ['Lengkapi jam mulai dan jam selesai.'] } },
      'VALIDATION_ERROR',
    );
  }
  if (start !== null && end !== null && hhmmToMinutes(end) <= hhmmToMinutes(start)) {
    throw new BadRequestError(
      'Jam selesai harus lebih lambat dari jam mulai.',
      { fieldErrors: { scheduled_end: ['Jam selesai harus lebih lambat dari jam mulai.'] } },
      'VALIDATION_ERROR',
    );
  }
}

async function syncPlanCapacity(
  conn: DbClient,
  planId: string,
  availableWorkMinutes: number,
): Promise<{ rows: PlanTaskRow[]; capacity: CapacitySummary }> {
  const rows = await plannerRepository.findTasksByPlanId(planId, conn);
  const capacity = computeCapacitySummary(
    rows.map((r) => ({
      estimated_minutes: r.estimated_minutes,
      mental_load: r.mental_load,
      outside_work_hours: Boolean(r.outside_work_hours),
      status: r.status,
    })),
    availableWorkMinutes,
  );

  await plannerRepository.updatePlanCapacity(conn, planId, {
    totalEstimatedMinutes: capacity.total_estimated_minutes,
    dailyStressScore: capacity.daily_stress_score,
    capacityStatus: capacity.status,
  });

  return { rows, capacity };
}

export class PlannerService {
  async generatePlan(userId: string, input: GeneratePlanInput): Promise<{ plan: DailyPlanDto }> {
    const lockKey = `${userId}:${input.plan_date}`;
    if (inFlightPlans.has(lockKey)) {
      throw new ConflictError(
        'Uwind masih memproses rencanamu untuk tanggal ini. Tunggu sebentar ya.',
        'PLAN_GENERATION_IN_PROGRESS',
      );
    }

    inFlightPlans.add(lockKey);
    try {
      const profile = await onboardingRepository.findProfileByUserId(userId);
      if (!profile) {
        throw new NotFoundError('Akun tidak ditemukan.');
      }
      if (!profile.onboarding_completed || !profile.work_start || !profile.work_end || profile.available_work_minutes === null) {
        throw new UnprocessableError(
          'Atur jam kerja dan istirahatmu dulu sebelum bikin rencana ya.',
          { code: 'ONBOARDING_REQUIRED' },
          'ONBOARDING_REQUIRED',
        );
      }

      const existingPlan = await plannerRepository.findPlanByUserAndDate(userId, input.plan_date);
      if (existingPlan && !input.force_regenerate) {
        throw new ConflictError(
          'Rencana untuk tanggal ini sudah ada. Aktifkan buat ulang kalau mau menggantinya.',
          'PLAN_ALREADY_EXISTS',
        );
      }

      const aiOutcome = await aiExtractor.extract({
        planDate: input.plan_date,
        role: profile.role,
        timezone: profile.timezone,
        workStart: profile.work_start,
        workEnd: profile.work_end,
        breaks: profile.breaks,
        rawDump: input.raw_dump,
      });

      if (!aiOutcome.ok) {
        await plannerRepository.insertAiLog(pool, {
          id: randomUUID(),
          userId,
          planId: null,
          meta: aiOutcome.log,
        });
        throw new ServiceUnavailableError(
          'Uwind lagi butuh waktu lebih lama memproses curhatanmu. Coba lagi sebentar ya.',
          'AI_EXTRACTION_FAILED',
        );
      }

      const { extraction, log } = aiOutcome;
      const availableWorkMinutes = profile.available_work_minutes;

      const enrichedCandidates = extraction.tasks.map((task) => {
        const factorScores = {
          cognitive: task.factors.cognitive.score as FactorScore,
          stakes: task.factors.stakes.score as FactorScore,
          time_pressure: task.factors.time_pressure.score as FactorScore,
          social: task.factors.social.score as FactorScore,
          uncertainty: task.factors.uncertainty.score as FactorScore,
          emotion: task.factors.emotion.score as FactorScore,
        };
        const estimatedMinutes = normalizeDurationMinutes(
          task.estimated_minutes,
          factorScores.uncertainty,
          profile.duration_multiplier,
        );
        const mentalLoad = computeMentalLoad(factorScores, profile.factor_weights);

        return {
          raw: task,
          factorScores,
          suggested_type: task.suggested_type,
          stakes: factorScores.stakes,
          time_pressure: factorScores.time_pressure,
          user_emphasis: task.user_emphasis as FactorScore,
          estimated_minutes: estimatedMinutes,
          mental_load: mentalLoad.level,
        };
      });

      const ranked = rankAndEnforceTasks(enrichedCandidates);
      const capacity = computeCapacitySummary(
        ranked.map((r) => ({
          estimated_minutes: r.item.estimated_minutes,
          mental_load: r.item.mental_load,
          outside_work_hours: r.item.raw.outside_work_hours,
          status: 'todo' as const,
        })),
        availableWorkMinutes,
      );

      const saved = await withTransaction(async (conn) => {
        const lockedExisting = await plannerRepository.findPlanByUserAndDate(
          userId,
          input.plan_date,
          conn,
          true,
        );
        if (lockedExisting && !input.force_regenerate) {
          throw new ConflictError(
            'Rencana untuk tanggal ini sudah ada. Aktifkan buat ulang kalau mau menggantinya.',
            'PLAN_ALREADY_EXISTS',
          );
        }

        const planId = lockedExisting ? lockedExisting.id : randomUUID();
        const planPayload = {
          id: planId,
          rawDump: input.raw_dump,
          aiStatus: extraction.status,
          aiSummary: extraction.summary,
          clarifyingQuestions: extraction.clarifying_questions,
          availableWorkMinutes,
          totalEstimatedMinutes: capacity.total_estimated_minutes,
          dailyStressScore: capacity.daily_stress_score,
          capacityStatus: capacity.status,
          llmProvider: log.provider,
          llmModel: log.model,
          promptVersion: log.promptVersion,
        };

        if (lockedExisting) {
          await plannerRepository.replacePlanContent(conn, planPayload);
        } else {
          await plannerRepository.insertPlan(conn, {
            ...planPayload,
            userId,
            planDate: input.plan_date,
          });
        }

        for (const entry of ranked) {
          const { raw, factorScores, estimated_minutes, mental_load } = entry.item;
          const taskInsert: InsertTaskInput = {
            id: randomUUID(),
            planId,
            userId,
            source: 'ai',
            title: raw.title,
            suggestedType: raw.suggested_type,
            taskType: entry.task_type,
            priorityScore: entry.priority_score,
            priorityRank: entry.priority_rank,
            userEmphasis: raw.user_emphasis,
            p1Cognitive: factorScores.cognitive,
            p2Stakes: factorScores.stakes,
            p3TimePressure: factorScores.time_pressure,
            p4Social: factorScores.social,
            p5Uncertainty: factorScores.uncertainty,
            p6Emotion: factorScores.emotion,
            factorsEvidence: {
              cognitive: raw.factors.cognitive.evidence,
              stakes: raw.factors.stakes.evidence,
              time_pressure: raw.factors.time_pressure.evidence,
              social: raw.factors.social.evidence,
              uncertainty: raw.factors.uncertainty.evidence,
              emotion: raw.factors.emotion.evidence,
            },
            aiMentalLoad: mental_load,
            aiEstimatedMinutes: estimated_minutes,
            mentalLoad: mental_load,
            estimatedMinutes: estimated_minutes,
            hintFixedStart: raw.time_hint.fixed_start,
            hintDeadline: raw.time_hint.deadline,
            outsideWorkHours: raw.outside_work_hours,
            scheduledStart: null,
            scheduledEnd: null,
            sourceQuote: raw.source_quote,
            aiConfidence: raw.confidence,
          };
          await plannerRepository.insertTask(conn, taskInsert);
        }

        await plannerRepository.insertAiLog(conn, {
          id: randomUUID(),
          userId,
          planId,
          meta: log,
        });

        const planRow = await plannerRepository.findPlanById(planId, userId, conn);
        if (!planRow) {
          throw new Error('Failed to load saved daily plan');
        }
        const taskRows = await plannerRepository.findTasksByPlanId(planId, conn);
        return serializePlan(planRow, taskRows);
      });

      return { plan: saved };
    } finally {
      inFlightPlans.delete(lockKey);
    }
  }

  async createManualPlan(userId: string, input: CreateManualPlanInput): Promise<{ plan: DailyPlanDto }> {
    const profile = await onboardingRepository.findProfileByUserId(userId);
    if (!profile) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }

    const availableWorkMinutes = profile.available_work_minutes ?? 420;
    const mainTasks = input.tasks.filter((t) => t.task_type === 'main');
    const sideTasks = input.tasks.filter((t) => t.task_type === 'side');
    if (mainTasks.length > MAX_MAIN_TASKS) {
      throw new BadRequestError(
        'Maksimal 3 tugas utama ya biar fokusmu nggak pecah.',
        { fieldErrors: { tasks: ['Maksimal 3 Tugas Utama per hari.'] } },
        'MAX_MAIN_TASKS_REACHED',
      );
    }

    const orderedTasks = [...mainTasks, ...sideTasks];
    const capacity = computeCapacitySummary(
      orderedTasks.map((t) => ({
        estimated_minutes: t.estimated_minutes,
        mental_load: t.mental_load,
        outside_work_hours: false,
        status: 'todo' as const,
      })),
      availableWorkMinutes,
    );

    const rawDump = orderedTasks.map((t) => `- ${t.title} (${t.estimated_minutes} mnt)`).join('\n').slice(0, 4000);

    const saved = await withTransaction(async (conn) => {
      const lockedExisting = await plannerRepository.findPlanByUserAndDate(
        userId,
        input.plan_date,
        conn,
        true,
      );
      if (lockedExisting && !input.force_regenerate) {
        throw new ConflictError(
          'Rencana untuk tanggal ini sudah ada. Aktifkan timpa plan kalau mau menggantinya.',
          'PLAN_ALREADY_EXISTS',
        );
      }

      const planId = lockedExisting ? lockedExisting.id : randomUUID();
      const planPayload = {
        id: planId,
        rawDump,
        aiStatus: 'ok' as const,
        aiSummary: 'Plan disusun langsung oleh pengguna.',
        clarifyingQuestions: [] as ClarifyingPromptDto[],
        availableWorkMinutes,
        totalEstimatedMinutes: capacity.total_estimated_minutes,
        dailyStressScore: capacity.daily_stress_score,
        capacityStatus: capacity.status,
        llmProvider: 'manual',
        llmModel: 'manual-v1',
        promptVersion: 'manual',
      };

      if (lockedExisting) {
        await plannerRepository.replacePlanContent(conn, planPayload);
      } else {
        await plannerRepository.insertPlan(conn, {
          ...planPayload,
          userId,
          planDate: input.plan_date,
        });
      }

      let mainRank = 0;
      let sideRank = 0;
      for (const task of orderedTasks) {
        const rank = task.task_type === 'main' ? ++mainRank : ++sideRank;
        const priorityScore = computePriorityScore({
          stakes: task.task_type === 'main' ? 2 : 1,
          time_pressure: 0,
          user_emphasis: task.task_type === 'main' ? 2 : 0,
          estimated_minutes: task.estimated_minutes,
        });
        await plannerRepository.insertTask(conn, {
          id: randomUUID(),
          planId,
          userId,
          source: 'manual',
          title: task.title,
          suggestedType: null,
          taskType: task.task_type,
          priorityScore,
          priorityRank: rank,
          userEmphasis: task.task_type === 'main' ? 2 : 0,
          p1Cognitive: 0,
          p2Stakes: 0,
          p3TimePressure: 0,
          p4Social: 0,
          p5Uncertainty: 0,
          p6Emotion: 0,
          factorsEvidence: null,
          aiMentalLoad: null,
          aiEstimatedMinutes: null,
          mentalLoad: task.mental_load,
          estimatedMinutes: task.estimated_minutes,
          hintFixedStart: null,
          hintDeadline: null,
          outsideWorkHours: false,
          scheduledStart: null,
          scheduledEnd: null,
          sourceQuote: null,
          aiConfidence: null,
        });
      }

      const planRow = await plannerRepository.findPlanById(planId, userId, conn);
      if (!planRow) {
        throw new Error('Failed to load saved manual daily plan');
      }
      const taskRows = await plannerRepository.findTasksByPlanId(planId, conn);
      return serializePlan(planRow, taskRows);
    });

    return { plan: saved };
  }

  async getPlanByDate(userId: string, planDate: string): Promise<{ plan: DailyPlanDto }> {
    const planRow = await plannerRepository.findPlanByUserAndDate(userId, planDate);
    if (!planRow) {
      throw new NotFoundError('Belum ada rencana untuk tanggal tersebut.', 'PLAN_NOT_FOUND');
    }

    const taskRows = await plannerRepository.findTasksByPlanId(planRow.id);
    return { plan: serializePlan(planRow, taskRows) };
  }

  async createManualTask(
    userId: string,
    planId: string,
    input: CreateManualTaskInput,
  ): Promise<{ task: PlanTaskDto; capacity: CapacitySummary; warnings: ScheduleWarning[] }> {
    return withTransaction(async (conn) => {
      const planRow = await plannerRepository.findPlanById(planId, userId, conn, true);
      if (!planRow) {
        throw new NotFoundError('Plan tidak ditemukan.', 'PLAN_NOT_FOUND');
      }

      const existingTasks = await plannerRepository.findTasksByPlanId(planId, conn, true);
      if (input.task_type === 'main') {
        const mainCount = existingTasks.filter((t) => t.task_type === 'main').length;
        if (mainCount >= MAX_MAIN_TASKS) {
          throw new ConflictError(
            'Maksimal 3 tugas utama ya biar fokusmu nggak pecah. Turunkan salah satu tugas utama dulu kalau mau menambah yang baru.',
            'MAX_MAIN_TASKS_REACHED',
          );
        }
      }

      const sameGroupRanks = existingTasks
        .filter((t) => t.task_type === input.task_type)
        .map((t) => t.priority_rank);
      const nextRank = sameGroupRanks.length > 0 ? Math.max(...sameGroupRanks) + 1 : 1;

      const taskId = randomUUID();
      const priorityScore = computePriorityScore({
        stakes: input.task_type === 'main' ? 2 : 1,
        time_pressure: input.hint_deadline || input.hint_fixed_start ? 1 : 0,
        user_emphasis: input.task_type === 'main' ? 2 : 0,
        estimated_minutes: input.estimated_minutes,
      });

      await plannerRepository.insertTask(conn, {
        id: taskId,
        planId,
        userId,
        source: 'manual',
        title: input.title,
        suggestedType: null,
        taskType: input.task_type,
        priorityScore,
        priorityRank: nextRank,
        userEmphasis: input.task_type === 'main' ? 2 : 0,
        p1Cognitive: 0,
        p2Stakes: 0,
        p3TimePressure: 0,
        p4Social: 0,
        p5Uncertainty: 0,
        p6Emotion: 0,
        factorsEvidence: null,
        aiMentalLoad: null,
        aiEstimatedMinutes: null,
        mentalLoad: input.mental_load,
        estimatedMinutes: input.estimated_minutes,
        hintFixedStart: input.hint_fixed_start ?? null,
        hintDeadline: input.hint_deadline ?? null,
        outsideWorkHours: input.outside_work_hours,
        scheduledStart: input.scheduled_start ?? null,
        scheduledEnd: input.scheduled_end ?? null,
        sourceQuote: null,
        aiConfidence: null,
      });

      const { rows: updatedTasks, capacity } = await syncPlanCapacity(
        conn,
        planId,
        planRow.available_work_minutes,
      );

      const createdRow = updatedTasks.find((t) => t.id === taskId);
      if (!createdRow) {
        throw new Error('Failed to load created manual task');
      }

      const warnings = await this.computeWarningsForTask(userId, createdRow, updatedTasks, conn);
      return {
        task: serializeTask(createdRow),
        capacity,
        warnings,
      };
    });
  }

  async updateTask(
    userId: string,
    taskId: string,
    input: UpdateTaskInput,
  ): Promise<{ task: PlanTaskDto; capacity: CapacitySummary; warnings: ScheduleWarning[] }> {
    return withTransaction(async (conn) => {
      const existing = await plannerRepository.findTaskById(taskId, userId, conn, true);
      if (!existing) {
        throw new NotFoundError('Tugas tidak ditemukan.', 'TASK_NOT_FOUND');
      }

      const planRow = await plannerRepository.findPlanById(existing.plan_id, userId, conn, true);
      if (!planRow) {
        throw new NotFoundError('Plan tidak ditemukan.', 'PLAN_NOT_FOUND');
      }

      const allPlanTasks = await plannerRepository.findTasksByPlanId(existing.plan_id, conn, true);
      const nextType = input.task_type ?? existing.task_type;

      if (nextType === 'main' && existing.task_type !== 'main') {
        const currentMainCount = allPlanTasks.filter((t) => t.task_type === 'main').length;
        if (currentMainCount >= MAX_MAIN_TASKS) {
          throw new ConflictError(
            'Maksimal 3 tugas utama ya biar fokusmu nggak pecah. Turunkan salah satu tugas utama dulu kalau mau menaikkan ini.',
            'MAX_MAIN_TASKS_REACHED',
          );
        }
      }

      const mergedScheduledStart =
        input.scheduled_start !== undefined ? input.scheduled_start : existing.scheduled_start;
      const mergedScheduledEnd =
        input.scheduled_end !== undefined ? input.scheduled_end : existing.scheduled_end;

      validateScheduledPair(mergedScheduledStart, mergedScheduledEnd);

      const nextMentalLoad = input.mental_load ?? existing.mental_load;
      const nextMinutes = input.estimated_minutes ?? existing.estimated_minutes;
      const nextStatus = input.status ?? existing.status;

      let nextRank = existing.priority_rank;
      if (nextType !== existing.task_type) {
        const targetRanks = allPlanTasks
          .filter((t) => t.id !== taskId && t.task_type === nextType)
          .map((t) => t.priority_rank);
        nextRank = targetRanks.length > 0 ? Math.max(...targetRanks) + 1 : 1;
      }

      const isAiTask = existing.source === 'ai';
      const isMentalLoadOverridden =
        isAiTask && existing.ai_mental_load !== null && nextMentalLoad !== existing.ai_mental_load;
      const isDurationOverridden =
        isAiTask &&
        existing.ai_estimated_minutes !== null &&
        nextMinutes !== existing.ai_estimated_minutes;
      const isTypeOverridden =
        isAiTask && existing.suggested_type !== null && nextType !== existing.suggested_type;

      let completedAt: Date | null = existing.completed_at ? new Date(existing.completed_at) : null;
      if (nextStatus === 'done' && existing.status !== 'done') {
        completedAt = new Date();
      } else if (nextStatus !== 'done') {
        completedAt = null;
      }

      await plannerRepository.updateTask(conn, taskId, {
        title: input.title ?? existing.title,
        taskType: nextType,
        priorityRank: nextRank,
        mentalLoad: nextMentalLoad,
        estimatedMinutes: nextMinutes,
        isMentalLoadOverridden,
        isDurationOverridden,
        isTypeOverridden,
        outsideWorkHours: input.outside_work_hours ?? Boolean(existing.outside_work_hours),
        hintFixedStart:
          input.hint_fixed_start !== undefined ? input.hint_fixed_start : existing.hint_fixed_start,
        hintDeadline:
          input.hint_deadline !== undefined ? input.hint_deadline : existing.hint_deadline,
        scheduledStart: mergedScheduledStart,
        scheduledEnd: mergedScheduledEnd,
        status: nextStatus,
        completedAt,
      });

      const { rows: updatedTasks, capacity } = await syncPlanCapacity(
        conn,
        existing.plan_id,
        planRow.available_work_minutes,
      );

      const updatedRow = updatedTasks.find((t) => t.id === taskId);
      if (!updatedRow) {
        throw new Error('Failed to load updated task');
      }

      const warnings = await this.computeWarningsForTask(userId, updatedRow, updatedTasks, conn);
      return {
        task: serializeTask(updatedRow),
        capacity,
        warnings,
      };
    });
  }

  async deleteTask(
    userId: string,
    taskId: string,
  ): Promise<{ deleted: true; capacity: CapacitySummary }> {
    return withTransaction(async (conn) => {
      const existing = await plannerRepository.findTaskById(taskId, userId, conn, true);
      if (!existing) {
        throw new NotFoundError('Tugas tidak ditemukan.', 'TASK_NOT_FOUND');
      }

      const planRow = await plannerRepository.findPlanById(existing.plan_id, userId, conn, true);
      if (!planRow) {
        throw new NotFoundError('Plan tidak ditemukan.', 'PLAN_NOT_FOUND');
      }

      await plannerRepository.deleteTask(conn, taskId, userId);

      const { capacity } = await syncPlanCapacity(
        conn,
        existing.plan_id,
        planRow.available_work_minutes,
      );

      return { deleted: true, capacity };
    });
  }

  async reorderTasks(
    userId: string,
    planId: string,
    input: ReorderPlanTasksInput,
  ): Promise<{ plan: DailyPlanDto }> {
    return withTransaction(async (conn) => {
      const planRow = await plannerRepository.findPlanById(planId, userId, conn, true);
      if (!planRow) {
        throw new NotFoundError('Plan tidak ditemukan.', 'PLAN_NOT_FOUND');
      }

      const allTasks = await plannerRepository.findTasksByPlanId(planId, conn, true);
      const groupTasks = allTasks.filter((t) => t.task_type === input.task_type);
      const groupIdSet = new Set(groupTasks.map((t) => t.id));
      const uniqueInputIds = Array.from(new Set(input.ordered_task_ids));

      const hasInvalid = uniqueInputIds.some((id) => !groupIdSet.has(id));
      if (hasInvalid) {
        throw new BadRequestError(
          'Ada tugas yang tidak sesuai dengan daftar urutan plan ini.',
          undefined,
          'INVALID_REORDER_TASK_IDS',
        );
      }

      const remainingIds = groupTasks
        .map((t) => t.id)
        .filter((id) => !uniqueInputIds.includes(id));
      const finalOrder = [...uniqueInputIds, ...remainingIds];

      for (let i = 0; i < finalOrder.length; i += 1) {
        const taskId = finalOrder[i];
        if (!taskId) continue;
        await plannerRepository.updateTaskPriorityRank(conn, {
          taskId,
          userId,
          planId,
          taskType: input.task_type,
          priorityRank: i + 1,
        });
      }

      const refreshedTasks = await plannerRepository.findTasksByPlanId(planId, conn);
      return { plan: serializePlan(planRow, refreshedTasks) };
    });
  }

  async listPlanHistory(
    userId: string,
    query: PlanHistoryQuery,
  ): Promise<{ items: Array<DailyPlanDto & { raw_dump: string }> }> {
    const planRows = await plannerRepository.findPlansByUserInRange(userId, {
      start: query.start,
      end: query.end,
      limit: query.limit,
    });
    const planIds = planRows.map((row) => row.id);
    const taskRows = await plannerRepository.findTasksByPlanIds(planIds);

    const tasksByPlan = new Map<string, PlanTaskRow[]>();
    for (const task of taskRows) {
      const existing = tasksByPlan.get(task.plan_id);
      if (existing) {
        existing.push(task);
      } else {
        tasksByPlan.set(task.plan_id, [task]);
      }
    }

    const items = planRows.map((planRow) => ({
      ...serializePlan(planRow, tasksByPlan.get(planRow.id) ?? []),
      raw_dump: planRow.raw_dump,
    }));

    return { items };
  }

  async clearAllPlans(userId: string): Promise<{ cleared: true; deleted_plans: number }> {
    const deletedPlans = await plannerRepository.deleteAllPlansByUser(userId);
    return { cleared: true, deleted_plans: deletedPlans };
  }

  async exportUserData(userId: string): Promise<{
    exported_at: string;
    user: PublicUserDto;
    onboarding: OnboardingProfileDto | null;
    plans: Array<DailyPlanDto & { raw_dump: string }>;
  }> {
    const userRow = await authRepository.findById(userId);
    if (!userRow) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }
    const [profileRow, planRows, taskRows] = await Promise.all([
      onboardingRepository.findProfileByUserId(userId),
      plannerRepository.findAllPlansByUser(userId),
      plannerRepository.findAllTasksByUser(userId),
    ]);

    const tasksByPlan = new Map<string, PlanTaskRow[]>();
    for (const task of taskRows) {
      const existing = tasksByPlan.get(task.plan_id);
      if (existing) {
        existing.push(task);
      } else {
        tasksByPlan.set(task.plan_id, [task]);
      }
    }

    const plans = planRows.map((planRow) => ({
      ...serializePlan(planRow, tasksByPlan.get(planRow.id) ?? []),
      raw_dump: planRow.raw_dump,
    }));

    return {
      exported_at: new Date().toISOString(),
      user: serializeUser(userRow),
      onboarding: profileRow ? serializeOnboardingProfile(profileRow) : null,
      plans,
    };
  }

  private async computeWarningsForTask(
    userId: string,
    target: PlanTaskRow,
    allTasks: readonly PlanTaskRow[],
    conn: DbClient,
  ): Promise<ScheduleWarning[]> {
    const profile = await onboardingRepository.findProfileByUserId(userId, conn);
    if (!profile || !profile.work_start || !profile.work_end) {
      return [];
    }

    return checkManualScheduleWarnings(
      {
        id: target.id,
        outside_work_hours: Boolean(target.outside_work_hours),
        scheduled_start: target.scheduled_start,
        scheduled_end: target.scheduled_end,
      },
      allTasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        scheduled_start: t.scheduled_start,
        scheduled_end: t.scheduled_end,
      })),
      {
        work_start: profile.work_start,
        work_end: profile.work_end,
        breaks: profile.breaks,
      },
    );
  }
}

export const plannerService = new PlannerService();
