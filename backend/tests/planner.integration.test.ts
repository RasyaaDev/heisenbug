import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

let server: http.Server;
let baseUrl = '';
const createdUserIds: string[] = [];

interface CountRow {
  cnt: number;
}

async function jsonRequest<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
  } = {},
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
  };

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  return {
    status: res.status,
    data: (text ? JSON.parse(text) : {}) as T,
  };
}

async function registerTestUser(prefix: string): Promise<{ userId: string; token: string }> {
  const suffix = randomUUID().slice(0, 8);
  const res = await jsonRequest<{ user: { id: string }; access_token: string }>(
    '/api/v1/auth/register',
    {
      method: 'POST',
      body: {
        nama: `Tester ${prefix}`,
        usn: `${prefix}_${suffix}`,
        email: `${prefix}-${suffix}@example.test`,
        pw: 'Rahasia123',
      },
    },
  );
  assert.equal(res.status, 201);
  createdUserIds.push(res.data.user.id);
  return { userId: res.data.user.id, token: res.data.access_token };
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
    await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
  }
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await pool.end();
});

test('OpenAPI spec exposes onboarding, plans, and tasks endpoints', async () => {
  const spec = await jsonRequest<{ paths: Record<string, unknown> }>('/docs/openapi.json');
  assert.equal(spec.status, 200);
  assert.ok('/api/v1/onboarding' in spec.data.paths);
  assert.ok('/api/v1/plans/generate' in spec.data.paths);
  assert.ok('/api/v1/plans/{date}' in spec.data.paths);
  assert.ok('/api/v1/plans/{planId}/tasks' in spec.data.paths);
  assert.ok('/api/v1/tasks/{id}' in spec.data.paths);
});

