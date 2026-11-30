import type { PromptMessage } from '../prompts/planner.prompt.js';

export interface LlmTokenUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface LlmGenerateParams {
  system: string;
  fewShotMessages: readonly PromptMessage[];
  user: string;
  jsonSchema: Record<string, unknown>;
  model: string;
  temperature: number;
  timeoutMs: number;
}

export interface LlmGenerateResult {
  data: unknown;
  provider: string;
  model: string;
  usage?: LlmTokenUsage;
}

export class LlmProviderError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'LlmProviderError';
  }
}

export interface LlmProvider {
  readonly name: string;
  generateStructured(params: LlmGenerateParams): Promise<LlmGenerateResult>;
}
