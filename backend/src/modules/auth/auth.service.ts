import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { withTransaction, type DbClient } from '../../db/pool.js';
import { JWT_AUDIENCE, JWT_ISSUER, type AccountRole } from '../../middleware/auth.js';
import {
  generateNumericOtp,
  generateOpaqueToken,
  getDummyPasswordHash,
  hashPassword,
  hmacSha256Hex,
  safeEqualStrings,
  sha256Hex,
  verifyPassword,
} from '../../utils/crypto.js';
import { fromMysqlDateTime } from '../../utils/dates.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
} from '../../utils/errors.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../mail/mailer.js';
import { serializeUser, type AuthTokenPurpose, type PublicUserDto, type UserRow } from './auth.mapper.js';
import { authRepository } from './auth.repository.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
  ValidateResetTokenInput,
  VerifyEmailInput,
} from './auth.schema.js';
import { deriveUsernameForGoogle, type VerifiedGoogleProfile } from './google.oauth.js';

export interface RequestMeta {
  userAgent: string | null;
  ipAddress: string | null;
}

export interface AuthSessionResult {
  user: PublicUserDto;
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
}

export interface RegisterResult {
  user: PublicUserDto;
  verification_required: boolean;
  cooldown_seconds: number;
  session: AuthSessionResult | null;
}

export interface AuthProvidersInfo {
  google: boolean;
  email_verification_required: boolean;
  resend_cooldown_seconds: number;
}

function signAccessToken(userId: string, usn: string, accountRole: AccountRole): string {
  return jwt.sign({ usn, account_role: accountRole }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    jwtid: randomUUID(),
  });
}