test('full onboarding, AI priority generation, edit/override tracking, warnings, isolation, and cascade delete', async () => {
  const userA = await registerTestUser('uwind_a');
  const userB = await registerTestUser('uwind_b');

  const initialOnboarding = await jsonRequest<{ profile: { onboarding_completed: boolean } }>(
    '/api/v1/onboarding',
    { token: userA.token },
  );
  assert.equal(initialOnboarding.status, 200);
  assert.equal(initialOnboarding.data.profile.onboarding_completed, false);

  const blockedBeforeOnboarding = await jsonRequest<{ code: string }>('/api/v1/plans/generate', {
    method: 'POST',
    token: userA.token,
    body: {
      plan_date: '2026-11-30',
      raw_dump: 'Besok jam 10 ada presentasi ke klien.',
    },
  });
  assert.equal(blockedBeforeOnboarding.status, 422);
  assert.equal(blockedBeforeOnboarding.data.code, 'ONBOARDING_REQUIRED');

  const badBreak = await jsonRequest('/api/v1/onboarding', {
    method: 'PUT',
    token: userA.token,
    body: {
      work_start: '09:00',
      work_end: '17:00',
      breaks: [{ start: '18:00', end: '19:00', label: 'Terlalu malam' }],
    },
  });
  assert.equal(badBreak.status, 400);

  const savedOnboarding = await jsonRequest<{
    profile: {
      onboarding_completed: boolean;
      available_work_minutes: number;
      role: string;
    };
  }>('/api/v1/onboarding', {
    method: 'PUT',
    token: userA.token,
    body: {
      work_start: '09:00',
      work_end: '17:00',
      breaks: [{ start: '12:00', end: '13:00', label: 'Istirahat siang' }],
      role: 'worker',
      timezone: 'Asia/Jakarta',
      nudges_enabled: true,
    },
  });
  assert.equal(savedOnboarding.status, 200);
  assert.equal(savedOnboarding.data.profile.onboarding_completed, true);
  assert.equal(savedOnboarding.data.profile.available_work_minutes, 420);
  assert.equal(savedOnboarding.data.profile.role, 'worker');

  const generated = await jsonRequest<{
    plan: {
      id: string;
      plan_date: string;
      ai_status: string;
      capacity: { available_work_minutes: number; total_estimated_minutes: number };
      main_tasks: Array<{
        id: string;
        mental_load: number;
        estimated_minutes: number;
        factors: Record<string, { score: number; evidence: string }>;
        source_quote: string;
      }>;
      side_tasks: Array<{ id: string; outside_work_hours: boolean }>;
    };
  }>('/api/v1/plans/generate', {
    method: 'POST',
    token: userA.token,
    body: {
      plan_date: '2026-11-30',
      raw_dump:
        'Besok jam 10 presentasi ke klien, jujur takut banget soalnya slide belum final. Terus rapat evaluasi tim jam 14. Terus harus bayar tagihan listrik penting banget sebelum jam 16. Jangan lupa rapihin laporan mingguan, agak males sih. Sore pulang kerja mau beli galon.',
    },
  });
  assert.equal(generated.status, 201);
  assert.equal(generated.data.plan.plan_date, '2026-11-30');
  assert.ok(generated.data.plan.main_tasks.length <= 3);
  assert.ok(generated.data.plan.main_tasks.length >= 1);
  assert.ok(generated.data.plan.side_tasks.length >= 1);

  const firstMain = generated.data.plan.main_tasks[0]!;
  assert.ok(firstMain.factors.cognitive);
  assert.ok(firstMain.source_quote.length > 0);

  const duplicatePlan = await jsonRequest<{ code: string }>('/api/v1/plans/generate', {
    method: 'POST',
    token: userA.token,
    body: {
      plan_date: '2026-11-30',
      raw_dump: 'Besok mau rapat lagi.',
    },
  });
  assert.equal(duplicatePlan.status, 409);
  assert.equal(duplicatePlan.data.code, 'PLAN_ALREADY_EXISTS');

  const fetched = await jsonRequest<{ plan: { id: string } }>('/api/v1/plans/2026-11-30', {
    token: userA.token,
  });
  assert.equal(fetched.status, 200);
  assert.equal(fetched.data.plan.id, generated.data.plan.id);

  const otherUserRead = await jsonRequest('/api/v1/plans/2026-11-30', {
    token: userB.token,
  });
  assert.equal(otherUserRead.status, 404);

  const otherUserPatch = await jsonRequest(`/api/v1/tasks/${firstMain.id}`, {
    method: 'PATCH',
    token: userB.token,
    body: { mental_load: 1 },
  });
  assert.equal(otherUserPatch.status, 404);

  const editedTask = await jsonRequest<{
    task: {
      mental_load: number;
      estimated_minutes: number;
      overrides: { mental_load: boolean; estimated_minutes: boolean };
    };
    warnings: Array<{ code: string }>;
  }>(`/api/v1/tasks/${firstMain.id}`, {
    method: 'PATCH',
    token: userA.token,
    body: {
      mental_load: firstMain.mental_load === 5 ? 3 : 5,
      estimated_minutes: firstMain.estimated_minutes + 30,
      scheduled_start: '12:15',
      scheduled_end: '12:45',
    },
  });
  assert.equal(editedTask.status, 200);
  assert.equal(editedTask.data.task.overrides.mental_load, true);
  assert.equal(editedTask.data.task.overrides.estimated_minutes, true);
  assert.ok(editedTask.data.warnings.some((w) => w.code === 'BREAK_CONFLICT'));

  const revertedTask = await jsonRequest<{
    task: { overrides: { mental_load: boolean; estimated_minutes: boolean } };
  }>(`/api/v1/tasks/${firstMain.id}`, {
    method: 'PATCH',
    token: userA.token,
    body: {
      mental_load: firstMain.mental_load,
      estimated_minutes: firstMain.estimated_minutes,
    },
  });
  assert.equal(revertedTask.status, 200);
  assert.equal(revertedTask.data.task.overrides.mental_load, false);
  assert.equal(revertedTask.data.task.overrides.estimated_minutes, false);

  if (generated.data.plan.main_tasks.length === 3) {
    const blockedFourthMain = await jsonRequest<{ code: string }>(
      `/api/v1/plans/${generated.data.plan.id}/tasks`,
      {
        method: 'POST',
        token: userA.token,
        body: { title: 'Main keempat', task_type: 'main', mental_load: 4, estimated_minutes: 60 },
      },
    );
    assert.equal(blockedFourthMain.status, 409);
    assert.equal(blockedFourthMain.data.code, 'MAX_MAIN_TASKS_REACHED');
  }

  const manualSide = await jsonRequest<{ task: { id: string; source: string } }>(
    `/api/v1/plans/${generated.data.plan.id}/tasks`,
    {
      method: 'POST',
      token: userA.token,
      body: { title: 'Review catatan tim', task_type: 'side', mental_load: 2, estimated_minutes: 25 },
    },
  );
  assert.equal(manualSide.status, 201);
  assert.equal(manualSide.data.task.source, 'manual');

  const deletedSide = await jsonRequest<{ deleted: boolean }>(
    `/api/v1/tasks/${manualSide.data.task.id}`,
    {
      method: 'DELETE',
      token: userA.token,
    },
  );
  assert.equal(deletedSide.status, 200);
  assert.equal(deletedSide.data.deleted, true);

  const safetyPlan = await jsonRequest<{
    plan: { ai_status: string; main_tasks: unknown[]; side_tasks: unknown[] };
  }>('/api/v1/plans/generate', {
    method: 'POST',
    token: userA.token,
    body: {
      plan_date: '2026-12-01',
      raw_dump: 'Rasanya berat banget dan aku pengen bunuh diri aja.',
    },
  });
  assert.equal(safetyPlan.status, 201);
  assert.equal(safetyPlan.data.plan.ai_status, 'safety');
  assert.equal(safetyPlan.data.plan.main_tasks.length, 0);
  assert.equal(safetyPlan.data.plan.side_tasks.length, 0);

  const regenerated = await jsonRequest<{ plan: { ai_status: string } }>('/api/v1/plans/generate', {
    method: 'POST',
    token: userA.token,
    body: {
      plan_date: '2026-12-01',
      raw_dump: 'Hari ini capek banget rasanya semua numpuk, belum kepikiran besok mau ngapain.',
      force_regenerate: true,
    },
  });
  assert.equal(regenerated.status, 201);
  assert.equal(regenerated.data.plan.ai_status, 'no_tasks');

  const deleteAccount = await jsonRequest<{ deleted: boolean }>('/api/v1/me', {
    method: 'DELETE',
    token: userA.token,
    body: { confirm: true },
  });
  assert.equal(deleteAccount.status, 200);
  assert.equal(deleteAccount.data.deleted, true);

  const { rows: remainingPlans } = await pool.query<CountRow>(
    'SELECT COUNT(*)::int AS cnt FROM daily_plans WHERE user_id = $1',
    [userA.userId],
  );
  assert.equal(remainingPlans[0]?.cnt, 0);
});

