import { LlmProviderError } from './provider.interface.js';

export async function postJsonWithTimeout<T>(
  url: string,
  options: {
    provider: string;
    headers: Record<string, string>;
    body: unknown;
    timeoutMs: number;
  },
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: JSON.stringify(options.body),
      signal: controller.signal,
    });

    const text = await res.text();
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      throw new LlmProviderError(
        `${options.provider} HTTP ${res.status}: ${text.slice(0, 200)}`,
        res.status === 429 ? 'LLM_RATE_LIMITED' : 'LLM_HTTP_ERROR',
        retryable,
        res.status,
      );
    }

    try {
      return JSON.parse(text) as T;
    } catch {
      throw new LlmProviderError(
        `${options.provider} returned non-JSON HTTP body`,
        'LLM_INVALID_RESPONSE',
        true,
        res.status,
      );
    }
  } catch (err) {
    if (err instanceof LlmProviderError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new LlmProviderError(
        `${options.provider} request timed out after ${options.timeoutMs}ms`,
        'LLM_TIMEOUT',
        true,
      );
    }
    throw new LlmProviderError(
      `${options.provider} network failure: ${err instanceof Error ? err.message : String(err)}`,
      'LLM_NETWORK_ERROR',
      true,
    );
  } finally {
    clearTimeout(timer);
  }
}

const STRICT_UNSUPPORTED_KEYWORDS = new Set([
  '$schema',
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'maxItems',
  'minItems',
  'pattern',
]);

export function sanitizeJsonSchema(
  node: unknown,
  options: {
    stripAdditionalProperties?: boolean;
    stripValidationConstraints?: boolean;
    convertNullableAnyOf?: boolean;
  } = {},
): Record<string, unknown> {
  return transformNode(node, options) as Record<string, unknown>;
}

function transformNode(
  node: unknown,
  options: {
    stripAdditionalProperties?: boolean;
    stripValidationConstraints?: boolean;
    convertNullableAnyOf?: boolean;
  },
): unknown {
  if (Array.isArray(node)) {
    return node.map((item) => transformNode(item, options));
  }
  if (node === null || typeof node !== 'object') {
    return node;
  }

  const obj = node as Record<string, unknown>;

  if (options.convertNullableAnyOf && Array.isArray(obj.anyOf) && obj.anyOf.length === 2) {
    const nonNull = obj.anyOf.find(
      (b) => typeof b === 'object' && b !== null && (b as Record<string, unknown>).type !== 'null',
    );
    const hasNull = obj.anyOf.some(
      (b) => typeof b === 'object' && b !== null && (b as Record<string, unknown>).type === 'null',
    );
    if (nonNull && hasNull) {
      const cleaned = transformNode(nonNull, options) as Record<string, unknown>;
      return { ...cleaned, nullable: true };
    }
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === '$schema') continue;
    if (options.stripAdditionalProperties && key === 'additionalProperties') continue;
    if (options.stripValidationConstraints && STRICT_UNSUPPORTED_KEYWORDS.has(key)) continue;
    result[key] = transformNode(value, options);
  }
  return result;
}
