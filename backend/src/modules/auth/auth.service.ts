import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { withTransaction } from '../../db/pool.js';
import { JWT_AUDIENCE, JWT_ISSUER } from '../../middleware/auth.js';
import {
  generateOpaqueToken,
  getDummyPasswordHash,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../../utils/crypto.js';
import { fromMysqlDateTime } from '../../utils/dates.js';
import { ConflictError, NotFoundError, TooManyRequestsError, UnauthorizedError } from '../../utils/errors.js';
import { serializeUser, type PublicUserDto } from './auth.mapper.js';
import { authRepository } from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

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

function signAccessToken(userId: string, usn: string): string {
  return jwt.sign({ usn }, env.JWT_ACCESS_SECRET, {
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

export class AuthService {
  async register(input: RegisterInput, meta: RequestMeta): Promise<AuthSessionResult> {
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
    const familyId = randomUUID();
    const refreshTokenId = randomUUID();
    const rawRefreshToken = generateOpaqueToken();
    const tokenHash = sha256Hex(rawRefreshToken);
    const expiresAt = computeRefreshExpiry();

    try {
      const userRow = await withTransaction(async (conn) => {
        await authRepository.insertUser(conn, {
          id: userId,
          nama: input.nama,
          usn: input.usn,
          email: input.email,
          passwordHash,
          timezone: input.timezone,
        });
        await authRepository.insertRefreshToken(conn, {
          id: refreshTokenId,
          userId,
          familyId,
          tokenHash,
          expiresAt,
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
        });

        const insertedUser = await authRepository.findById(userId, conn);
        if (!insertedUser) {
          throw new Error('Failed to load newly registered account');
        }
        return insertedUser;
      });

      return {
        user: serializeUser(userRow),
        access_token: signAccessToken(userId, input.usn),
        token_type: 'Bearer',
        expires_in: env.JWT_ACCESS_TTL_SECONDS,
        refresh_token: rawRefreshToken,
      };
    } catch (err: unknown) {
      const mysqlErr = err as { code?: string } | null;
      if (mysqlErr?.code === 'ER_DUP_ENTRY') {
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

    const candidateHash = userRow ? userRow.password_hash : await getDummyPasswordHash();
    const passwordMatches = await verifyPassword(input.password, candidateHash);

    if (!userRow || !passwordMatches) {
      if (userRow) {
        await authRepository.recordLoginFailure(userRow.id);
      }
      throw new UnauthorizedError('Email/username atau password belum cocok nih.', 'INVALID_CREDENTIALS');
    }

    const familyId = randomUUID();
    const refreshTokenId = randomUUID();
    const rawRefreshToken = generateOpaqueToken();
    const tokenHash = sha256Hex(rawRefreshToken);
    const expiresAt = computeRefreshExpiry();

    const updatedUser = await withTransaction(async (conn) => {
      await authRepository.recordLoginSuccess(userRow.id, conn);
      await authRepository.insertRefreshToken(conn, {
        id: refreshTokenId,
        userId: userRow.id,
        familyId,
        tokenHash,
        expiresAt,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      });

      const reloadedUser = await authRepository.findById(userRow.id, conn);
      if (!reloadedUser) {
        throw new Error('Failed to load user session');
      }
      return reloadedUser;
    });

    return {
      user: serializeUser(updatedUser),
      access_token: signAccessToken(updatedUser.id, updatedUser.usn),
      token_type: 'Bearer',
      expires_in: env.JWT_ACCESS_TTL_SECONDS,
      refresh_token: rawRefreshToken,
    };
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

    return {
      user: serializeUser(outcome.userRow),
      access_token: signAccessToken(outcome.userRow.id, outcome.userRow.usn),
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

  async deleteAccount(userId: string): Promise<void> {
    const deleted = await authRepository.deleteUserById(userId);
    if (!deleted) {
      throw new NotFoundError('Akun tidak ditemukan.');
    }
  }
}

export const authService = new AuthService();
