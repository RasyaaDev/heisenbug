import { pool, type DbClient, type Queryable } from '../../db/pool.js';
import type { RefreshTokenRow, UserRow } from './auth.mapper.js';

export class AuthRepository {
  async findByEmailOrUsn(identifier: string, conn: Queryable = pool): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `SELECT id, nama, usn, email, password_hash, timezone, role, nudges_enabled,
              failed_login_attempts, locked_until, last_login_at, created_at, updated_at
       FROM users
       WHERE email = $1 OR usn = $2
       LIMIT 1`,
      [identifier, identifier],
    );
    return rows[0] ?? null;
  }

  async findById(userId: string, conn: Queryable = pool): Promise<UserRow | null> {
    const { rows } = await conn.query<UserRow>(
      `SELECT id, nama, usn, email, password_hash, timezone, role, nudges_enabled,
              failed_login_attempts, locked_until, last_login_at, created_at, updated_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId],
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

  async insertUser(
    conn: DbClient,
    data: { id: string; nama: string; usn: string; email: string; passwordHash: string; timezone: string },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO users (id, nama, usn, email, password_hash, timezone)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [data.id, data.nama, data.usn, data.email, data.passwordHash, data.timezone],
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

  async revokeAllForUser(userId: string): Promise<void> {
    await pool.query(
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
