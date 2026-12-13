import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export type AccountRole = 'user' | 'psychologist' | 'superadmin';

export interface AuthContext {
  userId: string;
  username: string;
  accountRole: AccountRole;
}

export const JWT_ISSUER = 'heisenbug-api';
export const JWT_AUDIENCE = 'heisenbug-web';

function parseAccountRole(value: unknown): AccountRole {
  if (value === 'psychologist' || value === 'superadmin') {
    return value;
  }
  return 'user';
}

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
      accountRole: parseAccountRole((decoded as { account_role?: unknown }).account_role),
    } satisfies AuthContext;
    next();
  } catch {
    next(new UnauthorizedError());
  }
}

export function requireAccountRole(...allowed: AccountRole[]): RequestHandler {
  return (_req, res, next) => {
    const auth = res.locals.auth as AuthContext | undefined;
    if (!auth) {
      next(new UnauthorizedError());
      return;
    }
    if (!allowed.includes(auth.accountRole)) {
      next(
        new ForbiddenError(
          'Peran akun ini tidak memiliki akses ke ruang tersebut.',
          'FORBIDDEN_ROLE',
        ),
      );
      return;
    }
    next();
  };
}

export function getAuth(res: Response): AuthContext {
  const ctx = res.locals.auth as AuthContext | undefined;
  if (!ctx) {
    throw new UnauthorizedError();
  }
  return ctx;
}
