import { pool, type DbClient, type Queryable } from '../../db/pool.js';
import type { AccountRole } from '../../middleware/auth.js';
import type { AuthTokenPurpose, AuthTokenRow, RefreshTokenRow, UserRow } from './auth.mapper.js';

const USER_COLUMNS = `id, nama, usn, email, password_hash, timezone, role, account_role,
  piko_nickname, personal_focus, avatar_id, nudges_enabled,
  failed_login_attempts, locked_until, last_login_at, email_verified_at, google_sub,
  created_at, updated_at`;

export class AuthRepository {
  async findByEmailOrUsn(identifier: string, conn: Queryable = pool): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `SELECT ${USER_COLUMNS}
       FROM users
       WHERE email = $1 OR usn = $2
       LIMIT 1`,
      [identifier, identifier],
    );
    return rows[0] ?? null;
  }

  async findByEmail(email: string, conn: Queryable = pool): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `SELECT ${USER_COLUMNS}
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email],
    );
    return rows[0] ?? null;
  }

  async findByGoogleSub(googleSub: string, conn: Queryable = pool): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `SELECT ${USER_COLUMNS}
       FROM users
       WHERE google_sub = $1
       LIMIT 1`,
      [googleSub],
    );
    return rows[0] ?? null;
  }

  async findById(userId: string, conn: Queryable = pool): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `SELECT ${USER_COLUMNS}
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async updateUserProfile(
    userId: string,
    data: {
      nama: string;
      pikoNickname: string | null;
      personalFocus: string | null;
      avatarId: string | null;
      role: 'worker' | 'student' | 'hybrid' | null;
    },
    conn: Queryable = pool,
  ): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `UPDATE users
       SET nama = $1,
           piko_nickname = $2,
           personal_focus = $3,
           avatar_id = $4,
           role = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING ${USER_COLUMNS}`,
      [data.nama, data.pikoNickname, data.personalFocus, data.avatarId, data.role, userId],
    );
    return rows[0] ?? null;
  }

  async findConflicts(
    email: string,
    usn: string,
    conn: Queryable = pool,
  ): Promise<Array<{ email: string; usn: string }>> {
    const { rows } = await conn.query<{ email: string; usn: string }>(
      'SELECT email, usn FROM users WHERE email = $1 OR usn = $2 LIMIT 2',
      [email, usn],
    );
    return rows;
  }

  async isUsernameTaken(usn: string, conn: Queryable = pool): Promise<boolean> {
    const { rows } = await conn.query<{ exists: number }>(
      'SELECT 1 AS exists FROM users WHERE usn = $1 LIMIT 1',
      [usn],
    );
    return rows.length > 0;
  }

  async insertUser(
    conn: DbClient,
    data: {
      id: string;
      nama: string;
      usn: string;
      email: string;
      passwordHash: string | null;
      timezone: string;
      accountRole?: AccountRole;
      emailVerifiedAt?: Date | null;
      googleSub?: string | null;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO users (id, nama, usn, email, password_hash, timezone, account_role, email_verified_at, google_sub)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        data.id,
        data.nama,
        data.usn,
        data.email,
        data.passwordHash,
        data.timezone,
        data.accountRole ?? 'user',
        data.emailVerifiedAt ?? null,
        data.googleSub ?? null,
      ],
    );
  }

  async insertPsychologistProfile(
    conn: DbClient,
    data: {
      id: string;
      userId: string;
      displayName: string;
      fullTitle: string;
      category: 'stres_kerja' | 'burnout' | 'akademik' | 'cemas_tidur';
      sippNumber: string;
      education: string;
      formats: Array<'video' | 'chat'>;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO psychologist_profiles (
         id, user_id, display_name, full_title, category, sipp_number, education, formats_json
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [
        data.id,
        data.userId,
        data.displayName,
        data.fullTitle,
        data.category,
        data.sippNumber,
        data.education,
        JSON.stringify(data.formats),
      ],
    );
  }

  async linkGoogleAccount(conn: DbClient, userId: string, googleSub: string): Promise<void> {
    await conn.query(
      `UPDATE users
       SET google_sub = $2,
           email_verified_at = COALESCE(email_verified_at, NOW()),
           failed_login_attempts = 0,
           locked_until = NULL,
           last_login_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [userId, googleSub],
    );
  }

  async markEmailVerified(conn: DbClient, userId: string): Promise<void> {
    await conn.query(
      `UPDATE users
       SET email_verified_at = COALESCE(email_verified_at, NOW()),
           updated_at = NOW()
       WHERE id = $1`,
      [userId],
    );
  }

  async updatePasswordAfterReset(
    conn: DbClient,
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await conn.query(
      `UPDATE users
       SET password_hash = $2,
           failed_login_attempts = 0,
           locked_until = NULL,
           email_verified_at = COALESCE(email_verified_at, NOW()),
           updated_at = NOW()
       WHERE id = $1`,
      [userId, passwordHash],
    );
  }

  async recordLoginFailure(userId: string, maxAttempts = 5, lockMinutes = 15): Promise<void> {
    await pool.query(
      `UPDATE users
       SET
         failed_login_attempts = CASE
           WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1
           ELSE failed_login_attempts + 1
         END,
         locked_until = CASE
           WHEN (
             CASE
               WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1
               ELSE failed_login_attempts + 1
             END
           ) >= $1::int
           THEN NOW() + ($2::int * INTERVAL '1 minute')
           ELSE NULL
         END,
         updated_at = NOW()
       WHERE id = $3`,
      [maxAttempts, lockMinutes, userId],
    );
  }

  async recordLoginSuccess(userId: string, conn: Queryable = pool): Promise<void> {
    await conn.query(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [userId],
    );
  }

  async insertAuthToken(
    conn: Queryable,
    data: {
      id: string;
      userId: string;
      purpose: AuthTokenPurpose;
      tokenHash: string;
      otpCodeHash?: string | null;
      expiresAt: Date;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO auth_tokens (id, user_id, purpose, token_hash, otp_code_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        data.id,
        data.userId,
        data.purpose,
        data.tokenHash,
        data.otpCodeHash ?? null,
        data.expiresAt,
      ],
    );
  }

  async findLatestAuthTokenCreatedAt(
    userId: string,
    purpose: AuthTokenPurpose,
    conn: Queryable = pool,
  ): Promise<Date | null> {
    const { rows } = await conn.query<{ created_at: Date | string }>(
      `SELECT created_at
       FROM auth_tokens
       WHERE user_id = $1 AND purpose = $2
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId, purpose],
    );
    const val = rows[0]?.created_at;
    if (!val) return null;
    return val instanceof Date ? val : new Date(val);
  }

  async invalidatePendingAuthTokens(
    conn: Queryable,
    userId: string,
    purpose: AuthTokenPurpose,
  ): Promise<void> {
    await conn.query(
      `UPDATE auth_tokens
       SET consumed_at = NOW()
       WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL`,
      [userId, purpose],
    );
  }

  async findAuthTokenForUpdate(
    conn: DbClient,
    tokenHash: string,
    purpose: AuthTokenPurpose,
  ): Promise<AuthTokenRow | null> {
    const { rows } = await conn.query<AuthTokenRow>(
      `SELECT id, user_id, purpose, token_hash, otp_code_hash, otp_attempts, expires_at, consumed_at, created_at
       FROM auth_tokens
       WHERE token_hash = $1 AND purpose = $2
       LIMIT 1
       FOR UPDATE`,
      [tokenHash, purpose],
    );
    return rows[0] ?? null;
  }

  async findLatestActiveAuthTokenForUser(
    userId: string,
    purpose: AuthTokenPurpose,
    conn: Queryable = pool,
    forUpdate = false,
  ): Promise<AuthTokenRow | null> {
    const lockClause = forUpdate ? 'FOR UPDATE' : '';
    const { rows } = await conn.query<AuthTokenRow>(
      `SELECT id, user_id, purpose, token_hash, otp_code_hash, otp_attempts, expires_at, consumed_at, created_at
       FROM auth_tokens
       WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1 ${lockClause}`,
      [userId, purpose],
    );
    return rows[0] ?? null;
  }

  async recordOtpFailure(tokenId: string, maxAttempts: number): Promise<number> {
    const { rows } = await pool.query<{ otp_attempts: number }>(
      `UPDATE auth_tokens
       SET otp_attempts = otp_attempts + 1,
           consumed_at = CASE WHEN otp_attempts + 1 >= $2 THEN NOW() ELSE consumed_at END
       WHERE id = $1 AND consumed_at IS NULL
       RETURNING otp_attempts`,
      [tokenId, maxAttempts],
    );
    return rows[0]?.otp_attempts ?? maxAttempts;
  }

  async findActiveAuthToken(
    tokenHash: string,
    purpose: AuthTokenPurpose,
    conn: Queryable = pool,
  ): Promise<AuthTokenRow | null> {
    const { rows } = await conn.query<AuthTokenRow>(
      `SELECT id, user_id, purpose, token_hash, otp_code_hash, otp_attempts, expires_at, consumed_at, created_at
       FROM auth_tokens
       WHERE token_hash = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash, purpose],
    );
    return rows[0] ?? null;
  }

  async consumeAuthTokenAndExpireSiblings(
    conn: DbClient,
    tokenId: string,
    userId: string,
    purpose: AuthTokenPurpose,
  ): Promise<void> {
    await conn.query(
      `UPDATE auth_tokens
       SET consumed_at = COALESCE(consumed_at, NOW())
       WHERE id = $1 OR (user_id = $2 AND purpose = $3 AND consumed_at IS NULL)`,
      [tokenId, userId, purpose],
    );
  }

  async insertRefreshToken(
    conn: DbClient,
    data: {
      id: string;
      userId: string;
      familyId: string;
      tokenHash: string;
      expiresAt: Date;
      userAgent: string | null;
      ipAddress: string | null;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at, user_agent, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        data.id,
        data.userId,
        data.familyId,
        data.tokenHash,
        data.expiresAt,
        data.userAgent,
        data.ipAddress,
      ],
    );
  }

  async findRefreshTokenForUpdate(conn: DbClient, tokenHash: string): Promise<RefreshTokenRow | null> {
    const { rows } = await conn.query<RefreshTokenRow>(
      `SELECT id, user_id, family_id, token_hash, expires_at, revoked_at, replaced_by, user_agent, ip_address, created_at
       FROM refresh_tokens
       WHERE token_hash = $1
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }

  async revokeAndReplaceToken(conn: DbClient, tokenId: string, replacedById: string): Promise<void> {
    await conn.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW(), replaced_by = $1
       WHERE id = $2`,
      [replacedById, tokenId],
    );
  }

  async revokeFamily(conn: DbClient, familyId: string): Promise<void> {
    await conn.query(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, NOW())
       WHERE family_id = $1`,
      [familyId],
    );
  }

  async revokeByTokenHash(tokenHash: string): Promise<void> {
    await pool.query(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, NOW())
       WHERE token_hash = $1`,
      [tokenHash],
    );
  }

  async revokeAllForUser(userId: string, conn: Queryable = pool): Promise<void> {
    await conn.query(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, NOW())
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId],
    );
  }

  async deleteUserById(userId: string): Promise<boolean> {
    const result = await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    return result.rowCount === 1;
  }
}

export const authRepository = new AuthRepository();
