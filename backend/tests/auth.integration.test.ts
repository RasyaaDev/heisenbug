import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { clearTestMailOutbox, getTestMailOutbox, setTestMailCapture } from '../src/modules/mail/mailer.js';
import { sha256Hex } from '../src/utils/crypto.js';

let server: http.Server;
let baseUrl = '';
const createdUserIds: string[] = [];

interface DbUserRow {
  id: string;
  password_hash: string;
  failed_login_attempts: number;
  locked_until: Date | null;
  last_login_at: Date | null;
}

interface DbTokenRow {
  id: string;
  family_id: string;
  revoked_at: Date | null;
  replaced_by: string | null;
}

interface CountRow {
  cnt: number;
}

function getCookiePair(res: Response, cookieName: string): { rawHeader: string | null; pair: string | null; value: string | null } {
  const cookies = res.headers.getSetCookie();
  const match = cookies.find((c) => c.startsWith(`${cookieName}=`));
  if (!match) return { rawHeader: null, pair: null, value: null };
  const pair = match.split(';')[0] ?? '';
  const value = pair.slice(cookieName.length + 1);
  return { rawHeader: match, pair, value };
}

async function jsonRequest<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    cookie?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<{ status: number; headers: Headers; data: T; rawCookie: { rawHeader: string | null; pair: string | null; value: string | null } }> {
  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.cookie ? { Cookie: options.cookie } : {}),
    ...(options.headers ?? {}),
  };

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  const data = (text ? JSON.parse(text) : {}) as T;
  return {
    status: res.status,
    headers: res.headers,
    data,
    rawCookie: getCookiePair(res, 'hb_refresh_token'),
  };
}

before(async () => {
  setTestMailCapture(true);
  clearTestMailOutbox();
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Expected numeric port on test server');
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  setTestMailCapture(false);
  clearTestMailOutbox();
  if (createdUserIds.length > 0) {
    await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
  }
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await pool.end();
});

test('health, readiness, and security headers are enforced', async () => {
  const health = await jsonRequest('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');
  assert.equal(health.headers.get('x-powered-by'), null);
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.match(health.headers.get('content-security-policy') ?? '', /default-src 'none'/);

  const ready = await jsonRequest('/health/ready');
  assert.equal(ready.status, 200);
  assert.equal(ready.data.status, 'ready');
  assert.equal(ready.data.db, 'connected');
});

test('OpenAPI 3.1 spec and Scalar UI docs are served with scoped CSP', async () => {
  const specRes = await jsonRequest<{
    openapi: string;
    paths: Record<string, unknown>;
  }>('/docs/openapi.json');

  assert.equal(specRes.status, 200);
  assert.equal(specRes.data.openapi, '3.1.0');
  assert.match(specRes.headers.get('content-security-policy') ?? '', /default-src 'none'/);
  assert.ok('/api/v1/auth/register' in specRes.data.paths);
  assert.ok('/api/v1/auth/login' in specRes.data.paths);
  assert.ok('/api/v1/auth/providers' in specRes.data.paths);
  assert.ok('/api/v1/auth/verify-email' in specRes.data.paths);
  assert.ok('/api/v1/auth/resend-verification' in specRes.data.paths);
  assert.ok('/api/v1/auth/forgot-password' in specRes.data.paths);
  assert.ok('/api/v1/auth/reset-password/validate' in specRes.data.paths);
  assert.ok('/api/v1/auth/reset-password' in specRes.data.paths);
  assert.ok('/api/v1/auth/google' in specRes.data.paths);
  assert.ok('/api/v1/auth/google/callback' in specRes.data.paths);
  assert.ok('/api/v1/auth/refresh' in specRes.data.paths);
  assert.ok('/api/v1/auth/logout' in specRes.data.paths);
  assert.ok('/api/v1/auth/me' in specRes.data.paths);

  const docsRes = await fetch(`${baseUrl}/docs`);
  const docsHtml = await docsRes.text();
  assert.equal(docsRes.status, 200);
  assert.match(docsRes.headers.get('content-type') ?? '', /text\/html/);
  assert.match(docsRes.headers.get('content-security-policy') ?? '', /cdn\.jsdelivr\.net/);
  assert.match(docsHtml, /\/docs\/openapi\.json/);
});

