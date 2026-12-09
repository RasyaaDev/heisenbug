import { z } from 'zod';
import { env } from '../../config/env.js';
import type { WorkBreak } from '../planner/engine/capacity.js';
import {
  llmPlanExtractionJsonSchema,
  llmPlanExtractionSchema,
  type LlmPlanExtraction,
} from './ai.schema.js';
import { applyGroundingCheck } from './grounding.js';
import {
  buildPlannerUserPrompt,
  PROMPT_VERSION,
  UWIND_FEW_SHOT_MESSAGES,
  UWIND_SYSTEM_PROMPT,
} from './prompts/planner.prompt.js';
import { createLlmProvider } from './providers/provider.factory.js';
import { LlmProviderError, type LlmProvider } from './providers/provider.interface.js';
import { checkPreLlmSafety, SAFETY_HELP_SUMMARY } from './safety.js';

const MAX_REPAIR_ATTEMPTS = 2;
const MAX_TRANSIENT_RETRIES = 2;

export interface ExtractDailyPlanInput {
  planDate: string;
  role: 'worker' | 'student' | 'hybrid' | null;
  timezone: string;
  workStart: string;
  workEnd: string;
  breaks: readonly WorkBreak[];
  rawDump: string;
}

export interface AiExtractionLogMeta {
  provider: string;
  model: string;
  promptVersion: string;
  status: 'success' | 'repaired' | 'failed' | 'safety_blocked';
  retryCount: number;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  errorCode: string | null;
}

export type ExtractDailyPlanOutcome =
  | {
      ok: true;
      extraction: LlmPlanExtraction;
      log: AiExtractionLogMeta;
    }
  | {
      ok: false;
      errorCode: string;
      log: AiExtractionLogMeta;
    };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithTransientRetry(
  provider: LlmProvider,
  params: Parameters<LlmProvider['generateStructured']>[0],
) {
  let lastErr: unknown;
  for (let i = 0; i <= MAX_TRANSIENT_RETRIES; i++) {
    try {
      return await provider.generateStructured(params);
    } catch (err) {
      lastErr = err;
      const isRetryable = err instanceof LlmProviderError && err.retryable;
      if (!isRetryable || i === MAX_TRANSIENT_RETRIES) {
        throw err;
      }
      await sleep(500 * (i + 1));
    }
  }
  throw lastErr;
}

export class AiExtractor {
  constructor(private readonly provider: LlmProvider = createLlmProvider()) {}

