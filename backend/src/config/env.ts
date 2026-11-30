import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    APP_NAME: z.string().trim().min(1).max(80).default('Uwind'),
    CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
    DOCS_ENABLED: z.enum(['true', 'false']).optional(),

    DB_HOST: z.string().trim().min(1),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
    DB_USER: z.string().trim().min(1),
    DB_PASSWORD: z.string(),
    DB_NAME: z.string().trim().min(1),
    DB_POOL_LIMIT: z.coerce.number().int().min(1).max(100).default(15),
    DB_SSL: z.enum(['true', 'false']).default('false'),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86400).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),

    LLM_PROVIDER: z.enum(['mock', 'openai', 'gemini', 'anthropic', 'groq']).default('mock'),
    LLM_MODEL: z.string().trim().min(1).default('mock-v1'),
    LLM_API_KEY: z.string().trim().optional(),
    LLM_TIMEOUT_MS: z.coerce.number().int().min(3000).max(60000).default(20000),
  })
  .superRefine((data, ctx) => {
    if (data.LLM_PROVIDER !== 'mock' && !data.LLM_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['LLM_API_KEY'],
        message: `LLM_API_KEY is required when LLM_PROVIDER is "${data.LLM_PROVIDER}".`,
      });
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const flat = z.flattenError(parsed.error);
  const invalidKeys = Object.keys(flat.fieldErrors);
  console.error('Invalid environment configuration:', flat.fieldErrors);
  throw new Error(
    `Invalid environment configuration: ${invalidKeys.length > 0 ? invalidKeys.join(', ') : 'unknown fields'}`,
  );
}

const raw = parsed.data;

const vercelOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .map((host) => host?.trim())
  .filter((host): host is string => Boolean(host))
  .map((host) => (host.startsWith('http://') || host.startsWith('https://') ? host : `https://${host}`));

export const env = {
  ...raw,
  DB_SSL: raw.DB_SSL === 'true',
  DOCS_ENABLED: raw.DOCS_ENABLED !== undefined ? raw.DOCS_ENABLED === 'true' : raw.NODE_ENV !== 'production',
  CORS_ORIGIN_LIST: Array.from(
    new Set([
      ...raw.CORS_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
      ...vercelOrigins,
    ]),
  ),
} as const;