test('register, duplicate checks, validation, login, protected /me, refresh rotation & reuse detection, logout, and delete', async () => {
  const suffix = randomUUID().slice(0, 8);
  const nama = 'Nadia Putri';
  const usn = `nadia_${suffix}`;
  const email = `test-${suffix}@example.test`;
  const pw = 'Rahasia123';

  const regRes = await jsonRequest<{
    user: Record<string, unknown>;
    access_token: string;
    token_type: string;
    expires_in: number;
  }>('/api/v1/auth/register', {
    method: 'POST',
    body: { nama, usn, email, pw },
  });

  assert.equal(regRes.status, 201);
  assert.ok(regRes.headers.get('ratelimit-policy'));
  assert.equal(regRes.data.token_type, 'Bearer');
  assert.ok(typeof regRes.data.access_token === 'string' && regRes.data.access_token.length > 20);
  assert.equal(regRes.data.user.nama, nama);
  assert.equal(regRes.data.user.usn, usn);
  assert.equal(regRes.data.user.email, email);
  assert.equal('password_hash' in regRes.data.user, false);
  assert.equal('failed_login_attempts' in regRes.data.user, false);
  assert.equal('locked_until' in regRes.data.user, false);

  const userId = regRes.data.user.id as string;
  createdUserIds.push(userId);

  assert.ok(regRes.rawCookie.rawHeader?.includes('HttpOnly'));
  assert.ok(regRes.rawCookie.rawHeader?.includes('Path=/api/v1/auth'));
  assert.ok(regRes.rawCookie.pair && regRes.rawCookie.value);

  const { rows: dbUsers } = await pool.query<DbUserRow>(
    'SELECT id, password_hash, failed_login_attempts, locked_until, last_login_at FROM users WHERE id = $1',
    [userId],
  );
  assert.equal(dbUsers.length, 1);
  assert.ok(dbUsers[0]?.password_hash.startsWith('$argon2id$v=19$'));
  assert.notEqual(dbUsers[0]?.password_hash, pw);

  const dupEmail = await jsonRequest('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Other', usn: `other_${suffix}`, email, pw },
  });
  assert.equal(dupEmail.status, 409);

  const dupUsn = await jsonRequest('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Other', usn, email: `other-${suffix}@example.test`, pw },
  });
  assert.equal(dupUsn.status, 409);

  const weakPw = await jsonRequest('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Weak', usn: `weak_${suffix}`, email: `weak-${suffix}@example.test`, pw: 'abcdefgh' },
  });
  assert.equal(weakPw.status, 400);

  const badEmail = await jsonRequest('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Bad', usn: `bad_${suffix}`, email: 'not-an-email', pw },
  });
  assert.equal(badEmail.status, 400);

  const massAssign = await jsonRequest('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Attacker', usn: `atk_${suffix}`, email: `atk-${suffix}@example.test`, pw, role: 'admin' },
  });
  assert.equal(massAssign.status, 400);

  const loginEmail = await jsonRequest<{ access_token: string; user: Record<string, unknown> }>(
    '/api/v1/auth/login',
    { method: 'POST', body: { email, pw } },
  );
  assert.equal(loginEmail.status, 200);
  assert.ok(loginEmail.data.user.last_login_at);

  const loginUsn = await jsonRequest<{ access_token: string; user: Record<string, unknown> }>(
    '/api/v1/auth/login',
    { method: 'POST', body: { identifier: usn, pw } },
  );
  assert.equal(loginUsn.status, 200);
  assert.ok(loginUsn.rawCookie.pair && loginUsn.rawCookie.value);

  const wrongPw = await jsonRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: usn, pw: 'WrongPass999' },
  });
  assert.equal(wrongPw.status, 401);

  const unauthMe = await jsonRequest('/api/v1/auth/me');
  assert.equal(unauthMe.status, 401);

  const authMe = await jsonRequest<{ user: Record<string, unknown> }>('/api/v1/auth/me', {
    token: loginUsn.data.access_token,
  });
  assert.equal(authMe.status, 200);
  assert.equal(authMe.data.user.usn, usn);

  const aliasMe = await jsonRequest<{ user: Record<string, unknown> }>('/api/v1/me', {
    token: loginUsn.data.access_token,
  });
  assert.equal(aliasMe.status, 200);
  assert.equal(aliasMe.data.user.id, userId);

  const csrfBlocked = await jsonRequest('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: loginUsn.rawCookie.pair,
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(csrfBlocked.status, 403);

  const oldCookiePair = loginUsn.rawCookie.pair;
  const oldTokenHash = sha256Hex(loginUsn.rawCookie.value);

  const refreshed = await jsonRequest<{ access_token: string }>('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: oldCookiePair,
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.data.access_token);
  assert.ok(refreshed.rawCookie.pair && refreshed.rawCookie.value);
  assert.notEqual(refreshed.rawCookie.pair, oldCookiePair);

  const { rows: oldRows } = await pool.query<DbTokenRow>(
    'SELECT id, family_id, revoked_at, replaced_by FROM refresh_tokens WHERE token_hash = $1',
    [oldTokenHash],
  );
  assert.ok(oldRows[0]?.revoked_at);
  assert.ok(oldRows[0]?.replaced_by);

  const replayOld = await jsonRequest('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: oldCookiePair,
  });
  assert.equal(replayOld.status, 401);

  const replayNewAfterTheft = await jsonRequest('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: refreshed.rawCookie.pair,
  });
  assert.equal(replayNewAfterTheft.status, 401);

  const freshLogin = await jsonRequest<{ access_token: string }>('/api/v1/auth/login', {
    method: 'POST',
    body: { usn, pw },
  });
  assert.equal(freshLogin.status, 200);
  assert.ok(freshLogin.rawCookie.pair);

  const logoutRes = await jsonRequest<{ logged_out: boolean }>('/api/v1/auth/logout', {
    method: 'POST',
    cookie: freshLogin.rawCookie.pair,
  });
  assert.equal(logoutRes.status, 200);
  assert.equal(logoutRes.data.logged_out, true);
  assert.equal(logoutRes.rawCookie.value, '');

  const refreshAfterLogout = await jsonRequest('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: freshLogin.rawCookie.pair,
  });
  assert.equal(refreshAfterLogout.status, 401);

  const secondLogin = await jsonRequest<{ access_token: string }>('/api/v1/auth/login', {
    method: 'POST',
    body: { usn, pw },
  });
  assert.equal(secondLogin.status, 200);

  const logoutAllRes = await jsonRequest<{ logged_out: boolean }>('/api/v1/auth/logout-all', {
    method: 'POST',
    token: secondLogin.data.access_token,
  });
  assert.equal(logoutAllRes.status, 200);
  assert.equal(logoutAllRes.data.logged_out, true);

  const deleteRes = await jsonRequest<{ deleted: boolean }>('/api/v1/auth/me', {
    method: 'DELETE',
    token: secondLogin.data.access_token,
    body: { confirm: true },
  });
  assert.equal(deleteRes.status, 200);
  assert.equal(deleteRes.data.deleted, true);

  const { rows: remaining } = await pool.query<CountRow>(
    'SELECT COUNT(*)::int AS cnt FROM users WHERE id = $1',
    [userId],
  );
  assert.equal(remaining[0]?.cnt, 0);
});

