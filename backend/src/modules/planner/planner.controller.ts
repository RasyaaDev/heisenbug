import type { Request, Response } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type {
  CreateManualPlanInput,
  CreateManualTaskInput,
  GeneratePlanInput,
  PlanDateParams,
  PlanHistoryQuery,
  PlanIdParams,
  ReorderPlanTasksInput,
  TaskIdParams,
  UpdateTaskInput,
} from './planner.schema.js';
import { plannerService } from './planner.service.js';

export class PlannerController {
  async generatePlan(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<GeneratePlanInput>(res);
    const result = await plannerService.generatePlan(userId, body);
    res.status(201).json(result);
  }

  async createManualPlan(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<CreateManualPlanInput>(res);
    const result = await plannerService.createManualPlan(userId, body);
    res.status(201).json(result);
  }

  async getPlanByDate(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { params } = getValidated<unknown, PlanDateParams>(res);
    const result = await plannerService.getPlanByDate(userId, params.date);
    res.status(200).json(result);
  }

  async listPlanHistory(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { query } = getValidated<unknown, Record<string, unknown>, PlanHistoryQuery>(res);
    const result = await plannerService.listPlanHistory(userId, query);
    res.status(200).json(result);
  }

  async createManualTask(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body, params } = getValidated<CreateManualTaskInput, PlanIdParams>(res);
    const result = await plannerService.createManualTask(userId, params.planId, body);
    res.status(201).json(result);
  }

  async reorderTasks(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body, params } = getValidated<ReorderPlanTasksInput, PlanIdParams>(res);
    const result = await plannerService.reorderTasks(userId, params.planId, body);
    res.status(200).json(result);
  }

  async updateTask(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body, params } = getValidated<UpdateTaskInput, TaskIdParams>(res);
    const result = await plannerService.updateTask(userId, params.id, body);
    res.status(200).json(result);
  }

  async deleteTask(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { params } = getValidated<unknown, TaskIdParams>(res);
    const result = await plannerService.deleteTask(userId, params.id);
    res.status(200).json(result);
  }

  async clearAllPlans(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const result = await plannerService.clearAllPlans(userId);
    res.status(200).json({
      ...result,
      message: 'Semua riwayat curhat dan rencana berhasil dihapus.',
    });
  }

  async exportUserData(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const payload = await plannerService.exportUserData(userId);
    res.status(200).json(payload);
  }
}

export const plannerController = new PlannerController();
