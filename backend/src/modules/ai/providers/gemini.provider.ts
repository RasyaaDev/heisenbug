import { postJsonWithTimeout, sanitizeJsonSchema } from './http.js';
import {
  LlmProviderError,
  type LlmGenerateParams,
  type LlmGenerateResult,
  type LlmProvider,
} from './provider.interface.js';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';

  constructor(private readonly apiKey: string) {}

  async generateStructured(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const contents = [
      ...params.fewShotMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      {
        role: 'user',
        parts: [{ text: params.user }],
      },
    ];

    const body = {
      systemInstruction: { parts: [{ text: params.system }] },
      contents,
      generationConfig: {
        temperature: params.temperature,
        responseMimeType: 'application/json',
        responseSchema: sanitizeJsonSchema(params.jsonSchema, {
          stripAdditionalProperties: true,
          stripValidationConstraints: true,
          convertNullableAnyOf: true,
        }),
      },
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;
    const res = await postJsonWithTimeout<GeminiResponse>(url, {
      provider: this.name,
      headers: { 'x-goog-api-key': this.apiKey },
      body,
      timeoutMs: params.timeoutMs,
    });

    const text = res.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new LlmProviderError('Gemini returned empty response', 'LLM_EMPTY_RESPONSE', true);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new LlmProviderError('Gemini returned invalid JSON text', 'LLM_INVALID_JSON', true);
    }

    return {
      data: parsed,
      provider: this.name,
      model: params.model,
      usage: {
        inputTokens: res.usageMetadata?.promptTokenCount,
        outputTokens: res.usageMetadata?.candidatesTokenCount,
      },
    };
  }
}