test('account locks for 15 minutes after 5 consecutive failed login attempts', async () => {
  const suffix = randomUUID().slice(0, 8);
  const usn = `lock_${suffix}`;
  const email = `lock-${suffix}@example.test`;
  const pw = 'LockTest123';

  const reg = await jsonRequest<{ user: { id: string } }>('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Lock User', usn, email, pw },
  });
  assert.equal(reg.status, 201);
  createdUserIds.push(reg.data.user.id);

  for (let i = 0; i < 5; i++) {
    const failRes = await jsonRequest('/api/v1/auth/login', {
      method: 'POST',
      body: { identifier: usn, pw: 'WrongPassword1' },
    });
    assert.equal(failRes.status, 401);
  }

  const lockedAttempt = await jsonRequest<{ code: string }>('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: usn, pw },
  });
  assert.equal(lockedAttempt.status, 429);
  assert.equal(lockedAttempt.data.code, 'ACCOUNT_LOCKED');
});

test('email verification, resend cooldown, anti-enumeration, and single-use replay rejection', async () => {
  clearTestMailOutbox();
  const suffix = randomUUID().slice(0, 8);
  const usn = `verif_${suffix}`;
  const email = `verif-${suffix}@example.test`;
  const pw = 'VerifPass123';

  const reg = await jsonRequest<{ user: { id: string; email_verified: boolean } }>(
    '/api/v1/auth/register',
    { method: 'POST', body: { nama: 'Verif User', usn, email, pw } },
  );
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.email_verified, false);
  createdUserIds.push(reg.data.user.id);

  const initialEmails = getTestMailOutbox().filter(
    (m) => m.to === email && m.meta?.kind === 'email_verification',
  );
  assert.equal(initialEmails.length, 1);
  const firstToken = initialEmails[0]!.meta!.token;

  const immediateResend = await jsonRequest<{ sent: boolean; cooldown_seconds: number }>(
    '/api/v1/auth/resend-verification',
    { method: 'POST', body: { email } },
  );
  assert.equal(immediateResend.status, 200);
  assert.equal(immediateResend.data.sent, true);
  assert.equal(
    getTestMailOutbox().filter((m) => m.to === email && m.meta?.kind === 'email_verification').length,
    1,
  );

  const unknownResend = await jsonRequest<{ sent: boolean }>(
    '/api/v1/auth/resend-verification',
    { method: 'POST', body: { email: `missing-${suffix}@example.test` } },
  );
  assert.equal(unknownResend.status, 200);
  assert.equal(unknownResend.data.sent, true);

  await pool.query(
    `UPDATE auth_tokens SET created_at = NOW() - INTERVAL '2 minutes' WHERE user_id = $1 AND purpose = 'email_verification'`,
    [reg.data.user.id],
  );

  const resendAfterCooldown = await jsonRequest<{ sent: boolean }>(
    '/api/v1/auth/resend-verification',
    { method: 'POST', body: { email } },
  );
  assert.equal(resendAfterCooldown.status, 200);

  const allVerifyEmails = getTestMailOutbox().filter(
    (m) => m.to === email && m.meta?.kind === 'email_verification',
  );
  assert.equal(allVerifyEmails.length, 2);
  const secondToken = allVerifyEmails[1]!.meta!.token;

  const staleVerify = await jsonRequest<{ code: string }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { token: firstToken },
  });
  assert.equal(staleVerify.status, 400);
  assert.equal(staleVerify.data.code, 'INVALID_OR_EXPIRED_TOKEN');

  const verifyOk = await jsonRequest<{
    verified: boolean;
    user: { email_verified: boolean; email_verified_at: string | null };
    access_token: string;
  }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { token: secondToken },
  });
  assert.equal(verifyOk.status, 200);
  assert.equal(verifyOk.data.verified, true);
  assert.equal(verifyOk.data.user.email_verified, true);
  assert.ok(verifyOk.data.user.email_verified_at);
  assert.ok(verifyOk.data.access_token.length > 20);

  const replayVerify = await jsonRequest<{ code: string }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { token: secondToken },
  });
  assert.equal(replayVerify.status, 400);
  assert.equal(replayVerify.data.code, 'INVALID_OR_EXPIRED_TOKEN');
});

