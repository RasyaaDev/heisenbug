import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import { onboardingRepository } from '../onboarding/onboarding.repository.js';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  GoogleCallbackQuery,
  GoogleStartQuery,
  LoginInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  UpdateProfileInput,
  ValidateResetTokenInput,
  VerifyEmailInput,
} from './auth.schema.js';
import { authService, type RequestMeta } from './auth.service.js';
import {
  createGoogleAuthorizationFlow,
  OAUTH_STATE_COOKIE_NAME,
  readGoogleStateCookie,
  verifyGoogleCallback,
} from './google.oauth.js';

export const REFRESH_COOKIE_NAME = 'hb_refresh_token';
export const SESSION_HINT_COOKIE_NAME = 'hb_has_session';

function extractMeta(req: Request): RequestMeta {
  const ua = req.headers['user-agent'];
  return {
    userAgent: typeof ua === 'string' ? ua.slice(0, 255) : null,
    ipAddress: req.ip ? req.ip.slice(0, 45) : null,
  };
}

export function setRefreshCookie(res: Response, token: string, req?: Request): void {
  const maxAge = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
  const secure = req ? isSecureRequest(req) : env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth',
    maxAge,
  });
  res.cookie(SESSION_HINT_COOKIE_NAME, '1', {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge,
  });
}

export function clearRefreshCookie(res: Response, req?: Request): void {
  const secure = req ? isSecureRequest(req) : env.NODE_ENV === 'production';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth',
  });
  res.clearCookie(SESSION_HINT_COOKIE_NAME, {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/',
  });
}

function isSecureRequest(req: Request): boolean {
  if (env.NODE_ENV === 'production') return true;
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return req.secure || proto === 'https';
}

function getRequestHost(req: Request): string | null {
  const raw = req.get('x-forwarded-host') ?? req.get('host');
  if (!raw) return null;
  return raw.split(',')[0]?.trim().toLowerCase() ?? null;
}

function getCanonicalGoogleOrigin(): string {
  try {
    return new URL(env.GOOGLE_REDIRECT_URI).origin;
  } catch {
    return env.APP_PUBLIC_URL;
  }
}

function setGoogleStateCookie(req: Request, res: Response, signedValue: string): void {
  res.cookie(OAUTH_STATE_COOKIE_NAME, signedValue, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge: 10 * 60 * 1000,
  });
}

function clearGoogleStateCookie(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
  });
  res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth/google',
  });
}

