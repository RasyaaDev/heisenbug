import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';

function getRequestHost(req: Request): string | null {
  const raw = req.get('x-forwarded-host') ?? req.get('host');
  if (!raw) return null;
  return raw.split(',')[0]?.trim().toLowerCase() ?? null;
}

function isAllowedOrigin(origin: string, req: Request): boolean {
  if (env.CORS_ORIGIN_LIST.includes(origin)) {
    return true;
  }
  const reqHost = getRequestHost(req);
  if (!reqHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === reqHost;
  } catch {
    return false;
  }
}

export function verifyCookieOrigin(req: Request, _res: Response, next: NextFunction): void {
  const originHeader = req.headers.origin;
  if (originHeader) {
    if (!isAllowedOrigin(originHeader, req)) {
      next(new ForbiddenError('Origin permintaan tidak diizinkan.', 'CSRF_ORIGIN_BLOCKED'));
      return;
    }
    next();
    return;
  }

  const refererHeader = req.headers.referer;
  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      if (!isAllowedOrigin(refererOrigin, req)) {
        next(new ForbiddenError('Referer permintaan tidak diizinkan.', 'CSRF_ORIGIN_BLOCKED'));
        return;
      }
    } catch {
      next(new ForbiddenError('Referer permintaan tidak valid.', 'CSRF_ORIGIN_BLOCKED'));
      return;
    }
  }

  next();
}
