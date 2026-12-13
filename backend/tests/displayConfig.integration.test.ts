import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';
import { pool } from '../src/db/pool.js';
import { seedSuperadmin } from '../src/db/seedSuperadmin.js';
import { JWT_AUDIENCE, JWT_ISSUER } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { serializeUser, type UserRow } from '../src/modules/auth/auth.mapper.js';
import { displayConfigRouter } from '../src/modules/display-config/displayConfig.routes.js';
import { verifyPassword } from '../src/utils/crypto.js';

let server: http.Server;
let baseUrl = '';
let originalPreset: '1440x900' | '1440x1024' = '1440x900';

before(async () => {
  await seedSuperadmin();
  const app = express();
  app.use(express.json());
  app.use('/api/v1/display-config', displayConfigRouter);
  app.use(errorHandler);

  server = app.listen(0);
  await new Promise<void>((resolve) => {
    server.once('listening', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr !== 'object') {
    throw new Error('Failed to bind ephemeral server address');
  }
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const initialRes = await fetch(`${baseUrl}/api/v1/display-config`);
  const initialJson = (await initialRes.json()) as { display_preset: '1440x900' | '1440x1024' };
  originalPreset = initialJson.display_preset;
});

after(async () => {
  await pool.query(
    `UPDATE app_display_settings SET display_preset = $1, updated_at = NOW() WHERE id = 'global'`,
    [originalPreset],
  );
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await pool.end();
});

test('seeded superadmin exists with verified credentials and completed onboarding profile', async () => {
  const email = process.env.SEED_SUPERADMIN_EMAIL || 'superadmin@uwind.id';
  const pw = process.env.SEED_SUPERADMIN_PASSWORD || 'SuperAdmin123!';

  const { rows } = await pool.query<UserRow & { onboarding_completed_at: Date | null }>(
    `SELECT u.*, p.onboarding_completed_at
     FROM users u
     LEFT JOIN user_work_profiles p ON p.user_id = u.id
     WHERE u.email = $1
     LIMIT 1`,
    [email],
  );

  const row = rows[0];
  assert.ok(row, 'Superadmin row should exist');
  assert.equal(row.account_role, 'superadmin');
  assert.ok(row.email_verified_at);
  assert.ok(row.onboarding_completed_at);
  assert.ok(row.password_hash);
  assert.equal(await verifyPassword(pw, row.password_hash), true);

  const dto = serializeUser(row);
  assert.equal(dto.account_role, 'superadmin');
});

test('global display-config is publicly readable, restricted to superadmin on write, and persists in PostgreSQL', async () => {
  const { rows: saRows } = await pool.query<{ id: string; usn: string }>(
    `SELECT id, usn FROM users WHERE account_role = 'superadmin' LIMIT 1`,
  );
  const sa = saRows[0];
  assert.ok(sa);

  const getInitial = await fetch(`${baseUrl}/api/v1/display-config`);
  assert.equal(getInitial.status, 200);
  const initialBody = (await getInitial.json()) as {
    display_preset: string;
    viewport: { width: number; height: number };
  };
  assert.equal(initialBody.viewport.width, 1440);

  const unauthPut = await fetch(`${baseUrl}/api/v1/display-config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_preset: '1440x1024' }),
  });
  assert.equal(unauthPut.status, 401);

  const signToken = (sub: string, usn: string, accountRole: string) =>
    jwt.sign({ usn, account_role: accountRole }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      subject: sub,
    });

  const userToken = signToken('00000000-0000-4000-8000-000000000001', 'regular_user', 'user');
  const forbiddenUserPut = await fetch(`${baseUrl}/api/v1/display-config`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${userToken}`,
    },
    body: JSON.stringify({ display_preset: '1440x1024' }),
  });
  assert.equal(forbiddenUserPut.status, 403);

  const psyToken = signToken('00000000-0000-4000-8000-000000000002', 'psy_user', 'psychologist');
  const forbiddenPsyPut = await fetch(`${baseUrl}/api/v1/display-config`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${psyToken}`,
    },
    body: JSON.stringify({ display_preset: '1440x1024' }),
  });
  assert.equal(forbiddenPsyPut.status, 403);

  const saToken = signToken(sa.id, sa.usn, 'superadmin');
  const update1024 = await fetch(`${baseUrl}/api/v1/display-config`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${saToken}`,
    },
    body: JSON.stringify({ display_preset: '1440x1024' }),
  });
  assert.equal(update1024.status, 200);

  const after1024 = await fetch(`${baseUrl}/api/v1/display-config`);
  const after1024Json = (await after1024.json()) as {
    display_preset: string;
    viewport: { width: number; height: number };
  };
  assert.equal(after1024Json.display_preset, '1440x1024');
  assert.equal(after1024Json.viewport.height, 1024);

  const update900 = await fetch(`${baseUrl}/api/v1/display-config`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${saToken}`,
    },
    body: JSON.stringify({ display_preset: '1440x900' }),
  });
  assert.equal(update900.status, 200);

  const after900 = await fetch(`${baseUrl}/api/v1/display-config`);
  const after900Json = (await after900.json()) as {
    display_preset: string;
    viewport: { width: number; height: number };
  };
  assert.equal(after900Json.display_preset, '1440x900');
  assert.equal(after900Json.viewport.height, 900);
});
