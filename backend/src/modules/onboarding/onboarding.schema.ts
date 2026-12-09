import { z } from 'zod';
import { isValidIanaTimezone } from '../../utils/dates.js';
import { computeAvailableWorkMinutes, hhmmToMinutes } from '../planner/engine/capacity.js';

export const hhmmField = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format jam harus HH:MM (contoh 09:00).');

export const breakItemSchema = z
  .object({
    start: hhmmField,
    end: hhmmField,
    label: z.string().trim().min(1, 'Label istirahat wajib diisi.').max(60),
  })
  .strict();

export const upsertOnboardingBodySchema = z
  .object({
    work_start: hhmmField,
    work_end: hhmmField,
    breaks: z.array(breakItemSchema).max(5, 'Maksimal 5 jadwal istirahat.').default([]),
    work_days: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Minimal pilih 1 hari aktif.')
      .max(7, 'Maksimal 7 hari aktif.')
      .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b))
      .optional(),
    stretch_interval_minutes: z
      .union([z.literal(45), z.literal(60), z.literal(90)])
      .optional(),
    role: z.enum(['worker', 'student', 'hybrid']).nullable().optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidIanaTimezone, 'Zona waktu IANA tidak valid.')
      .optional(),
    nudges_enabled: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const workStart = hhmmToMinutes(data.work_start);
    const workEnd = hhmmToMinutes(data.work_end);

    if (workEnd <= workStart) {
      ctx.addIssue({
        code: 'custom',
        path: ['work_end'],
        message: 'Jam selesai kerja harus lebih lambat dari jam mulai.',
      });
      return;
    }

    const sortedBreaks = data.breaks
      .map((b, idx) => ({
        idx,
        start: hhmmToMinutes(b.start),
        end: hhmmToMinutes(b.end),
      }))
      .sort((a, b) => a.start - b.start);

    for (let i = 0; i < sortedBreaks.length; i++) {
      const current = sortedBreaks[i]!;
      if (current.end <= current.start) {
        ctx.addIssue({
          code: 'custom',
          path: ['breaks', current.idx, 'end'],
          message: 'Jam selesai istirahat harus lebih lambat dari jam mulai.',
        });
      }
      if (current.start < workStart || current.end > workEnd) {
        ctx.addIssue({
          code: 'custom',
          path: ['breaks', current.idx],
          message: 'Jam istirahat harus berada di dalam rentang jam kerja.',
        });
      }
      const prev = sortedBreaks[i - 1];
      if (prev && current.start < prev.end) {
        ctx.addIssue({
          code: 'custom',
          path: ['breaks', current.idx],
          message: 'Jadwal istirahat tidak boleh saling bertabrakan.',
        });
      }
    }

    const available = computeAvailableWorkMinutes(data.work_start, data.work_end, data.breaks);
    if (available < 60) {
      ctx.addIssue({
        code: 'custom',
        path: ['work_end'],
        message: 'Total jam kerja efektif minimal 60 menit setelah dikurangi istirahat.',
      });
    }
  });

export type UpsertOnboardingInput = z.infer<typeof upsertOnboardingBodySchema>;