test('onboarding persists hybrid role, work_days, and stretch_interval_minutes', async () => {
  const userC = await registerTestUser('uwind_c');

  const putRes = await jsonRequest<{
    profile: {
      role: string | null;
      work_days: number[];
      stretch_interval_minutes: number;
      onboarding_completed: boolean;
    };
  }>('/api/v1/onboarding', {
    method: 'PUT',
    token: userC.token,
    body: {
      work_start: '08:30',
      work_end: '17:30',
      breaks: [{ start: '12:00', end: '13:00', label: 'Istirahat utama' }],
      work_days: [6, 1, 2, 3, 4, 5, 1],
      stretch_interval_minutes: 45,
      role: 'hybrid',
      timezone: 'Asia/Jakarta',
      nudges_enabled: true,
    },
  });
  assert.equal(putRes.status, 200);
  assert.equal(putRes.data.profile.role, 'hybrid');
  assert.deepEqual(putRes.data.profile.work_days, [1, 2, 3, 4, 5, 6]);
  assert.equal(putRes.data.profile.stretch_interval_minutes, 45);
  assert.equal(putRes.data.profile.onboarding_completed, true);

  const getRes = await jsonRequest<{
    profile: {
      role: string | null;
      work_days: number[];
      stretch_interval_minutes: number;
    };
  }>('/api/v1/onboarding', { token: userC.token });
  assert.equal(getRes.status, 200);
  assert.equal(getRes.data.profile.role, 'hybrid');
  assert.deepEqual(getRes.data.profile.work_days, [1, 2, 3, 4, 5, 6]);
  assert.equal(getRes.data.profile.stretch_interval_minutes, 45);
});

