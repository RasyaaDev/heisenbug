import 'dotenv/config';
import { z } from 'zod';

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val.length > 0 ? val : undefined))
  .optional();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    APP_NAME: z.string().trim().min(1).max(80).default('Uwind'),
    APP_PUBLIC_URL: optionalTrimmedString,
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

    REQUIRE_EMAIL_VERIFICATION: z.enum(['true', 'false']).default('false'),
    REQUIRE_OTP_VERIFICATION: z.enum(['true', 'false']).optional(),
    EMAIL_VERIFICATION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(15),
    AUTH_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(10).max(600).default(45),

    MAIL_PROVIDER: z.enum(['console', 'smtp', 'resend']).optional(),
    MAIL_FROM: optionalTrimmedString,
    EMAIL_FROM: optionalTrimmedString,
    SMTP_HOST: optionalTrimmedString,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z.enum(['true', 'false']).default('false'),
    SMTP_USER: optionalTrimmedString,
    SMTP_PASS: optionalTrimmedString,
    RESEND_API_KEY: optionalTrimmedString,

    GOOGLE_CLIENT_ID: optionalTrimmedString,
    GOOGLE_CLIENT_SECRET: optionalTrimmedString,
    GOOGLE_REDIRECT_URI: optionalTrimmedString,

    LLM_PROVIDER: z.enum(['mock', 'openai', 'gemini', 'anthropic', 'groq']).default('mock'),
    LLM_MODEL: z.string().trim().min(1).default('mock-v1'),
    LLM_API_KEY: optionalTrimmedString,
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
    const resolvedMailProvider = data.MAIL_PROVIDER ?? (data.SMTP_HOST ? 'smtp' : 'console');
    if (resolvedMailProvider === 'smtp' && !data.SMTP_HOST) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_HOST'],
        message: 'SMTP_HOST is required when MAIL_PROVIDER is "smtp".',
      });
    }
    if (resolvedMailProvider === 'resend' && !data.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY is required when MAIL_PROVIDER is "resend".',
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

const baseCorsOrigins = [
  ...raw.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0),
  ...vercelOrigins,
];

const resolvedPublicUrl = (
  raw.APP_PUBLIC_URL ??
  vercelOrigins[vercelOrigins.length - 1] ??
  baseCorsOrigins.find((o) => o.includes('5173')) ??
  baseCorsOrigins[0] ??
  'http://localhost:5173'
).replace(/\/+$/, '');

const resolvedGoogleRedirectUri =
  raw.GOOGLE_REDIRECT_URI ?? `${resolvedPublicUrl}/api/v1/auth/google/callback`;

function extractOriginSafe(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

const corsOrigins = Array.from(
  new Set(
    [
      ...baseCorsOrigins,
      extractOriginSafe(resolvedPublicUrl),
      extractOriginSafe(resolvedGoogleRedirectUri),
    ].filter((origin): origin is string => Boolean(origin)),
  ),
);

const resolvedMailProvider = raw.MAIL_PROVIDER ?? (raw.SMTP_HOST ? 'smtp' : 'console');
const resolvedMailFrom = raw.EMAIL_FROM ?? raw.MAIL_FROM ?? 'Uwind <no-reply@uwind.app>';
const resolvedRequireVerification =
  raw.REQUIRE_OTP_VERIFICATION !== undefined
    ? raw.REQUIRE_OTP_VERIFICATION === 'true'
    : raw.REQUIRE_EMAIL_VERIFICATION === 'true';

export const env = {
  ...raw,
  APP_PUBLIC_URL: resolvedPublicUrl,
  MAIL_PROVIDER: resolvedMailProvider,
  MAIL_FROM: resolvedMailFrom,
  DB_SSL: raw.DB_SSL === 'true',
  SMTP_SECURE: raw.SMTP_SECURE === 'true',
  REQUIRE_EMAIL_VERIFICATION: resolvedRequireVerification,
  REQUIRE_OTP_VERIFICATION: resolvedRequireVerification,
  GOOGLE_OAUTH_ENABLED: Boolean(raw.GOOGLE_CLIENT_ID && raw.GOOGLE_CLIENT_SECRET),
  GOOGLE_REDIRECT_URI: resolvedGoogleRedirectUri,
  DOCS_ENABLED: raw.DOCS_ENABLED !== undefined ? raw.DOCS_ENABLED === 'true' : raw.NODE_ENV !== 'production',
  CORS_ORIGIN_LIST: corsOrigins,
} as const;