function prefersJson(req: Request): boolean {
  const accept = req.headers.accept ?? '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

export class AuthController {
  providers(_req: Request, res: Response): void {
    res.status(200).json({
      providers: authService.getProviders(),
    });
  }

  async register(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<RegisterInput>(res);
    const result = await authService.register(body, extractMeta(req));

    if (result.session) {
      setRefreshCookie(res, result.session.refresh_token, req);
      res.status(201).json({
        message: 'Akun berhasil dibuat. Selamat datang!',
        user: result.user,
        verification_required: false,
        cooldown_seconds: result.cooldown_seconds,
        access_token: result.session.access_token,
        token_type: result.session.token_type,
        expires_in: result.session.expires_in,
      });
      return;
    }

    res.status(201).json({
      message: 'Akun berhasil dibuat. Cek kotak masuk emailmu untuk verifikasi ya.',
      user: result.user,
      verification_required: true,
      cooldown_seconds: result.cooldown_seconds,
    });
  }

  async login(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<LoginInput>(res);
    const result = await authService.login(body, extractMeta(req));
    setRefreshCookie(res, result.refresh_token, req);

    res.status(200).json({
      message: 'Berhasil masuk.',
      user: result.user,
      access_token: result.access_token,
      token_type: result.token_type,
      expires_in: result.expires_in,
    });
  }

  async verifyEmail(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<VerifyEmailInput>(res);
    const result = await authService.verifyEmail(body, extractMeta(req));
    setRefreshCookie(res, result.refresh_token, req);

    res.status(200).json({
      verified: true,
      message: 'Email kamu berhasil diverifikasi. Selamat datang di Uwind!',
      user: result.user,
      access_token: result.access_token,
      token_type: result.token_type,
      expires_in: result.expires_in,
    });
  }

  async resendVerification(_req: Request, res: Response): Promise<void> {
    const { body } = getValidated<ResendVerificationInput>(res);
    const result = await authService.resendVerification(body.email);

    res.status(200).json({
      sent: true,
      cooldown_seconds: result.cooldown_seconds,
      message:
        'Jika email tersebut terdaftar dan belum diverifikasi, tautan verifikasi baru sudah kami kirim.',
    });
  }

  async forgotPassword(_req: Request, res: Response): Promise<void> {
    const { body } = getValidated<ForgotPasswordInput>(res);
    const result = await authService.forgotPassword(body.email);

    res.status(200).json({
      accepted: true,
      cooldown_seconds: result.cooldown_seconds,
      message:
        'Jika alamat email tersebut terdaftar, kami baru saja mengirim tautan reset kata sandi.',
    });
  }

  async validateResetToken(_req: Request, res: Response): Promise<void> {
    const { body } = getValidated<ValidateResetTokenInput>(res);
    const result = await authService.validateResetToken(body);

    res.status(200).json(result);
  }

  async resetPassword(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<ResetPasswordInput>(res);
    await authService.resetPassword(body);
    clearRefreshCookie(res, req);

    res.status(200).json({
      reset: true,
      message: 'Kata sandi baru berhasil disimpan. Silakan masuk dengan kata sandi barumu.',
    });
  }

  googleStart(req: Request, res: Response): void {
    res.setHeader('Cache-Control', 'no-store');
    const { query } = getValidated<unknown, Record<string, unknown>, GoogleStartQuery>(res);
    const mode = query.mode;
    const canonicalOrigin = getCanonicalGoogleOrigin();

    if (!env.GOOGLE_OAUTH_ENABLED) {
      if (prefersJson(req)) {
        res.status(503).json({
          status: 'error',
          code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
          message:
            'Masuk dengan Google belum dikonfigurasi di server. Gunakan email dan kata sandi dulu ya.',
        });
        return;
      }
      const targetPath = mode === 'signup' ? '/signup' : '/login';
      res.redirect(302, `${env.APP_PUBLIC_URL}${targetPath}?oauth_error=google_not_configured`);
      return;
    }

    const reqHost = getRequestHost(req);
    let canonicalHost: string | null = null;
    try {
      canonicalHost = new URL(canonicalOrigin).host.toLowerCase();
    } catch {
      canonicalHost = null;
    }

    if (
      query.canonical !== '1' &&
      reqHost &&
      canonicalHost &&
      reqHost !== canonicalHost &&
      !reqHost.startsWith('localhost:') &&
      !reqHost.startsWith('127.0.0.1:')
    ) {
      res.redirect(
        302,
        `${canonicalOrigin}/api/v1/auth/google?mode=${encodeURIComponent(mode)}&canonical=1`,
      );
      return;
    }

    const { authorizationUrl, signedStateCookie } = createGoogleAuthorizationFlow(mode);
    setGoogleStateCookie(req, res, signedStateCookie);
    res.redirect(302, authorizationUrl);
  }

  async googleCallback(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    const { query } = getValidated<unknown, Record<string, unknown>, GoogleCallbackQuery>(res);
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const rawStateCookie = cookies?.[OAUTH_STATE_COOKIE_NAME];
    const parsedCookie = readGoogleStateCookie(rawStateCookie);
    const fallbackPath = parsedCookie?.mode === 'signup' ? '/signup' : '/login';
    const appOrigin = getCanonicalGoogleOrigin();

    clearGoogleStateCookie(req, res);

    if (query.error) {
      const errCode = query.error === 'access_denied' ? 'google_cancelled' : 'google_failed';
      res.redirect(302, `${appOrigin}${fallbackPath}?oauth_error=${errCode}`);
      return;
    }

    if (!query.code || !query.state) {
      if (prefersJson(req)) {
        res.status(400).json({
          status: 'error',
          code: 'GOOGLE_OAUTH_MISSING_PARAMS',
          message: 'Parameter otorisasi Google tidak lengkap.',
        });
        return;
      }
      res.redirect(302, `${appOrigin}${fallbackPath}?oauth_error=google_invalid_state`);
      return;
    }

    try {
      const profile = await verifyGoogleCallback({
        code: query.code,
        state: query.state,
        rawStateCookie,
      });
      const session = await authService.authenticateGoogleProfile(profile, extractMeta(req));
      setRefreshCookie(res, session.refresh_token, req);
      if (session.user.account_role === 'psychologist') {
        res.redirect(302, `${appOrigin}/psikolog`);
        return;
      }
      const onboarding = await onboardingRepository.findProfileByUserId(session.user.id);
      const targetPath = onboarding?.onboarding_completed ? '/dashboard' : '/onboarding';
      res.redirect(302, `${appOrigin}${targetPath}`);
    } catch (err) {
      if (prefersJson(req)) {
        throw err;
      }
      const code = err instanceof AppError ? err.code.toLowerCase() : 'google_failed';
      res.redirect(302, `${appOrigin}${fallbackPath}?oauth_error=${encodeURIComponent(code)}`);
    }
  }

  async refresh(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const rawToken = cookies?.[REFRESH_COOKIE_NAME];

    try {
      const result = await authService.refresh(rawToken, extractMeta(req));
      setRefreshCookie(res, result.refresh_token, req);
      res.status(200).json({
        user: result.user,
        access_token: result.access_token,
        token_type: result.token_type,
        expires_in: result.expires_in,
      });
    } catch (err) {
      clearRefreshCookie(res, req);
      throw err;
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    await authService.logout(cookies?.[REFRESH_COOKIE_NAME]);
    clearRefreshCookie(res, req);

    res.status(200).json({
      logged_out: true,
      message: 'Kamu sudah keluar. Sampai jumpa besok ya.',
    });
  }

  async logoutAll(req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    await authService.logoutAll(userId);
    clearRefreshCookie(res, req);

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

  async updateMe(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<UpdateProfileInput>(res);
    const result = await authService.updateProfile(userId, body);
    res.status(200).json({
      ...result,
      message: 'Perubahan profil tersimpan di akun Uwind kamu.',
    });
  }

  async changePassword(req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<ChangePasswordInput>(res);
    const result = await authService.changePassword(userId, body, extractMeta(req));
    setRefreshCookie(res, result.refresh_token, req);

    res.status(200).json({
      changed: true,
      message: 'Kata sandi baru berhasil disimpan.',
      user: result.user,
      access_token: result.access_token,
      token_type: result.token_type,
      expires_in: result.expires_in,
    });
  }

  async deleteMe(req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    await authService.deleteAccount(userId);
    clearRefreshCookie(res, req);

    res.status(200).json({
      deleted: true,
      message: 'Akun dan seluruh data sesi kamu sudah dihapus permanen.',
    });
  }
}

export const authController = new AuthController();
