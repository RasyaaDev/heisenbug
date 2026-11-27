import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger.js';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.headers['x-request-id'];
  const reqId = typeof incomingId === 'string' && incomingId.length > 0 && incomingId.length <= 64
    ? incomingId
    : randomUUID();

  res.setHeader('X-Request-Id', reqId);
  res.locals.reqId = reqId;

  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const cleanPath = req.originalUrl.split('?')[0] ?? req.path;
    logger.info({
      reqId,
      method: req.method,
      path: cleanPath,
      statusCode: res.statusCode,
      latencyMs: Math.round(latencyMs * 100) / 100,
    });
  });

  next();
}
