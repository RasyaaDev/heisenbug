import { rateLimit } from 'express-rate-limit';

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/health/ready',
  handler: (_req, res) => {
    res.status(429).json({
      status: 'error',
      code: 'RATE_LIMITED',
      message: 'Permintaanmu lagi padat banget nih. Tunggu sebentar lalu coba lagi ya.',
    });
  },
});

function createAuthRateLimiter(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        status: 'error',
        code: 'AUTH_RATE_LIMITED',
        message: 'Terlalu banyak percobaan akun dari jaringan ini. Tunggu beberapa menit lalu coba lagi ya.',
      });
    },
  });
}

export const registerLimiter = createAuthRateLimiter(15);
export const loginLimiter = createAuthRateLimiter(15);
export const refreshLimiter = createAuthRateLimiter(30);
export const forgotPasswordLimiter = createAuthRateLimiter(10);
export const resetPasswordLimiter = createAuthRateLimiter(15);
export const verifyEmailLimiter = createAuthRateLimiter(20);
export const googleAuthLimiter = createAuthRateLimiter(30);

export const aiGenerateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (_req, res) => {
    const auth = res.locals.auth as { userId?: string } | undefined;
    return auth?.userId ?? 'anonymous';
  },
  handler: (_req, res) => {
    res.status(429).json({
      status: 'error',
      code: 'AI_RATE_LIMITED',
      message: 'Uwind lagi butuh jeda sebentar karena banyak permintaan beruntun. Tunggu beberapa menit lalu coba lagi ya.',
    });
  },
});
