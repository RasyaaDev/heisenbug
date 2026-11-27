import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db/pool.js';
import { toMysqlDateTime } from '../../utils/dates.js';
import type { RefreshTokenRow, UserRow } from './auth.mapper.js';

type Queryable = typeof pool | PoolConnection;

interface UserRowPacket extends RowDataPacket, UserRow {}
interface RefreshTokenPacket extends RowDataPacket, RefreshTokenRow {}
interface ExistingIdentityPacket extends RowDataPacket {
  email: string;
  usn: string;
}

export class AuthRepository {
  async findByEmailOrUsn(identifier: string, conn: Queryable = pool): Promise<UserRow | null> {
    const [rows] = await conn.execute<UserRowPacket[]>(
      `SELECT id, nama, usn, email, password_hash, timezone, role, nudges_enabled,
              failed_login_attempts, locked_until, last_login_at, created_at, updated_at
       FROM users
       WHERE email = ? OR usn = ?
       LIMIT 1`,
      [identifier, identifier],
    );
    return rows[0] ?? null;
  }

  async findById(userId: string, conn: Queryable = pool): Promise<UserRow | null> {
    const [rows] = await conn.execute<UserRowPacket[]>(
      `SELECT id, nama, usn, email, password_hash, timezone, role, nudges_enabled,
              failed_login_attempts, locked_until, last_login_at, created_at, updated_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async findConflicts(email: string, usn: string, conn: Queryable = pool): Promise<ExistingIdentityPacket[]> {
    const [rows] = await conn.execute<ExistingIdentityPacket[]>(
      'SELECT email, usn FROM users WHERE email = ? OR usn = ? LIMIT 2',
      [email, usn],
    );
    return rows;
  }

  async insertUser(
    conn: PoolConnection,
    data: { id: string; nama: string; usn: string; email: string; passwordHash: string; timezone: string },
  ): Promise<void> {
    await conn.execute(
      `INSERT INTO users (id, nama, usn, email, password_hash, timezone)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [data.id, data.nama, data.usn, data.email, data.passwordHash, data.timezone],
    );
  }

  async recordLoginFailure(userId: string, maxAttempts = 5, lockMinutes = 15): Promise<void> {
    await pool.execute(
      `UPDATE users
       SET
         failed_login_attempts = IF(locked_until IS NOT NULL AND locked_until <= UTC_TIMESTAMP(3), 1, failed_login_attempts + 1),
         locked_until = IF(
           failed_login_attempts >= ?,
           DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? MINUTE),
           NULL
         )
       WHERE id = ?`,
      [maxAttempts, lockMinutes, userId],
    );
  }

  async recordLoginSuccess(userId: string, conn: Queryable = pool): Promise<void> {
    await conn.execute(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP(3)
       WHERE id = ?`,
      [userId],
    );
  }

  async insertRefreshToken(
    conn: PoolConnection,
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
    await conn.execute(
      `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at, user_agent, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.userId,
        data.familyId,
        data.tokenHash,
        toMysqlDateTime(data.expiresAt),
        data.userAgent,
        data.ipAddress,
      ],
    );
  }

  async findRefreshTokenForUpdate(conn: PoolConnection, tokenHash: string): Promise<RefreshTokenRow | null> {
    const [rows] = await conn.execute<RefreshTokenPacket[]>(
      `SELECT id, user_id, family_id, token_hash, expires_at, revoked_at, replaced_by, user_agent, ip_address, created_at
       FROM refresh_tokens
       WHERE token_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }

  async revokeAndReplaceToken(conn: PoolConnection, tokenId: string, replacedById: string): Promise<void> {
    await conn.execute(
      `UPDATE refresh_tokens
       SET revoked_at = UTC_TIMESTAMP(3), replaced_by = ?
       WHERE id = ?`,
      [replacedById, tokenId],
    );
  }

  async revokeFamily(conn: PoolConnection, familyId: string): Promise<void> {
    await conn.execute(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(3))
       WHERE family_id = ?`,
      [familyId],
    );
  }

  async revokeByTokenHash(tokenHash: string): Promise<void> {
    await pool.execute(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(3))
       WHERE token_hash = ?`,
      [tokenHash],
    );
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await pool.execute(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(3))
       WHERE user_id = ? AND revoked_at IS NULL`,
      [userId],
    );
  }

  async deleteUserById(userId: string): Promise<boolean> {
    const [result] = await pool.execute<ResultSetHeader>('DELETE FROM users WHERE id = ?', [userId]);
    return result.affectedRows === 1;
  }
}

export const authRepository = new AuthRepository();
