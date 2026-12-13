import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { aiGenerateLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { plannerController } from './planner.controller.js';
import {
  createManualPlanBodySchema,
  createManualTaskBodySchema,
  generatePlanBodySchema,
  planDateParamsSchema,
  planHistoryQuerySchema,
  planIdParamsSchema,
  reorderPlanTasksBodySchema,
  taskIdParamsSchema,
  updateTaskBodySchema,
} from './planner.schema.js';

export const plansRouter = Router();
export const tasksRouter = Router();

plansRouter.use(requireAuth);
tasksRouter.use(requireAuth);

plansRouter.delete('/', (req, res) => plannerController.clearAllPlans(req, res));

plansRouter.post(
  '/generate',
  aiGenerateLimiter,
  validate({ body: generatePlanBodySchema }),
  (req, res) => plannerController.generatePlan(req, res),
);

plansRouter.post(
  '/manual',
  validate({ body: createManualPlanBodySchema }),
  (req, res) => plannerController.createManualPlan(req, res),
);

plansRouter.get(
  '/history',
  validate({ query: planHistoryQuerySchema }),
  (req, res) => plannerController.listPlanHistory(req, res),
);

plansRouter.get(
  '/:date',
  validate({ params: planDateParamsSchema }),
  (req, res) => plannerController.getPlanByDate(req, res),
);

plansRouter.post(
  '/:planId/tasks',
  validate({ params: planIdParamsSchema, body: createManualTaskBodySchema }),
  (req, res) => plannerController.createManualTask(req, res),
);

plansRouter.patch(
  '/:planId/tasks/reorder',
  validate({ params: planIdParamsSchema, body: reorderPlanTasksBodySchema }),
  (req, res) => plannerController.reorderTasks(req, res),
);

tasksRouter.patch(
  '/:id',
  validate({ params: taskIdParamsSchema, body: updateTaskBodySchema }),
  (req, res) => plannerController.updateTask(req, res),
);

tasksRouter.delete(
  '/:id',
  validate({ params: taskIdParamsSchema }),
  (req, res) => plannerController.deleteTask(req, res),
);
