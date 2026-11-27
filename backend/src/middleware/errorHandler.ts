import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

interface MysqlErrorLike {
  code?: string;
  errno?: number;
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: 'Endpoint tidak ditemukan.',
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const reqId = typeof res.locals.reqId === 'string' ? res.locals.reqId : undefined;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: 'error',
      code: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      status: 'error',
      code: 'INVALID_JSON',
      message: 'Format JSON pada permintaan tidak valid.',
    });
    return;
  }

  const dbErr = err as MysqlErrorLike | null;
  if (dbErr && typeof dbErr === 'object' && dbErr.code === 'ER_DUP_ENTRY') {
    res.status(409).json({
      status: 'error',
      code: 'DUPLICATE_RESOURCE',
      message: 'Data tersebut sudah terdaftar.',
    });
    return;
  }

  const cleanPath = req.originalUrl.split('?')[0] ?? req.path;
  logger.error({
    reqId,
    method: req.method,
    path: cleanPath,
    errName: err instanceof Error ? err.name : 'UnknownError',
    errMessage: err instanceof Error ? err.message : String(err),
  });

  res.status(500).json({
    status: 'error',
    code: 'INTERNAL_ERROR',
    message: 'Ada kendala di server saat memproses permintaanmu. Coba lagi sebentar ya.',
  });
}
