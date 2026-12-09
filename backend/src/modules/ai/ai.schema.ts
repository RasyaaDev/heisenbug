import { z } from 'zod';

const hhmmNullable = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format waktu harus HH:MM.')
  .nullable();

const factorItemSchema = z
  .object({
    score: z.number().int().min(0).max(2),
    evidence: z.string().trim().max(160),
  })
  .strict();

export const llmExtractedTaskSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    suggested_type: z.enum(['main', 'side']),
    estimated_minutes: z.number().int().min(5).max(480),
    factors: z
      .object({
        cognitive: factorItemSchema,
        stakes: factorItemSchema,
        time_pressure: factorItemSchema,
        social: factorItemSchema,
        uncertainty: factorItemSchema,
        emotion: factorItemSchema,
      })
      .strict(),
    user_emphasis: z.number().int().min(0).max(2),
    time_hint: z
      .object({
        fixed_start: hhmmNullable,
        deadline: hhmmNullable,
      })
      .strict(),
    outside_work_hours: z.boolean(),
    source_quote: z.string().trim().min(1).max(300),
    confidence: z.enum(['low', 'medium', 'high']),
  })
  .strict();

export const llmClarifyingPromptSchema = z
  .object({
    question: z.string().trim().min(3).max(160),
    placeholder: z.string().trim().min(3).max(120),
    options: z.array(z.string().trim().min(2).max(60)).max(5),
  })
  .strict();

export const llmPlanExtractionSchema = z
  .object({
    status: z.enum(['ok', 'needs_clarification', 'no_tasks', 'safety']),
    summary: z.string().trim().min(1).max(400),
    tasks: z.array(llmExtractedTaskSchema).max(25),
    clarifying_questions: z.array(llmClarifyingPromptSchema).max(2),
  })
  .strict();

export type LlmClarifyingPrompt = z.infer<typeof llmClarifyingPromptSchema>;
export type LlmExtractedTask = z.infer<typeof llmExtractedTaskSchema>;
export type LlmPlanExtraction = z.infer<typeof llmPlanExtractionSchema>;

export const llmPlanExtractionJsonSchema = z.toJSONSchema(llmPlanExtractionSchema) as Record<string, unknown>;
