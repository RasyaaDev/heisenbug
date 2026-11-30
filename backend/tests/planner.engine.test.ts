import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkManualScheduleWarnings,
  computeAvailableWorkMinutes,
  computeCapacitySummary,
} from '../src/modules/planner/engine/capacity.js';
import {
  computeMentalLoad,
  computeNormalizedFactorTotal,
  normalizeDurationMinutes,
  type MentalLoadFactors,
} from '../src/modules/planner/engine/mentalLoad.js';
import { rankAndEnforceTasks } from '../src/modules/planner/engine/priority.js';

function makeFactors(overrides: Partial<MentalLoadFactors> = {}): MentalLoadFactors {
  return {
    cognitive: 0,
    stakes: 0,
    time_pressure: 0,
    social: 0,
    uncertainty: 0,
    emotion: 0,
    ...overrides,
  };
}

test('computeMentalLoad maps 6 parameters accurately to levels 1-5', () => {
  assert.equal(computeMentalLoad(makeFactors()).level, 1);
  assert.equal(computeMentalLoad(makeFactors()).label, 'Santai');

  assert.equal(
    computeMentalLoad(makeFactors({ cognitive: 1, time_pressure: 1, social: 1 })).level,
    2,
  );
  assert.equal(
    computeMentalLoad(makeFactors({ cognitive: 1, stakes: 1, time_pressure: 1, emotion: 1 })).level,
    3,
  );
  assert.equal(
    computeMentalLoad(
      makeFactors({ cognitive: 2, stakes: 2, time_pressure: 2, uncertainty: 2, emotion: 1 }),
    ).level,
    4,
  );
  assert.equal(
    computeMentalLoad(
      makeFactors({
        cognitive: 2,
        stakes: 2,
        time_pressure: 2,
        social: 2,
        uncertainty: 1,
        emotion: 2,
      }),
    ).level,
    5,
  );
});

test('computeNormalizedFactorTotal stays bounded 0-12 when factor weights change', () => {
  const maxFactors = makeFactors({
    cognitive: 2,
    stakes: 2,
    time_pressure: 2,
    social: 2,
    uncertainty: 2,
    emotion: 2,
  });

  const weighted = computeNormalizedFactorTotal(maxFactors, {
    cognitive: 1.5,
    stakes: 1.5,
    time_pressure: 1.4,
    social: 1.5,
    uncertainty: 1.2,
    emotion: 1.3,
  });

  assert.equal(weighted, 12);
});

test('normalizeDurationMinutes rounds to nearest 5 minutes and applies uncertainty calibration', () => {
  assert.equal(normalizeDurationMinutes(22), 20);
  assert.equal(normalizeDurationMinutes(23), 25);
  assert.equal(normalizeDurationMinutes(2), 5);
  assert.equal(normalizeDurationMinutes(60, 2, { '0': 1, '1': 1.2, '2': 1.5 }), 90);
  assert.equal(normalizeDurationMinutes(400, 2, { '0': 1, '1': 1.2, '2': 2.0 }), 480);
});

test('rankAndEnforceTasks caps main tasks at 3 by priority score', () => {
  const ranked = rankAndEnforceTasks([
    {
      name: 'low-main',
      suggested_type: 'main',
      stakes: 1,
      time_pressure: 0,
      user_emphasis: 1,
      estimated_minutes: 30,
      mental_load: 2,
    },
    {
      name: 'top-1',
      suggested_type: 'main',
      stakes: 2,
      time_pressure: 2,
      user_emphasis: 2,
      estimated_minutes: 60,
      mental_load: 5,
    },
    {
      name: 'top-2',
      suggested_type: 'main',
      stakes: 2,
      time_pressure: 2,
      user_emphasis: 1,
      estimated_minutes: 60,
      mental_load: 4,
    },
    {
      name: 'top-3',
      suggested_type: 'main',
      stakes: 2,
      time_pressure: 1,
      user_emphasis: 1,
      estimated_minutes: 45,
      mental_load: 3,
    },
    {
      name: 'demoted-main',
      suggested_type: 'main',
      stakes: 1,
      time_pressure: 1,
      user_emphasis: 1,
      estimated_minutes: 30,
      mental_load: 3,
    },
  ]);

  const mains = ranked.filter((r) => r.task_type === 'main');
  const sides = ranked.filter((r) => r.task_type === 'side');

  assert.equal(mains.length, 3);
  assert.deepEqual(
    mains.map((m) => m.item.name),
    ['top-1', 'top-2', 'top-3'],
  );
  assert.deepEqual(
    mains.map((m) => m.priority_rank),
    [1, 2, 3],
  );
  assert.equal(sides.length, 2);
  assert.equal(sides[0]?.item.name, 'demoted-main');
  assert.equal(sides[0]?.priority_rank, 1);
});

