import { timingSafeEqual } from 'node:crypto';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env.js';
import {
  generateOpaqueToken,
  sha256Base64Url,
  signPayloadCookie,
  verifyPayloadCookie,
} from '../../utils/crypto.js';
import { ServiceUnavailableError, UnauthorizedError } from '../../utils/errors.js';

export const OAUTH_STATE_COOKIE_NAME = 'hb_google_oauth';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const ALLOWED_GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export type GoogleAuthMode = 'login' | 'signup';

interface GoogleStateCookiePayload {
  state: string;
  nonce: string;
  codeVerifier: string;
  mode: GoogleAuthMode;
  exp: number;
}

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  nama: string;
  mode: GoogleAuthMode;
}

let cachedClient: OAuth2Client | null = null;

function getOAuthClient(): OAuth2Client {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new ServiceUnavailableError(
      'Masuk dengan Google belum dikonfigurasi di server. Gunakan email dan kata sandi dulu ya.',
      'GOOGLE_OAUTH_NOT_CONFIGURED',
    );
  }
  if (!cachedClient) {
    cachedClient = new OAuth2Client({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      redirectUri: env.GOOGLE_REDIRECT_URI,
    });
  }
  return cachedClient;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function createGoogleAuthorizationFlow(mode: GoogleAuthMode): {
  authorizationUrl: string;
  signedStateCookie: string;
} {
  const client = getOAuthClient();
  const state = generateOpaqueToken(32);
  const nonce = generateOpaqueToken(32);
  const codeVerifier = generateOpaqueToken(48);
  const codeChallenge = sha256Base64Url(codeVerifier);

  const payload: GoogleStateCookiePayload = {
    state,
    nonce,
    codeVerifier,
    mode,
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };

  const authorizationUrl = client.generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    state,
    nonce,
    code_challenge_method: CodeChallengeMethod.S256,
    code_challenge: codeChallenge,
    prompt: 'select_account',
  });

  const signedStateCookie = signPayloadCookie(
    payload as unknown as Record<string, unknown>,
    env.JWT_ACCESS_SECRET,
  );

  return { authorizationUrl, signedStateCookie };
}

export function readGoogleStateCookie(rawCookie: string | undefined): GoogleStateCookiePayload | null {
  const parsed = verifyPayloadCookie<GoogleStateCookiePayload>(rawCookie, env.JWT_ACCESS_SECRET);
  if (
    !parsed ||
    typeof parsed.state !== 'string' ||
    typeof parsed.nonce !== 'string' ||
    typeof parsed.codeVerifier !== 'string' ||
    (parsed.mode !== 'login' && parsed.mode !== 'signup') ||
    typeof parsed.exp !== 'number' ||
    parsed.exp <= Date.now()
  ) {
    return null;
  }
  return parsed;
}

export async function verifyGoogleCallback(params: {
  code: string;
  state: string;
  rawStateCookie: string | undefined;
}): Promise<VerifiedGoogleProfile> {
  const client = getOAuthClient();
  const cookiePayload = readGoogleStateCookie(params.rawStateCookie);
  if (!cookiePayload || !constantTimeEquals(params.state, cookiePayload.state)) {
    throw new UnauthorizedError(
      'Sesi otorisasi Google tidak valid atau sudah kedaluwarsa. Coba lagi ya.',
      'GOOGLE_OAUTH_INVALID_STATE',
    );
  }

  let idToken: string | undefined;
  try {
    const tokenRes = await client.getToken({
      code: params.code,
      codeVerifier: cookiePayload.codeVerifier,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
    });
    idToken = tokenRes.tokens.id_token ?? undefined;
  } catch {
    throw new UnauthorizedError(
      'Gagal menukar kode otorisasi Google. Silakan coba masuk lagi.',
      'GOOGLE_OAUTH_EXCHANGE_FAILED',
    );
  }

  if (!idToken) {
    throw new UnauthorizedError(
      'Google tidak mengembalikan token identitas yang valid.',
      'GOOGLE_OAUTH_MISSING_ID_TOKEN',
    );
  }

  let ticketPayload:
    | {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        given_name?: string;
        nonce?: string;
        iss?: string;
      }
    | undefined;

  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    ticketPayload = ticket.getPayload();
  } catch {
    throw new UnauthorizedError(
      'Token identitas Google tidak dapat diverifikasi.',
      'GOOGLE_OAUTH_INVALID_TOKEN',
    );
  }

  if (
    !ticketPayload?.sub ||
    !ticketPayload.email ||
    !ticketPayload.iss ||
    !ALLOWED_GOOGLE_ISSUERS.has(ticketPayload.iss) ||
    !ticketPayload.nonce ||
    !constantTimeEquals(ticketPayload.nonce, cookiePayload.nonce)
  ) {
    throw new UnauthorizedError(
      'Klaim keamanan akun Google tidak cocok. Coba ulangi proses masuk.',
      'GOOGLE_OAUTH_INVALID_CLAIMS',
    );
  }

  if (ticketPayload.email_verified !== true) {
    throw new UnauthorizedError(
      'Alamat email di akun Google-mu belum terverifikasi.',
      'GOOGLE_EMAIL_NOT_VERIFIED',
    );
  }

  const normalizedEmail = ticketPayload.email.trim().toLowerCase();
  const rawName = (ticketPayload.name ?? ticketPayload.given_name ?? normalizedEmail.split('@')[0] ?? 'Pengguna Uwind').trim();
  const safeNama = rawName.length >= 2 ? rawName.slice(0, 100) : 'Pengguna Uwind';

  return {
    sub: ticketPayload.sub,
    email: normalizedEmail,
    nama: safeNama,
    mode: cookiePayload.mode,
  };
}

export function deriveUsernameForGoogle(email: string, nama: string, suffix?: string): string {
  const emailLocal = email.trim().toLowerCase().split('@')[0] ?? '';
  const source = emailLocal || nama.trim().toLowerCase();
  let base = source
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .replace(/[._-]{2,}/g, '_');

  if (base.length < 3) {
    const fallback = nama.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
    base = `uwind_${fallback || 'user'}`;
  }

  const cleanSuffix = suffix ? suffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) : '';
  if (cleanSuffix) {
    const maxBase = 30 - cleanSuffix.length - 1;
    return `${base.slice(0, maxBase)}_${cleanSuffix}`;
  }
  return base.slice(0, 30);
}