test('forgot password, token validation, password reset revokes all active sessions, and replay is rejected', async () => {
  clearTestMailOutbox();
  const suffix = randomUUID().slice(0, 8);
  const usn = `reset_${suffix}`;
  const email = `reset-${suffix}@example.test`;
  const oldPw = 'OldPass123';
  const newPw = 'NewPass456';

  const reg = await jsonRequest<{ user: { id: string } }>('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'Reset User', usn, email, pw: oldPw },
  });
  assert.equal(reg.status, 201);
  createdUserIds.push(reg.data.user.id);
  const preResetRefreshCookie = reg.rawCookie.pair;
  assert.ok(preResetRefreshCookie);

  const unknownForgot = await jsonRequest<{ accepted: boolean }>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email: `nobody-${suffix}@example.test` },
  });
  assert.equal(unknownForgot.status, 200);
  assert.equal(unknownForgot.data.accepted, true);
  assert.equal(
    getTestMailOutbox().filter((m) => m.meta?.kind === 'password_reset').length,
    0,
  );

  const forgotRes = await jsonRequest<{ accepted: boolean; cooldown_seconds: number }>(
    '/api/v1/auth/forgot-password',
    { method: 'POST', body: { email } },
  );
  assert.equal(forgotRes.status, 200);
  assert.equal(forgotRes.data.accepted, true);
  assert.ok(forgotRes.data.cooldown_seconds >= 10);

  const resetEmails = getTestMailOutbox().filter(
    (m) => m.to === email && m.meta?.kind === 'password_reset',
  );
  assert.equal(resetEmails.length, 1);
  const resetToken = resetEmails[0]!.meta!.token;

  const duplicateForgot = await jsonRequest<{ accepted: boolean }>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
  assert.equal(duplicateForgot.status, 200);
  assert.equal(
    getTestMailOutbox().filter((m) => m.to === email && m.meta?.kind === 'password_reset').length,
    1,
  );

  const validCheck = await jsonRequest<{ valid: boolean }>('/api/v1/auth/reset-password/validate', {
    method: 'POST',
    body: { token: resetToken },
  });
  assert.equal(validCheck.status, 200);
  assert.equal(validCheck.data.valid, true);

  const bogusCheck = await jsonRequest<{ valid: boolean }>('/api/v1/auth/reset-password/validate', {
    method: 'POST',
    body: { token: 'A'.repeat(48) },
  });
  assert.equal(bogusCheck.status, 200);
  assert.equal(bogusCheck.data.valid, false);

  const weakReset = await jsonRequest('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, pw: 'weakonly' },
  });
  assert.equal(weakReset.status, 400);

  const resetOk = await jsonRequest<{ reset: boolean }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, pw: newPw },
  });
  assert.equal(resetOk.status, 200);
  assert.equal(resetOk.data.reset, true);

  const oldSessionRefresh = await jsonRequest('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: preResetRefreshCookie,
  });
  assert.equal(oldSessionRefresh.status, 401);

  const replayReset = await jsonRequest<{ code: string }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, pw: 'AnotherPass789' },
  });
  assert.equal(replayReset.status, 400);
  assert.equal(replayReset.data.code, 'INVALID_OR_EXPIRED_TOKEN');

  const oldLogin = await jsonRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: email, pw: oldPw },
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await jsonRequest<{ user: { email_verified: boolean } }>('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: email, pw: newPw },
  });
  assert.equal(newLogin.status, 200);
  assert.equal(newLogin.data.user.email_verified, true);
});

