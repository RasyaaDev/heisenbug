import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';
import { authService, type RequestMeta } from './auth.service.js';

export const REFRESH_COOKIE_NAME = 'hb_refresh_token';

function extractMeta(req: Request): RequestMeta {
  const ua = req.headers['user-agent'];
  return {
    userAgent: typeof ua === 'string' ? ua.slice(0, 255) : null,
    ipAddress: req.ip ? req.ip.slice(0, 45) : null,
  };
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/v1/auth',
  });
}

export class AuthController {
  async register(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<RegisterInput>(res);
    const result = await authService.register(body, extractMeta(req));
    setRefreshCookie(res, result.refresh_token);

    res.status(201).json({
      message: 'Akun berhasil dibuat. Selamat datang!',
      user: result.user,
      access_token: result.access_token,
      token_type: result.token_type,
      expires_in: result.expires_in,
    });
  }

  async login(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<LoginInput>(res);
    const result = await authService.login(body, extractMeta(req));
    setRefreshCookie(res, result.refresh_token);

    res.status(200).json({
      message: 'Berhasil masuk.',
      user: result.user,
      access_token: result.access_token,
      token_type: result.token_type,
      expires_in: result.expires_in,
    });
  }

  async refresh(req: Request, res: Response): Promise<void> {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const rawToken = cookies?.[REFRESH_COOKIE_NAME];

    try {
      const result = await authService.refresh(rawToken, extractMeta(req));
      setRefreshCookie(res, result.refresh_token);
      res.status(200).json({
        user: result.user,
        access_token: result.access_token,
        token_type: result.token_type,
        expires_in: result.expires_in,
      });
    } catch (err) {
      clearRefreshCookie(res);
      throw err;
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    await authService.logout(cookies?.[REFRESH_COOKIE_NAME]);
    clearRefreshCookie(res);

    res.status(200).json({
      logged_out: true,
      message: 'Kamu sudah keluar. Sampai jumpa besok ya.',
    });
  }

  async logoutAll(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    await authService.logoutAll(userId);
    clearRefreshCookie(res);

    res.status(200).json({
      logged_out: true,
      message: 'Semua sesi aktif sudah dikeluarkan.',
    });
  }

  async getMe(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const result = await authService.getMe(userId);
    res.status(200).json(result);
  }

  async deleteMe(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    await authService.deleteAccount(userId);
    clearRefreshCookie(res);

    res.status(200).json({
      deleted: true,
      message: 'Akun dan seluruh data sesi kamu sudah dihapus permanen.',
    });
  }
}

export const authController = new AuthController();
