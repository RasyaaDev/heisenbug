import { env } from '../../../config/env.js';
import { AnthropicProvider } from './anthropic.provider.js';
import { GeminiProvider } from './gemini.provider.js';
import { MockProvider } from './mock.provider.js';
import { OpenAiProvider } from './openai.provider.js';
import type { LlmProvider } from './provider.interface.js';

export function createLlmProvider(): LlmProvider {
  switch (env.LLM_PROVIDER) {
    case 'openai':
      return new OpenAiProvider(env.LLM_API_KEY ?? '');
    case 'groq':
      return new OpenAiProvider(env.LLM_API_KEY ?? '', {
        name: 'groq',
        endpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
      });
    case 'gemini':
      return new GeminiProvider(env.LLM_API_KEY ?? '');
    case 'anthropic':
      return new AnthropicProvider(env.LLM_API_KEY ?? '');
    case 'mock':
    default:
      return new MockProvider();
  }
}