  async extract(input: ExtractDailyPlanInput): Promise<ExtractDailyPlanOutcome> {
    const startMs = Date.now();
    const baseModel = env.LLM_MODEL;

    const safetyCheck = checkPreLlmSafety(input.rawDump);
    if (!safetyCheck.safe) {
      return {
        ok: true,
        extraction: {
          status: 'safety',
          summary: SAFETY_HELP_SUMMARY,
          tasks: [],
          clarifying_questions: [],
        },
        log: {
          provider: this.provider.name,
          model: baseModel,
          promptVersion: PROMPT_VERSION,
          status: 'safety_blocked',
          retryCount: 0,
          latencyMs: Date.now() - startMs,
          inputTokens: null,
          outputTokens: null,
          errorCode: null,
        },
      };
    }

    const baseUserPrompt = buildPlannerUserPrompt(input);
    let repairFeedback: string | null = null;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let hasUsage = false;
    let lastErrorCode = 'AI_EXTRACTION_FAILED';

    for (let attempt = 0; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
      const userPrompt = repairFeedback
        ? `${baseUserPrompt}\n\nPERBAIKAN WAJIB DARI PERCOBAAN SEBELUMNYA:\n${repairFeedback}`
        : baseUserPrompt;

      let result;
      try {
        result = await callWithTransientRetry(this.provider, {
          system: UWIND_SYSTEM_PROMPT,
          fewShotMessages: UWIND_FEW_SHOT_MESSAGES,
          user: userPrompt,
          jsonSchema: llmPlanExtractionJsonSchema,
          model: baseModel,
          temperature: 0.2,
          timeoutMs: env.LLM_TIMEOUT_MS,
        });
      } catch (err) {
        lastErrorCode = err instanceof LlmProviderError ? err.code : 'LLM_PROVIDER_ERROR';
        return {
          ok: false,
          errorCode: lastErrorCode,
          log: {
            provider: this.provider.name,
            model: baseModel,
            promptVersion: PROMPT_VERSION,
            status: 'failed',
            retryCount: attempt,
            latencyMs: Date.now() - startMs,
            inputTokens: hasUsage ? totalInputTokens : null,
            outputTokens: hasUsage ? totalOutputTokens : null,
            errorCode: lastErrorCode,
          },
        };
      }

      if (result.usage?.inputTokens !== undefined) {
        totalInputTokens += result.usage.inputTokens;
        hasUsage = true;
      }
      if (result.usage?.outputTokens !== undefined) {
        totalOutputTokens += result.usage.outputTokens;
        hasUsage = true;
      }

      const parsed = llmPlanExtractionSchema.safeParse(result.data);
      if (!parsed.success) {
        const flat = z.flattenError(parsed.error);
        repairFeedback = `JSON tidak sesuai schema: ${JSON.stringify(flat.fieldErrors).slice(0, 300)}`;
        lastErrorCode = 'AI_SCHEMA_INVALID';
        continue;
      }

      if (parsed.data.status === 'safety') {
        return {
          ok: true,
          extraction: {
            status: 'safety',
            summary: SAFETY_HELP_SUMMARY,
            tasks: [],
            clarifying_questions: [],
          },
          log: {
            provider: result.provider,
            model: result.model,
            promptVersion: PROMPT_VERSION,
            status: 'safety_blocked',
            retryCount: attempt,
            latencyMs: Date.now() - startMs,
            inputTokens: hasUsage ? totalInputTokens : null,
            outputTokens: hasUsage ? totalOutputTokens : null,
            errorCode: null,
          },
        };
      }

      if (parsed.data.status === 'no_tasks') {
        return {
          ok: true,
          extraction: {
            ...parsed.data,
            tasks: [],
          },
          log: {
            provider: result.provider,
            model: result.model,
            promptVersion: PROMPT_VERSION,
            status: attempt > 0 ? 'repaired' : 'success',
            retryCount: attempt,
            latencyMs: Date.now() - startMs,
            inputTokens: hasUsage ? totalInputTokens : null,
            outputTokens: hasUsage ? totalOutputTokens : null,
            errorCode: null,
          },
        };
      }

      const grounded = applyGroundingCheck(input.rawDump, parsed.data);
      if (parsed.data.tasks.length > 0 && grounded.tasks.length === 0) {
        repairFeedback =
          'Semua source_quote tidak cocok dengan teks di dalam <curhatan>. Gunakan kutipan kata per kata dari curhatan pengguna.';
        lastErrorCode = 'AI_GROUNDING_FAILED';
        continue;
      }

      return {
        ok: true,
        extraction: {
          ...parsed.data,
          tasks: grounded.tasks,
        },
        log: {
          provider: result.provider,
          model: result.model,
          promptVersion: PROMPT_VERSION,
          status: attempt > 0 ? 'repaired' : 'success',
          retryCount: attempt,
          latencyMs: Date.now() - startMs,
          inputTokens: hasUsage ? totalInputTokens : null,
          outputTokens: hasUsage ? totalOutputTokens : null,
          errorCode: null,
        },
      };
    }

    return {
      ok: false,
      errorCode: lastErrorCode,
      log: {
        provider: this.provider.name,
        model: baseModel,
        promptVersion: PROMPT_VERSION,
        status: 'failed',
        retryCount: MAX_REPAIR_ATTEMPTS,
        latencyMs: Date.now() - startMs,
        inputTokens: hasUsage ? totalInputTokens : null,
        outputTokens: hasUsage ? totalOutputTokens : null,
        errorCode: lastErrorCode,
      },
    };
  }
}

export const aiExtractor = new AiExtractor();
