import { z } from 'zod';
import { hhmmToMinutes } from './engine/capacity.js';

const yyyyMmDdRegex = /^\d{4}-\d{2}-\d{2}$/;
const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidYyyyMmDd(value: string): boolean {
  if (!yyyyMmDdRegex.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

const dateField = z
  .string()
  .trim()
  .refine(isValidYyyyMmDd, 'Tanggal harus berformat YYYY-MM-DD yang valid.');

const hhmmNullable = z
  .string()
  .regex(hhmmRegex, 'Format jam harus HH:MM.')
  .nullable();

export const generatePlanBodySchema = z
  .object({
    plan_date: dateField,
    raw_dump: z
      .string()
      .trim()
      .min(5, 'Ceritakan rencanamu minimal beberapa kata ya.')
      .max(4000, 'Curhatan maksimal 4000 karakter.'),
    force_regenerate: z.boolean().default(false),
  })
  .strict();

export const manualPlanTaskItemSchema = z
  .object({
    title: z.string().trim().min(2, 'Judul tugas minimal 2 karakter.').max(200),
    task_type: z.enum(['main', 'side']).default('main'),
    mental_load: z.number().int().min(1).max(5).default(3),
    estimated_minutes: z.number().int().min(5).max(480).default(25),
  })
  .strict();

export const createManualPlanBodySchema = z
  .object({
    plan_date: dateField,
    force_regenerate: z.boolean().default(true),
    tasks: z
      .array(manualPlanTaskItemSchema)
      .min(1, 'Tambahkan minimal 1 tugas untuk menyimpan plan.')
      .max(15, 'Maksimal 15 tugas sekaligus dalam satu plan.'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const mainCount = data.tasks.filter((t) => t.task_type === 'main').length;
    if (mainCount > 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['tasks'],
        message: 'Maksimal 3 Tugas Utama per hari agar fokus tetap tenang.',
      });
    }
  });

export const planDateParamsSchema = z
  .object({
    date: dateField,
  })
  .strict();

export const planIdParamsSchema = z
  .object({
    planId: z.uuid('ID plan tidak valid.'),
  })
  .strict();

export const taskIdParamsSchema = z
  .object({
    id: z.uuid('ID tugas tidak valid.'),
  })
  .strict();

export const createManualTaskBodySchema = z
  .object({
    title: z.string().trim().min(2, 'Judul tugas minimal 2 karakter.').max(200),
    task_type: z.enum(['main', 'side']).default('side'),
    mental_load: z.number().int().min(1).max(5).default(3),
    estimated_minutes: z.number().int().min(5).max(480).default(30),
    outside_work_hours: z.boolean().default(false),
    hint_fixed_start: hhmmNullable.optional(),
    hint_deadline: hhmmNullable.optional(),
    scheduled_start: hhmmNullable.optional(),
    scheduled_end: hhmmNullable.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const start = data.scheduled_start ?? null;
    const end = data.scheduled_end ?? null;
    if ((start === null) !== (end === null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['scheduled_end'],
        message: 'Jam mulai dan jam selesai harus diisi berpasangan.',
      });
      return;
    }
    if (start !== null && end !== null && hhmmToMinutes(end) <= hhmmToMinutes(start)) {
      ctx.addIssue({
        code: 'custom',
        path: ['scheduled_end'],
        message: 'Jam selesai harus lebih lambat dari jam mulai.',
      });
    }
  });

export const updateTaskBodySchema = z
  .object({
    title: z.string().trim().min(2, 'Judul tugas minimal 2 karakter.').max(200).optional(),
    task_type: z.enum(['main', 'side']).optional(),
    mental_load: z.number().int().min(1).max(5).optional(),
    estimated_minutes: z.number().int().min(5).max(480).optional(),
    outside_work_hours: z.boolean().optional(),
    hint_fixed_start: hhmmNullable.optional(),
    hint_deadline: hhmmNullable.optional(),
    scheduled_start: hhmmNullable.optional(),
    scheduled_end: hhmmNullable.optional(),
    status: z.enum(['todo', 'done', 'skipped']).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field perubahan harus dikirim.',
  });

export const reorderPlanTasksBodySchema = z
  .object({
    task_type: z.enum(['main', 'side']),
    ordered_task_ids: z
      .array(z.uuid('ID tugas tidak valid.'))
      .min(1, 'Daftar urutan tugas tidak boleh kosong.')
      .max(15, 'Maksimal 15 tugas per urutan.'),
  })
  .strict();

export const planHistoryQuerySchema = z.object({
  start: dateField.optional(),
  end: dateField.optional(),
  limit: z.coerce.number().int().min(1).max(60).default(30),
});

export type GeneratePlanInput = z.infer<typeof generatePlanBodySchema>;
export type CreateManualPlanInput = z.infer<typeof createManualPlanBodySchema>;
export type PlanDateParams = z.infer<typeof planDateParamsSchema>;
export type PlanHistoryQuery = z.infer<typeof planHistoryQuerySchema>;
export type PlanIdParams = z.infer<typeof planIdParamsSchema>;
export type TaskIdParams = z.infer<typeof taskIdParamsSchema>;
export type CreateManualTaskInput = z.infer<typeof createManualTaskBodySchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskBodySchema>;
export type ReorderPlanTasksInput = z.infer<typeof reorderPlanTasksBodySchema>;
