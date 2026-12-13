import type { AccountRole } from '../../middleware/auth.js';
import { fromMysqlDateTime } from '../../utils/dates.js';

export type AuthTokenPurpose = 'email_verification' | 'password_reset';

export interface UserRow {
  id: string;
  nama: string;
  usn: string;
  email: string;
  password_hash: string | null;
  timezone: string;
  role: 'worker' | 'student' | 'hybrid' | null;
  account_role?: AccountRole | null;
  piko_nickname: string | null;
  personal_focus: string | null;
  avatar_id: string | null;
  nudges_enabled: number | boolean;
  failed_login_attempts: number;
  locked_until: Date | string | null;
  last_login_at: Date | string | null;
  email_verified_at: Date | string | null;
  google_sub: string | null;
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

export interface AuthTokenRow {
  id: string;
  user_id: string;
  purpose: AuthTokenPurpose;
  token_hash: string;
  otp_code_hash: string | null;
  otp_attempts: number;
  expires_at: Date | string;
  consumed_at: Date | string | null;
  created_at: Date | string;
}

export interface PublicUserDto {
  id: string;
  nama: string;
  usn: string;
  email: string;
  timezone: string;
  role: 'worker' | 'student' | 'hybrid' | null;
  account_role: AccountRole;
  piko_nickname: string | null;
  personal_focus: string | null;
  avatar_id: string | null;
  nudges_enabled: boolean;
  email_verified: boolean;
  email_verified_at: string | null;
  auth_providers: Array<'password' | 'google'>;
  last_login_at: string | null;
  created_at: string | null;
}

export function serializeUser(row: UserRow): PublicUserDto {
  const emailVerifiedAt = fromMysqlDateTime(row.email_verified_at);
  const providers: Array<'password' | 'google'> = [];
  if (row.password_hash) {
    providers.push('password');
  }
  if (row.google_sub) {
    providers.push('google');
  }

  return {
    id: row.id,
    nama: row.nama,
    usn: row.usn,
    email: row.email,
    timezone: row.timezone,
    role: row.role,
    account_role:
      row.account_role === 'psychologist' || row.account_role === 'superadmin'
        ? row.account_role
        : 'user',
    piko_nickname: row.piko_nickname ?? null,
    personal_focus: row.personal_focus ?? null,
    avatar_id: row.avatar_id ?? null,
    nudges_enabled: Boolean(row.nudges_enabled),
    email_verified: emailVerifiedAt !== null,
    email_verified_at: emailVerifiedAt,
    auth_providers: providers,
    last_login_at: fromMysqlDateTime(row.last_login_at),
    created_at: fromMysqlDateTime(row.created_at),
  };
}
