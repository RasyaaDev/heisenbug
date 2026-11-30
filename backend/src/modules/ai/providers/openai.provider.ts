import { postJsonWithTimeout, sanitizeJsonSchema } from './http.js';
import {
  LlmProviderError,
  type LlmGenerateParams,
  type LlmGenerateResult,
  type LlmProvider,
} from './provider.interface.js';

interface OpenAiChatResponse {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | null;
      refusal?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

export interface OpenAiProviderOptions {
  name?: string;
  endpointUrl?: string;
}

export class OpenAiProvider implements LlmProvider {
  readonly name: string;
  private readonly endpointUrl: string;

  constructor(
    private readonly apiKey: string,
    options: OpenAiProviderOptions = {},
  ) {
    this.name = options.name ?? 'openai';
    this.endpointUrl = options.endpointUrl ?? 'https://api.openai.com/v1/chat/completions';
  }

  async generateStructured(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const messages = [
      { role: 'system', content: params.system },
      ...params.fewShotMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: params.user },
    ];

    const body = {
      model: params.model,
      temperature: params.temperature,
      messages,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'uwind_daily_plan',
          strict: true,
          // OpenAI strict mode rejects bounds/regex keywords; Zod still enforces them after parsing.
          schema: sanitizeJsonSchema(params.jsonSchema, { stripValidationConstraints: true }),
        },
      },
    };

    const res = await postJsonWithTimeout<OpenAiChatResponse>(
      this.endpointUrl,
      {
        provider: this.name,
        headers: { Authorization: `Bearer ${this.apiKey}` },
        body,
        timeoutMs: params.timeoutMs,
      },
    );

    const content = res.choices?.[0]?.message?.content;
    if (!content) {
      throw new LlmProviderError(`${this.name} returned empty content`, 'LLM_EMPTY_RESPONSE', true);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new LlmProviderError(`${this.name} returned invalid JSON text`, 'LLM_INVALID_JSON', true);
    }

    return {
      data: parsed,
      provider: this.name,
      model: res.model ?? params.model,
      usage: {
        inputTokens: res.usage?.prompt_tokens,
        outputTokens: res.usage?.completion_tokens,
      },
    };
  }
}
