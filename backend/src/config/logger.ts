import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : (process.env.LOG_LEVEL ?? 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.pw',
      '*.password_hash',
      '*.access_token',
      '*.refresh_token',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'heisenbug-backend',
    env: env.NODE_ENV,
  },
});