test('settings APIs: change password, export user data, and clear all plan history', async () => {
  const userD = await registerTestUser('uwind_d');

  const ob = await jsonRequest('/api/v1/onboarding', {
    method: 'PUT',
    token: userD.token,
    body: {
      work_start: '09:00',
      work_end: '17:00',
      breaks: [{ start: '12:00', end: '13:00', label: 'Istirahat siang' }],
      work_days: [1, 2, 3, 4, 5],
      stretch_interval_minutes: 60,
      role: 'worker',
      timezone: 'Asia/Jakarta',
      nudges_enabled: true,
    },
  });
  assert.equal(ob.status, 200);

  const manual = await jsonRequest('/api/v1/plans/manual', {
    method: 'POST',
    token: userD.token,
    body: {
      plan_date: '2026-12-09',
      force_regenerate: true,
      tasks: [{ title: 'Finalisasi laporan', task_type: 'main', mental_load: 3, estimated_minutes: 45 }],
    },
  });
  assert.equal(manual.status, 201);

  const historyRes = await jsonRequest<{
    items: Array<{ plan_date: string; raw_dump: string; main_tasks: unknown[] }>;
  }>('/api/v1/plans/history?start=2026-12-01&end=2026-12-31&limit=10', { token: userD.token });
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.data.items.length, 1);
  assert.equal(historyRes.data.items[0]?.plan_date, '2026-12-09');

  const exportRes = await jsonRequest<{
    exported_at: string;
    user: { id: string };
    onboarding: { work_start: string };
    plans: Array<{ plan_date: string; main_tasks: unknown[] }>;
  }>('/api/v1/me/export', { token: userD.token });
  assert.equal(exportRes.status, 200);
  assert.equal(exportRes.data.user.id, userD.userId);
  assert.equal(exportRes.data.onboarding.work_start, '09:00');
  assert.equal(exportRes.data.plans.length, 1);

  const wrongPw = await jsonRequest('/api/v1/auth/change-password', {
    method: 'POST',
    token: userD.token,
    body: { current_password: 'SalahPassword1', new_password: 'BaruPassword2' },
  });
  assert.equal(wrongPw.status, 401);

  const okPw = await jsonRequest<{ changed: boolean; access_token: string }>(
    '/api/v1/auth/change-password',
    {
      method: 'POST',
      token: userD.token,
      body: { current_password: 'Rahasia123', new_password: 'BaruPassword2' },
    },
  );
  assert.equal(okPw.status, 200);
  assert.equal(okPw.data.changed, true);

  const clearRes = await jsonRequest<{ cleared: boolean; deleted_plans: number }>('/api/v1/plans', {
    method: 'DELETE',
    token: okPw.data.access_token,
  });
  assert.equal(clearRes.status, 200);
  assert.equal(clearRes.data.cleared, true);
  assert.equal(clearRes.data.deleted_plans, 1);

  const afterClear = await jsonRequest<{ plans: unknown[] }>('/api/v1/me/export', {
    token: okPw.data.access_token,
  });
  assert.equal(afterClear.status, 200);
  assert.equal(afterClear.data.plans.length, 0);

  const patchProfile = await jsonRequest<{
    user: {
      nama: string;
      piko_nickname: string | null;
      personal_focus: string | null;
      avatar_id: string | null;
      role: string | null;
    };
  }>('/api/v1/me', {
    method: 'PATCH',
    token: okPw.data.access_token,
    body: {
      nama: 'Raka Pratama',
      piko_nickname: 'Raka',
      personal_focus: 'Tutup laptop jam 5 sore.',
      avatar_id: 'avatar-03',
      role: 'student',
    },
  });
  assert.equal(patchProfile.status, 200);
  assert.equal(patchProfile.data.user.nama, 'Raka Pratama');
  assert.equal(patchProfile.data.user.piko_nickname, 'Raka');
  assert.equal(patchProfile.data.user.personal_focus, 'Tutup laptop jam 5 sore.');
  assert.equal(patchProfile.data.user.avatar_id, 'avatar-03');
  assert.equal(patchProfile.data.user.role, 'student');
});
