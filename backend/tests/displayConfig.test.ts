import assert from 'node:assert/strict';
import test from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import { requireAccountRole } from '../src/middleware/auth.js';
import { registerBodySchema } from '../src/modules/auth/auth.schema.js';
import { updateDisplayConfigBodySchema } from '../src/modules/display-config/displayConfig.schema.js';
import { serializeDisplayConfig } from '../src/modules/display-config/displayConfig.service.js';
import { ForbiddenError } from '../src/utils/errors.js';

test('updateDisplayConfigBodySchema accepts valid presets and rejects invalid values', () => {
  const valid900 = updateDisplayConfigBodySchema.safeParse({ display_preset: '1440x900' });
  assert.equal(valid900.success, true);

  const valid1024 = updateDisplayConfigBodySchema.safeParse({ display_preset: '1440x1024' });
  assert.equal(valid1024.success, true);

  const invalidPreset = updateDisplayConfigBodySchema.safeParse({ display_preset: '1920x1080' });
  assert.equal(invalidPreset.success, false);

  const extraField = updateDisplayConfigBodySchema.safeParse({
    display_preset: '1440x900',
    extra: true,
  });
  assert.equal(extraField.success, false);
});

test('serializeDisplayConfig defaults safely to 1440x900 and maps 1440x1024 viewport', () => {
  const fallback = serializeDisplayConfig(null);
  assert.equal(fallback.display_preset, '1440x900');
  assert.deepEqual(fallback.viewport, { width: 1440, height: 900 });
  assert.equal(fallback.updated_at, null);

  const studio = serializeDisplayConfig({
    id: 'global',
    display_preset: '1440x1024',
    updated_by: '11111111-1111-4111-8111-111111111111',
    updated_by_name: 'Superadmin Uwind',
    updated_at: '2026-12-13T16:00:00.000Z',
  });
  assert.equal(studio.display_preset, '1440x1024');
  assert.deepEqual(studio.viewport, { width: 1440, height: 1024 });
  assert.equal(studio.updated_by_name, 'Superadmin Uwind');
});

test('registerBodySchema rejects superadmin self-registration', () => {
  const attempt = registerBodySchema.safeParse({
    nama: 'Tester',
    usn: 'tester_sa',
    email: 'tester@example.com',
    pw: 'Password123',
    account_role: 'superadmin',
  });
  assert.equal(attempt.success, false);
});

test('requireAccountRole permits only superadmin when restricted to superadmin', () => {
  const guard = requireAccountRole('superadmin');

  const runWithRole = (accountRole: 'user' | 'psychologist' | 'superadmin'): unknown => {
    let capturedErr: unknown = null;
    const req = {} as Request;
    const res = {
      locals: {
        auth: {
          userId: 'u-1',
          username: 'tester',
          accountRole,
        },
      },
    } as unknown as Response;
    const next: NextFunction = (err?: unknown) => {
      capturedErr = err ?? null;
    };
    guard(req, res, next);
    return capturedErr;
  };

  assert.equal(runWithRole('superadmin'), null);
  assert.ok(runWithRole('user') instanceof ForbiddenError);
  assert.ok(runWithRole('psychologist') instanceof ForbiddenError);
});
