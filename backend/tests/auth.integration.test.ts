import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { after, before, test } from 'node:test';
import type { RowDataPacket } from 'mysql2/promise';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { sha256Hex } from '../src/utils/crypto.js';

let server: http.Server;
let baseUrl = '';
const createdUserIds: string[] = [];

interface DbUserRow extends RowDataPacket {
  id: string;
  password_hash: string;
  failed_login_attempts: number;
  locked_until: Date | null;
  last_login_at: Date | null;
}

interface DbTokenRow extends RowDataPacket {
  id: string;
  family_id: string;
  revoked_at: Date | null;
  replaced_by: string | null;
}

interface CountRow extends RowDataPacket {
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
  if (createdUserIds.length > 0) {
    const placeholders = createdUserIds.map(() => '?').join(',');
    await pool.execute(`DELETE FROM users WHERE id IN (${placeholders})`, createdUserIds);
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

  const [dbUsers] = await pool.execute<DbUserRow[]>(
    'SELECT id, password_hash, failed_login_attempts, locked_until, last_login_at FROM users WHERE id = ?',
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

  const [oldRows] = await pool.execute<DbTokenRow[]>(
    'SELECT id, family_id, revoked_at, replaced_by FROM refresh_tokens WHERE token_hash = ?',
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

  const [remaining] = await pool.execute<CountRow[]>(
    'SELECT COUNT(*) AS cnt FROM users WHERE id = ?',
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
