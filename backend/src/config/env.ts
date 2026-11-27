import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_NAME: z.string().trim().min(1).max(80).default('Heisenbug'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  DOCS_ENABLED: z.enum(['true', 'false']).optional(),

  DB_HOST: z.string().trim().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().trim().min(1),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string().trim().min(1),
  DB_POOL_LIMIT: z.coerce.number().int().min(1).max(100).default(15),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86400).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const flat = z.flattenError(parsed.error);
  console.error('Invalid environment configuration:', flat.fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  DOCS_ENABLED: raw.DOCS_ENABLED !== undefined ? raw.DOCS_ENABLED === 'true' : raw.NODE_ENV !== 'production',
  CORS_ORIGIN_LIST: raw.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0),
} as const;
