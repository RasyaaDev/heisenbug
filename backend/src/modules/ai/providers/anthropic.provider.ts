import { postJsonWithTimeout, sanitizeJsonSchema } from './http.js';
import {
  LlmProviderError,
  type LlmGenerateParams,
  type LlmGenerateResult,
  type LlmProvider,
} from './provider.interface.js';

interface AnthropicResponse {
  model?: string;
  content?: Array<{
    type?: string;
    name?: string;
    input?: unknown;
  }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
}

export class AnthropicProvider implements LlmProvider {
  readonly name = 'anthropic';

  constructor(private readonly apiKey: string) {}

  async generateStructured(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const messages = [
      ...params.fewShotMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: params.user },
    ];

    const body = {
      model: params.model,
      max_tokens: 2048,
      temperature: params.temperature,
      system: params.system,
      messages,
      tools: [
        {
          name: 'submit_daily_plan',
          description: 'Submit the extracted daily tasks and mental load parameters as structured JSON.',
          input_schema: sanitizeJsonSchema(params.jsonSchema),
        },
      ],
      tool_choice: {
        type: 'tool',
        name: 'submit_daily_plan',
      },
    };

    const res = await postJsonWithTimeout<AnthropicResponse>('https://api.anthropic.com/v1/messages', {
      provider: this.name,
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body,
      timeoutMs: params.timeoutMs,
    });

    const toolBlock = res.content?.find((b) => b.type === 'tool_use' && b.name === 'submit_daily_plan');
    if (!toolBlock || toolBlock.input === undefined) {
      throw new LlmProviderError('Anthropic returned no structured tool output', 'LLM_EMPTY_RESPONSE', true);
    }

    return {
      data: toolBlock.input,
      provider: this.name,
      model: res.model ?? params.model,
      usage: {
        inputTokens: res.usage?.input_tokens,
        outputTokens: res.usage?.output_tokens,
      },
    };
  }
}