test('rankAndEnforceTasks promotes one heavy task if LLM suggests zero main', () => {
  const ranked = rankAndEnforceTasks([
    {
      name: 'heavy-hidden',
      suggested_type: 'side',
      stakes: 2,
      time_pressure: 2,
      user_emphasis: 1,
      estimated_minutes: 60,
      mental_load: 4,
    },
    {
      name: 'light',
      suggested_type: 'side',
      stakes: 0,
      time_pressure: 0,
      user_emphasis: 0,
      estimated_minutes: 15,
      mental_load: 1,
    },
  ]);

  assert.equal(ranked.filter((r) => r.task_type === 'main').length, 1);
  assert.equal(ranked[0]?.item.name, 'heavy-hidden');
  assert.equal(ranked[0]?.task_type, 'main');
});

test('rankAndEnforceTasks leaves zero main on light days and honors user_emphasis=2', () => {
  const lightDay = rankAndEnforceTasks([
    {
      name: 'trivial-suggested-main',
      suggested_type: 'main',
      stakes: 0,
      time_pressure: 0,
      user_emphasis: 0,
      estimated_minutes: 15,
      mental_load: 1,
    },
    {
      name: 'user-insisted-main',
      suggested_type: 'main',
      stakes: 0,
      time_pressure: 0,
      user_emphasis: 2,
      estimated_minutes: 15,
      mental_load: 2,
    },
  ]);

  const mains = lightDay.filter((r) => r.task_type === 'main');
  assert.equal(mains.length, 1);
  assert.equal(mains[0]?.item.name, 'user-insisted-main');
});

test('computeCapacitySummary separates work hours from outside_work_hours and skipped tasks', () => {
  const available = computeAvailableWorkMinutes('09:00', '17:00', [
    { start: '12:00', end: '13:00', label: 'Istirahat siang' },
  ]);
  assert.equal(available, 420);

  const summary = computeCapacitySummary(
    [
      { estimated_minutes: 120, mental_load: 4, outside_work_hours: false, status: 'todo' },
      { estimated_minutes: 90, mental_load: 2, outside_work_hours: true, status: 'todo' },
      { estimated_minutes: 300, mental_load: 5, outside_work_hours: false, status: 'skipped' },
    ],
    available,
  );

  assert.equal(summary.total_estimated_minutes, 120);
  assert.equal(summary.outside_work_minutes, 90);
  assert.equal(summary.daily_stress_score, 11);
  assert.equal(summary.status, 'safe');
  assert.equal(summary.warning, null);

  const overloaded = computeCapacitySummary(
    [{ estimated_minutes: 480, mental_load: 3, outside_work_hours: false, status: 'todo' }],
    available,
  );
  assert.equal(overloaded.status, 'overloaded');
  assert.ok(overloaded.warning);
});

test('checkManualScheduleWarnings detects break conflict, outside work hours, and task overlap', () => {
  const profile = {
    work_start: '09:00',
    work_end: '17:00',
    breaks: [{ start: '12:00', end: '13:00', label: 'Istirahat siang' }],
  };

  const warnings = checkManualScheduleWarnings(
    {
      id: 't1',
      outside_work_hours: false,
      scheduled_start: '12:30',
      scheduled_end: '18:00',
    },
    [
      {
        id: 't1',
        title: 'Task 1',
        status: 'todo',
        scheduled_start: '12:30',
        scheduled_end: '18:00',
      },
      {
        id: 't2',
        title: 'Task 2',
        status: 'todo',
        scheduled_start: '14:00',
        scheduled_end: '15:00',
      },
    ],
    profile,
  );

  assert.deepEqual(
    warnings.map((w) => w.code),
    ['OUTSIDE_WORK_HOURS', 'BREAK_CONFLICT', 'TASK_OVERLAP'],
  );
  assert.equal(warnings[2]?.related_task_id, 't2');
});