test('auth providers endpoint, Google OAuth safe fallback, and Google profile account creation/linking', async () => {
  const providersRes = await jsonRequest<{
    providers: { google: boolean; email_verification_required: boolean; resend_cooldown_seconds: number };
  }>('/api/v1/auth/providers');
  assert.equal(providersRes.status, 200);
  assert.equal(typeof providersRes.data.providers.google, 'boolean');
  assert.equal(typeof providersRes.data.providers.email_verification_required, 'boolean');

  if (!providersRes.data.providers.google) {
    const jsonStart = await jsonRequest<{ code: string }>('/api/v1/auth/google?mode=login', {
      headers: { Accept: 'application/json' },
    });
    assert.equal(jsonStart.status, 503);
    assert.equal(jsonStart.data.code, 'GOOGLE_OAUTH_NOT_CONFIGURED');

    const htmlStart = await fetch(`${baseUrl}/api/v1/auth/google?mode=signup`, {
      headers: { Accept: 'text/html' },
      redirect: 'manual',
    });
    assert.equal(htmlStart.status, 302);
    assert.match(htmlStart.headers.get('location') ?? '', /\/signup\?oauth_error=google_not_configured$/);
  }

  const suffix = randomUUID().slice(0, 8);
  const googleEmail = `google-${suffix}@example.test`;
  const googleSub = `google-sub-${suffix}`;

  const firstSession = await authService.authenticateGoogleProfile(
    { sub: googleSub, email: googleEmail, nama: 'Google User', mode: 'signup' },
    { userAgent: 'test-agent', ipAddress: '127.0.0.1' },
  );
  createdUserIds.push(firstSession.user.id);
  assert.equal(firstSession.user.email, googleEmail);
  assert.equal(firstSession.user.email_verified, true);
  assert.deepEqual(firstSession.user.auth_providers, ['google']);

  const passwordAttempt = await jsonRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: googleEmail, pw: 'AnyPassword123' },
  });
  assert.equal(passwordAttempt.status, 401);

  const secondSession = await authService.authenticateGoogleProfile(
    { sub: googleSub, email: googleEmail, nama: 'Google User', mode: 'login' },
    { userAgent: 'test-agent', ipAddress: '127.0.0.1' },
  );
  assert.equal(secondSession.user.id, firstSession.user.id);
});

