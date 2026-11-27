import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../utils/errors.js';

export interface AuthContext {
  userId: string;
  username: string;
}

export const JWT_ISSUER = 'heisenbug-api';
export const JWT_AUDIENCE = 'heisenbug-web';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError());
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new UnauthorizedError());
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.usn !== 'string'
    ) {
      next(new UnauthorizedError());
      return;
    }

    res.locals.auth = {
      userId: decoded.sub,
      username: decoded.usn,
    } satisfies AuthContext;
    next();
  } catch {
    next(new UnauthorizedError());
  }
}

export function getAuth(res: Response): AuthContext {
  const ctx = res.locals.auth as AuthContext | undefined;
  if (!ctx) {
    throw new UnauthorizedError();
  }
  return ctx;
}
