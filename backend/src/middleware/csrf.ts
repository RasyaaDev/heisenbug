import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';

export function verifyCookieOrigin(req: Request, _res: Response, next: NextFunction): void {
  const originHeader = req.headers.origin;
  if (originHeader) {
    if (!env.CORS_ORIGIN_LIST.includes(originHeader)) {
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
      if (!env.CORS_ORIGIN_LIST.includes(refererOrigin)) {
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