test('6-digit OTP email verification, password reset by OTP, and brute-force attempt limit', async () => {
  clearTestMailOutbox();
  const suffix = randomUUID().slice(0, 8);
  const email = `otp-${suffix}@example.test`;
  const usn = `otp_${suffix}`;
  const oldPw = 'OtpInitial123';
  const newPw = 'OtpUpdated456';

  const regRes = await jsonRequest<{ user: { id: string } }>('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'OTP Tester', usn, email, pw: oldPw },
  });
  assert.equal(regRes.status, 201);
  createdUserIds.push(regRes.data.user.id);

  const verifyMail = getTestMailOutbox().find(
    (m) => m.to === email && m.meta?.kind === 'email_verification',
  );
  assert.ok(verifyMail?.meta?.otpCode);
  const verifyOtp = verifyMail.meta.otpCode;
  assert.match(verifyOtp, /^\d{6}$/);
  assert.ok(verifyMail.text.includes(verifyOtp));

  const wrongOtp = verifyOtp === '000000' ? '111111' : '000000';
  const badVerify = await jsonRequest<{ code: string }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { email, code: wrongOtp },
  });
  assert.equal(badVerify.status, 400);
  assert.equal(badVerify.data.code, 'INVALID_OR_EXPIRED_OTP');

  const okVerify = await jsonRequest<{ verified: boolean; user: { email_verified: boolean }; access_token: string }>(
    '/api/v1/auth/verify-email',
    {
      method: 'POST',
      body: { email, code: verifyOtp },
    },
  );
  assert.equal(okVerify.status, 200);
  assert.equal(okVerify.data.verified, true);
  assert.equal(okVerify.data.user.email_verified, true);
  assert.ok(okVerify.data.access_token.length > 20);

  const replayVerify = await jsonRequest<{ code: string }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { email, code: verifyOtp },
  });
  assert.equal(replayVerify.status, 400);

  clearTestMailOutbox();
  const forgotRes = await jsonRequest<{ accepted: boolean }>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
  assert.equal(forgotRes.status, 200);
  assert.equal(forgotRes.data.accepted, true);

  const resetMail = getTestMailOutbox().find(
    (m) => m.to === email && m.meta?.kind === 'password_reset',
  );
  assert.ok(resetMail?.meta?.otpCode);
  const resetOtp = resetMail.meta.otpCode;
  assert.match(resetOtp, /^\d{6}$/);
  assert.ok(resetMail.text.includes(resetOtp));

  const validateBad = await jsonRequest<{ valid: boolean }>('/api/v1/auth/reset-password/validate', {
    method: 'POST',
    body: { email, code: resetOtp === '999999' ? '888888' : '999999' },
  });
  assert.equal(validateBad.status, 200);
  assert.equal(validateBad.data.valid, false);

  const validateOk = await jsonRequest<{ valid: boolean }>('/api/v1/auth/reset-password/validate', {
    method: 'POST',
    body: { email, code: resetOtp },
  });
  assert.equal(validateOk.status, 200);
  assert.equal(validateOk.data.valid, true);

  const resetOk = await jsonRequest<{ reset: boolean }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { email, code: resetOtp, pw: newPw },
  });
  assert.equal(resetOk.status, 200);
  assert.equal(resetOk.data.reset, true);

  await assert.rejects(
    () =>
      authService.login(
        { identifier: email, password: oldPw },
        { userAgent: 'test-agent', ipAddress: '127.0.0.1' },
      ),
    /belum cocok/i,
  );

  const loginNewSession = await authService.login(
    { identifier: email, password: newPw },
    { userAgent: 'test-agent', ipAddress: '127.0.0.1' },
  );
  assert.equal(loginNewSession.user.email, email);
  assert.ok(loginNewSession.access_token.length > 20);

  const suffix2 = randomUUID().slice(0, 8);
  const email2 = `otp-lock-${suffix2}@example.test`;
  clearTestMailOutbox();
  const reg2 = await jsonRequest<{ user: { id: string } }>('/api/v1/auth/register', {
    method: 'POST',
    body: { nama: 'OTP Lockout', usn: `otplock_${suffix2}`, email: email2, pw: oldPw },
  });
  assert.equal(reg2.status, 201);
  createdUserIds.push(reg2.data.user.id);

  const mail2 = getTestMailOutbox().find(
    (m) => m.to === email2 && m.meta?.kind === 'email_verification',
  );
  assert.ok(mail2?.meta?.otpCode);
  const realOtp2 = mail2.meta.otpCode;
  const badOtp2 = realOtp2 === '123456' ? '654321' : '123456';

  for (let i = 0; i < 5; i += 1) {
    const attempt = await jsonRequest<{ code: string }>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: { email: email2, code: badOtp2 },
    });
    assert.equal(attempt.status, 400);
    if (i === 4) {
      assert.equal(attempt.data.code, 'OTP_MAX_ATTEMPTS');
    }
  }

  const afterLockout = await jsonRequest<{ code: string }>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: { email: email2, code: realOtp2 },
  });
  assert.equal(afterLockout.status, 400);
});