function computeRefreshExpiry(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function computeVerificationExpiry(): Date {
  return new Date(Date.now() + env.EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000);
}

const MAX_OTP_ATTEMPTS = 5;

function hashOtpForUser(userId: string, purpose: AuthTokenPurpose, code: string): string {
  return hmacSha256Hex(`${userId}:${purpose}:${code}`, env.JWT_ACCESS_SECRET);
}

function computePasswordResetExpiry(): Date {
  return new Date(Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);
}

async function issueSessionInTransaction(
  conn: DbClient,
  userRow: UserRow,
  meta: RequestMeta,
): Promise<AuthSessionResult> {
  const familyId = randomUUID();
  const refreshTokenId = randomUUID();
  const rawRefreshToken = generateOpaqueToken();
  const tokenHash = sha256Hex(rawRefreshToken);
  const expiresAt = computeRefreshExpiry();

  await authRepository.insertRefreshToken(conn, {
    id: refreshTokenId,
    userId: userRow.id,
    familyId,
    tokenHash,
    expiresAt,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  const publicUser = serializeUser(userRow);
  return {
    user: publicUser,
    access_token: signAccessToken(userRow.id, userRow.usn, publicUser.account_role),
    token_type: 'Bearer',
    expires_in: env.JWT_ACCESS_TTL_SECONDS,
    refresh_token: rawRefreshToken,
  };
}

export class AuthService {
  getProviders(): AuthProvidersInfo {
    return {
      google: env.GOOGLE_OAUTH_ENABLED,
      email_verification_required: env.REQUIRE_EMAIL_VERIFICATION,
      resend_cooldown_seconds: env.AUTH_RESEND_COOLDOWN_SECONDS,
    };
  }

  async register(input: RegisterInput, meta: RequestMeta): Promise<RegisterResult> {
    const conflicts = await authRepository.findConflicts(input.email, input.usn);
    for (const row of conflicts) {
      if (row.email === input.email) {
        throw new ConflictError('Email ini sudah terdaftar. Coba masuk aja yuk.', 'EMAIL_TAKEN');
      }
      if (row.usn === input.usn) {
        throw new ConflictError('Username ini sudah dipakai. Coba pilih username lain ya.', 'USERNAME_TAKEN');
      }
    }

    const passwordHash = await hashPassword(input.password);
    const userId = randomUUID();
    const rawVerifyToken = generateOpaqueToken();
    const rawVerifyOtp = generateNumericOtp(6);
    const verifyTokenHash = sha256Hex(rawVerifyToken);
    const verifyOtpHash = hashOtpForUser(userId, 'email_verification', rawVerifyOtp);
    const verifyExpiresAt = computeVerificationExpiry();

    try {
      const created = await withTransaction(async (conn) => {
        await authRepository.insertUser(conn, {
          id: userId,
          nama: input.nama,
          usn: input.usn,
          email: input.email,
          passwordHash,
          timezone: input.timezone,
          accountRole: input.account_role,
        });

        if (input.account_role === 'psychologist' && input.psychologist_profile) {
          const psy = input.psychologist_profile;
          await authRepository.insertPsychologistProfile(conn, {
            id: randomUUID(),
            userId,
            displayName: input.nama,
            fullTitle: psy.full_title ?? `${input.nama}, M.Psi., Psikolog`,
            category: psy.category,
            sippNumber: psy.sipp_number,
            education: psy.education ?? 'Magister Psikologi Profesi Klinis',
            formats: psy.formats && psy.formats.length > 0 ? psy.formats : ['video', 'chat'],
          });
        }

        await authRepository.insertAuthToken(conn, {
          id: randomUUID(),
          userId,
          purpose: 'email_verification',
          tokenHash: verifyTokenHash,
          otpCodeHash: verifyOtpHash,
          expiresAt: verifyExpiresAt,
        });

        const insertedUser = await authRepository.findById(userId, conn);
        if (!insertedUser) {
          throw new Error('Failed to load newly registered account');
        }

        const session = env.REQUIRE_EMAIL_VERIFICATION
          ? null
          : await issueSessionInTransaction(conn, insertedUser, meta);

        return { userRow: insertedUser, session };
      });

      try {
        await sendVerificationEmail({
          to: input.email,
          nama: input.nama,
          token: rawVerifyToken,
          otpCode: rawVerifyOtp,
        });
      } catch (mailErr) {
        logger.error({ err: mailErr, userId }, 'Failed to dispatch verification email on register');
        if (env.REQUIRE_EMAIL_VERIFICATION) {
          throw mailErr;
        }
      }

      return {
        user: serializeUser(created.userRow),
        verification_required: env.REQUIRE_EMAIL_VERIFICATION,
        cooldown_seconds: env.AUTH_RESEND_COOLDOWN_SECONDS,
        session: created.session,
      };
    } catch (err: unknown) {
      const dbErr = err as { code?: string } | null;
      if (dbErr?.code === '23505') {
        throw new ConflictError('Email atau username sudah terdaftar.', 'DUPLICATE_ACCOUNT');
      }
      throw err;
    }
  }

  async login(input: LoginInput, meta: RequestMeta): Promise<AuthSessionResult> {
    const userRow = await authRepository.findByEmailOrUsn(input.identifier);

    if (userRow?.locked_until) {
      const lockedIso = fromMysqlDateTime(userRow.locked_until);
      if (lockedIso && new Date(lockedIso).getTime() > Date.now()) {
        throw new TooManyRequestsError(
          'Akun terkunci sementara karena beberapa kali gagal masuk. Coba lagi beberapa menit lagi ya.',
          'ACCOUNT_LOCKED',
        );
      }
    }

    const hasLocalPassword = Boolean(userRow?.password_hash);
    const candidateHash =
      userRow && userRow.password_hash ? userRow.password_hash : await getDummyPasswordHash();
    const passwordMatches = await verifyPassword(input.password, candidateHash);

    if (!userRow || !hasLocalPassword || !passwordMatches) {
      if (userRow) {
        await authRepository.recordLoginFailure(userRow.id);
      }
      throw new UnauthorizedError('Email/username atau password belum cocok nih.', 'INVALID_CREDENTIALS');
    }

    if (env.REQUIRE_EMAIL_VERIFICATION && !userRow.email_verified_at) {
      throw new ForbiddenError(
        'Email kamu belum diverifikasi. Cek kotak masuk atau kirim ulang tautan verifikasi ya.',
        'EMAIL_NOT_VERIFIED',
      );
    }

    return withTransaction(async (conn) => {
      await authRepository.recordLoginSuccess(userRow.id, conn);
      const reloadedUser = await authRepository.findById(userRow.id, conn);
      if (!reloadedUser) {
        throw new Error('Failed to load user session');
      }
      return issueSessionInTransaction(conn, reloadedUser, meta);
    });
  }

  async verifyEmail(input: VerifyEmailInput, meta: RequestMeta): Promise<AuthSessionResult> {
    if ('token' in input && typeof input.token === 'string') {
      const tokenHash = sha256Hex(input.token);

      return withTransaction(async (conn) => {
        const tokenRow = await authRepository.findAuthTokenForUpdate(
          conn,
          tokenHash,
          'email_verification',
        );

        if (!tokenRow || tokenRow.consumed_at !== null) {
          throw new BadRequestError(
            'Tautan verifikasi tidak valid atau sudah dipakai. Minta kode baru ya.',
            undefined,
            'INVALID_OR_EXPIRED_TOKEN',
          );
        }

        const expIso = fromMysqlDateTime(tokenRow.expires_at);
        if (!expIso || new Date(expIso).getTime() <= Date.now()) {
          throw new BadRequestError(
            'Tautan verifikasi sudah kedaluwarsa. Minta kode baru ya.',
            undefined,
            'INVALID_OR_EXPIRED_TOKEN',
          );
        }

        await authRepository.consumeAuthTokenAndExpireSiblings(
          conn,
          tokenRow.id,
          tokenRow.user_id,
          'email_verification',
        );
        await authRepository.markEmailVerified(conn, tokenRow.user_id);

        const userRow = await authRepository.findById(tokenRow.user_id, conn);
        if (!userRow) {
          throw new BadRequestError(
            'Tautan verifikasi tidak valid atau akun sudah tidak tersedia.',
            undefined,
            'INVALID_OR_EXPIRED_TOKEN',
          );
        }

        return issueSessionInTransaction(conn, userRow, meta);
      });
    }

    const otpOutcome = await withTransaction(
      async (
        conn,
      ): Promise<
        | { ok: true; session: AuthSessionResult }
        | { ok: false; failedTokenId: string | null }
      > => {
        const userRow = await authRepository.findByEmail(input.email, conn);
        if (!userRow) {
          return { ok: false, failedTokenId: null };
        }

        const tokenRow = await authRepository.findLatestActiveAuthTokenForUser(
          userRow.id,
          'email_verification',
          conn,
          true,
        );
        if (!tokenRow || !tokenRow.otp_code_hash || tokenRow.otp_attempts >= MAX_OTP_ATTEMPTS) {
          return { ok: false, failedTokenId: null };
        }

        const expectedHash = hashOtpForUser(userRow.id, 'email_verification', input.code);
        if (!safeEqualStrings(tokenRow.otp_code_hash, expectedHash)) {
          return { ok: false, failedTokenId: tokenRow.id };
        }

        await authRepository.consumeAuthTokenAndExpireSiblings(
          conn,
          tokenRow.id,
          userRow.id,
          'email_verification',
        );
        await authRepository.markEmailVerified(conn, userRow.id);

        const refreshedUser = await authRepository.findById(userRow.id, conn);
        if (!refreshedUser) {
          return { ok: false, failedTokenId: null };
        }

        const session = await issueSessionInTransaction(conn, refreshedUser, meta);
        return { ok: true, session };
      },
    );

    if (otpOutcome.ok) {
      return otpOutcome.session;
    }

    if (otpOutcome.failedTokenId) {
      const attempts = await authRepository.recordOtpFailure(
        otpOutcome.failedTokenId,
        MAX_OTP_ATTEMPTS,
      );
      if (attempts >= MAX_OTP_ATTEMPTS) {
        throw new BadRequestError(
          'Kode verifikasi salah terlalu banyak kali. Silakan kirim ulang kode baru ya.',
          undefined,
          'OTP_MAX_ATTEMPTS',
        );
      }
    }

    throw new BadRequestError(
      'Kode verifikasi tidak cocok atau sudah kedaluwarsa. Cek kembali 6 digit di emailmu ya.',
      undefined,
      'INVALID_OR_EXPIRED_OTP',
    );
  }

  async resendVerification(email: string): Promise<{ cooldown_seconds: number }> {
    const cooldownSeconds = env.AUTH_RESEND_COOLDOWN_SECONDS;
    const userRow = await authRepository.findByEmail(email);

    if (!userRow || userRow.email_verified_at !== null) {
      return { cooldown_seconds: cooldownSeconds };
    }

    const latestCreatedAt = await authRepository.findLatestAuthTokenCreatedAt(
      userRow.id,
      'email_verification',
    );
    if (latestCreatedAt && Date.now() - latestCreatedAt.getTime() < cooldownSeconds * 1000) {
      return { cooldown_seconds: cooldownSeconds };
    }

    const rawToken = generateOpaqueToken();
    const rawOtp = generateNumericOtp(6);
    const tokenHash = sha256Hex(rawToken);
    const otpCodeHash = hashOtpForUser(userRow.id, 'email_verification', rawOtp);
    const expiresAt = computeVerificationExpiry();

    await withTransaction(async (conn) => {
      await authRepository.invalidatePendingAuthTokens(conn, userRow.id, 'email_verification');
      await authRepository.insertAuthToken(conn, {
        id: randomUUID(),
        userId: userRow.id,
        purpose: 'email_verification',
        tokenHash,
        otpCodeHash,
        expiresAt,
      });
    });

    await sendVerificationEmail({
      to: userRow.email,
      nama: userRow.nama,
      token: rawToken,
      otpCode: rawOtp,
    });

    return { cooldown_seconds: cooldownSeconds };
  }

  async forgotPassword(email: string): Promise<{ cooldown_seconds: number }> {
    const cooldownSeconds = env.AUTH_RESEND_COOLDOWN_SECONDS;
    const userRow = await authRepository.findByEmail(email);

    if (!userRow) {
      return { cooldown_seconds: cooldownSeconds };
    }

    const latestCreatedAt = await authRepository.findLatestAuthTokenCreatedAt(
      userRow.id,
      'password_reset',
    );
    if (latestCreatedAt && Date.now() - latestCreatedAt.getTime() < cooldownSeconds * 1000) {
      return { cooldown_seconds: cooldownSeconds };
    }

    const rawToken = generateOpaqueToken();
    const rawOtp = generateNumericOtp(6);
    const tokenHash = sha256Hex(rawToken);
    const otpCodeHash = hashOtpForUser(userRow.id, 'password_reset', rawOtp);
    const expiresAt = computePasswordResetExpiry();

    await withTransaction(async (conn) => {
      await authRepository.invalidatePendingAuthTokens(conn, userRow.id, 'password_reset');
      await authRepository.insertAuthToken(conn, {
        id: randomUUID(),
        userId: userRow.id,
        purpose: 'password_reset',
        tokenHash,
        otpCodeHash,
        expiresAt,
      });
    });

    await sendPasswordResetEmail({
      to: userRow.email,
      nama: userRow.nama,
      token: rawToken,
      otpCode: rawOtp,
    });

    return { cooldown_seconds: cooldownSeconds };
  }

  async validateResetToken(input: ValidateResetTokenInput): Promise<{ valid: boolean }> {
    if ('token' in input && typeof input.token === 'string') {
      const tokenHash = sha256Hex(input.token);
      const active = await authRepository.findActiveAuthToken(tokenHash, 'password_reset');
      return { valid: active !== null };
    }

    const userRow = await authRepository.findByEmail(input.email);
    if (!userRow) {
      return { valid: false };
    }

    const tokenRow = await authRepository.findLatestActiveAuthTokenForUser(
      userRow.id,
      'password_reset',
    );
    if (!tokenRow || !tokenRow.otp_code_hash || tokenRow.otp_attempts >= MAX_OTP_ATTEMPTS) {
      return { valid: false };
    }

    const expectedHash = hashOtpForUser(userRow.id, 'password_reset', input.code);
    if (!safeEqualStrings(tokenRow.otp_code_hash, expectedHash)) {
      await authRepository.recordOtpFailure(tokenRow.id, MAX_OTP_ATTEMPTS);
      return { valid: false };
    }

    return { valid: true };
  }

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    if ('token' in input && typeof input.token === 'string') {
      const tokenHash = sha256Hex(input.token);

      await withTransaction(async (conn) => {
        const tokenRow = await authRepository.findAuthTokenForUpdate(
          conn,
          tokenHash,
          'password_reset',
        );

        if (!tokenRow || tokenRow.consumed_at !== null) {
          throw new BadRequestError(
            'Tautan reset kata sandi tidak valid atau sudah dipakai. Minta tautan baru ya.',
            undefined,
            'INVALID_OR_EXPIRED_TOKEN',
          );
        }

        const expIso = fromMysqlDateTime(tokenRow.expires_at);
        if (!expIso || new Date(expIso).getTime() <= Date.now()) {
          throw new BadRequestError(
            'Tautan reset kata sandi sudah kedaluwarsa. Minta tautan baru ya.',
            undefined,
            'INVALID_OR_EXPIRED_TOKEN',
          );
        }

        const newPasswordHash = await hashPassword(input.password);
        await authRepository.updatePasswordAfterReset(conn, tokenRow.user_id, newPasswordHash);
        await authRepository.consumeAuthTokenAndExpireSiblings(
          conn,
          tokenRow.id,
          tokenRow.user_id,
          'password_reset',
        );
        await authRepository.revokeAllForUser(tokenRow.user_id, conn);
      });
      return;
    }

    const otpOutcome = await withTransaction(
      async (conn): Promise<{ ok: true } | { ok: false; failedTokenId: string | null }> => {
        const userRow = await authRepository.findByEmail(input.email, conn);
        if (!userRow) {
          return { ok: false, failedTokenId: null };
        }

        const tokenRow = await authRepository.findLatestActiveAuthTokenForUser(
          userRow.id,
          'password_reset',
          conn,
          true,
        );
        if (!tokenRow || !tokenRow.otp_code_hash || tokenRow.otp_attempts >= MAX_OTP_ATTEMPTS) {
          return { ok: false, failedTokenId: null };
        }

        const expectedHash = hashOtpForUser(userRow.id, 'password_reset', input.code);
        if (!safeEqualStrings(tokenRow.otp_code_hash, expectedHash)) {
          return { ok: false, failedTokenId: tokenRow.id };
        }

        const newPasswordHash = await hashPassword(input.password);
        await authRepository.updatePasswordAfterReset(conn, userRow.id, newPasswordHash);
        await authRepository.consumeAuthTokenAndExpireSiblings(
          conn,
          tokenRow.id,
          userRow.id,
          'password_reset',
        );
        await authRepository.revokeAllForUser(userRow.id, conn);
        return { ok: true };
      },
    );

    if (otpOutcome.ok) {
      return;
    }

    if (otpOutcome.failedTokenId) {
      const attempts = await authRepository.recordOtpFailure(
        otpOutcome.failedTokenId,
        MAX_OTP_ATTEMPTS,
      );
      if (attempts >= MAX_OTP_ATTEMPTS) {
        throw new BadRequestError(
          'Kode reset salah terlalu banyak kali. Silakan minta kode baru ya.',
          undefined,
          'OTP_MAX_ATTEMPTS',
        );
      }
    }

    throw new BadRequestError(
      'Kode reset kata sandi tidak cocok atau sudah kedaluwarsa. Minta kode baru ya.',
      undefined,
      'INVALID_OR_EXPIRED_OTP',
    );
  }

  async authenticateGoogleProfile(
    profile: VerifiedGoogleProfile,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    return withTransaction(async (conn) => {
      let userRow = await authRepository.findByGoogleSub(profile.sub, conn);

      if (userRow) {
        await authRepository.recordLoginSuccess(userRow.id, conn);
        const refreshed = await authRepository.findById(userRow.id, conn);
        if (!refreshed) {
          throw new Error('Failed to load Google user');
        }
        return issueSessionInTransaction(conn, refreshed, meta);
      }

      userRow = await authRepository.findByEmail(profile.email, conn);
      if (userRow) {
        await authRepository.linkGoogleAccount(conn, userRow.id, profile.sub);
        const linked = await authRepository.findById(userRow.id, conn);
        if (!linked) {
          throw new Error('Failed to load linked Google user');
        }
        return issueSessionInTransaction(conn, linked, meta);
      }

      let candidateUsn = deriveUsernameForGoogle(profile.email, profile.nama);
      for (let attempt = 0; attempt < 5; attempt++) {
        const taken = await authRepository.isUsernameTaken(candidateUsn, conn);
        if (!taken) break;
        candidateUsn = deriveUsernameForGoogle(
          profile.email,
          profile.nama,
          randomUUID().replace(/-/g, '').slice(0, 5),
        );
      }

      const newUserId = randomUUID();
      await authRepository.insertUser(conn, {
        id: newUserId,
        nama: profile.nama,
        usn: candidateUsn,
        email: profile.email,
        passwordHash: null,
        timezone: 'Asia/Jakarta',
        emailVerifiedAt: new Date(),
        googleSub: profile.sub,
      });
      await authRepository.recordLoginSuccess(newUserId, conn);

      const createdUser = await authRepository.findById(newUserId, conn);
      if (!createdUser) {
        throw new Error('Failed to load newly created Google user');
      }
      return issueSessionInTransaction(conn, createdUser, meta);
    });
  }

  async refresh(rawRefreshToken: string | undefined, meta: RequestMeta): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError();
    }

    const tokenHash = sha256Hex(rawRefreshToken);
    const outcome = await withTransaction(async (conn) => {
      const existing = await authRepository.findRefreshTokenForUpdate(conn, tokenHash);
      if (!existing) {
        return { kind: 'missing' as const };
      }

      if (existing.revoked_at !== null) {
        await authRepository.revokeFamily(conn, existing.family_id);
        return { kind: 'reused' as const };
      }

      const expIso = fromMysqlDateTime(existing.expires_at);
      if (!expIso || new Date(expIso).getTime() <= Date.now()) {
        await authRepository.revokeFamily(conn, existing.family_id);
        return { kind: 'expired' as const };
      }

      const userRow = await authRepository.findById(existing.user_id, conn);
      if (!userRow) {
        return { kind: 'missing' as const };
      }

      const newTokenId = randomUUID();
      const newRawToken = generateOpaqueToken();
      const newTokenHash = sha256Hex(newRawToken);
      const expiresAt = computeRefreshExpiry();

      await authRepository.revokeAndReplaceToken(conn, existing.id, newTokenId);
      await authRepository.insertRefreshToken(conn, {
        id: newTokenId,
        userId: userRow.id,
        familyId: existing.family_id,
        tokenHash: newTokenHash,
        expiresAt,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      });

      return { kind: 'ok' as const, userRow, newRawToken };
    });

    if (outcome.kind !== 'ok') {
      throw new UnauthorizedError();
    }

    const publicUser = serializeUser(outcome.userRow);
    return {
      user: publicUser,
      access_token: signAccessToken(outcome.userRow.id, outcome.userRow.usn, publicUser.account_role),
      token_type: 'Bearer',
      expires_in: env.JWT_ACCESS_TTL_SECONDS,
      refresh_token: outcome.newRawToken,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    await authRepository.revokeByTokenHash(sha256Hex(rawRefreshToken));
  }

  async logoutAll(userId: string): Promise<void> {
    await authRepository.revokeAllForUser(userId);
  }

  async getMe(userId: string): Promise<{ user: PublicUserDto }> {
    const userRow = await authRepository.findById(userId);
    if (!userRow) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }
    return { user: serializeUser(userRow) };
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<{ user: PublicUserDto }> {
    const existing = await authRepository.findById(userId);
    if (!existing) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }

    const pikoNickname =
      input.piko_nickname !== undefined
        ? input.piko_nickname && input.piko_nickname.length > 0
          ? input.piko_nickname
          : null
        : existing.piko_nickname;

    const personalFocus =
      input.personal_focus !== undefined
        ? input.personal_focus && input.personal_focus.length > 0
          ? input.personal_focus
          : null
        : existing.personal_focus;

    const avatarId = input.avatar_id !== undefined ? input.avatar_id : existing.avatar_id;
    const role = input.role !== undefined ? input.role : existing.role;

    const updated = await authRepository.updateUserProfile(userId, {
      nama: input.nama,
      pikoNickname,
      personalFocus,
      avatarId,
      role,
    });
    if (!updated) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }
    return { user: serializeUser(updated) };
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    const userRow = await authRepository.findById(userId);
    if (!userRow) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }

    if (!userRow.password_hash) {
      throw new BadRequestError(
        'Akun ini masuk lewat Google tanpa kata sandi lokal. Gunakan Lupa Sandi untuk membuat kata sandi baru.',
        undefined,
        'PASSWORD_NOT_SET',
      );
    }

    const valid = await verifyPassword(input.current_password, userRow.password_hash);
    if (!valid) {
      throw new UnauthorizedError('Kata sandi saat ini tidak sesuai.', 'INVALID_CURRENT_PASSWORD');
    }

    const newPasswordHash = await hashPassword(input.new_password);
    const refresh = await withTransaction(async (conn) => {
      await authRepository.updatePasswordAfterReset(conn, userId, newPasswordHash);
      await authRepository.revokeAllForUser(userId, conn);
      const tokenId = randomUUID();
      const familyId = randomUUID();
      const rawToken = generateOpaqueToken();
      await authRepository.insertRefreshToken(conn, {
        id: tokenId,
        userId,
        familyId,
        tokenHash: sha256Hex(rawToken),
        expiresAt: computeRefreshExpiry(),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      });
      return rawToken;
    });

    const refreshedUser = (await authRepository.findById(userId)) ?? userRow;
    const publicUser = serializeUser(refreshedUser);
    return {
      user: publicUser,
      access_token: signAccessToken(refreshedUser.id, refreshedUser.usn, publicUser.account_role),
      token_type: 'Bearer',
      expires_in: env.JWT_ACCESS_TTL_SECONDS,
      refresh_token: refresh,
    };
  }

  async deleteAccount(userId: string): Promise<void> {
    const deleted = await authRepository.deleteUserById(userId);
    if (!deleted) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }
  }
}

export const authService = new AuthService();
