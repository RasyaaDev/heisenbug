import { fromMysqlDateTime } from '../../utils/dates.js';

export interface UserRow {
  id: string;
  nama: string;
  usn: string;
  email: string;
  password_hash: string;
  timezone: string;
  role: 'worker' | 'student' | null;
  nudges_enabled: number | boolean;
  failed_login_attempts: number;
  locked_until: Date | string | null;
  last_login_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface RefreshTokenRow {
  id: string;
  user_id: string;
  family_id: string;
  token_hash: string;
  expires_at: Date | string;
  revoked_at: Date | string | null;
  replaced_by: string | null;
  user_agent: string | null;
  ip_address: string | null;
  created_at: Date | string;
}

export interface PublicUserDto {
  id: string;
  nama: string;
  usn: string;
  email: string;
  timezone: string;
  role: 'worker' | 'student' | null;
  nudges_enabled: boolean;
  last_login_at: string | null;
  created_at: string | null;
}

export function serializeUser(row: UserRow): PublicUserDto {
  return {
    id: row.id,
    nama: row.nama,
    usn: row.usn,
    email: row.email,
    timezone: row.timezone,
    role: row.role,
    nudges_enabled: Boolean(row.nudges_enabled),
    last_login_at: fromMysqlDateTime(row.last_login_at),
    created_at: fromMysqlDateTime(row.created_at),
  };
}
