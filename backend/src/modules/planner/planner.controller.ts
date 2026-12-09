import type { Request, Response } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type {
  CreateManualPlanInput,
  CreateManualTaskInput,
  GeneratePlanInput,
  PlanDateParams,
  PlanIdParams,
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

  async createManualTask(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body, params } = getValidated<CreateManualTaskInput, PlanIdParams>(res);
    const result = await plannerService.createManualTask(userId, params.planId, body);
    res.status(201).json(result);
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
}

export const plannerController = new PlannerController();
