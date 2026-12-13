import assert from 'node:assert/strict';
import test from 'node:test';
import { registerBodySchema } from '../src/modules/auth/auth.schema.js';
import {
  normalizeStressToLoadLevel,
  serializeBookingForClient,
  serializeBookingForPsychologist,
  type CareBookingJoinedRow,
} from '../src/modules/care/care.mapper.js';
import { canPsychologistTransition } from '../src/modules/care/care.service.js';

function makeSampleBookingRow(overrides: Partial<CareBookingJoinedRow> = {}): CareBookingJoinedRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    ref_code: '#UW-CARE-4821',
    client_user_id: '22222222-2222-4222-8222-222222222222',
    psychologist_id: '33333333-3333-4333-8333-333333333333',
    format: 'video',
    session_date: '2026-12-15',
    time_start: '16:00',
    time_end: '16:50',
    client_note: 'Susah lepas mikirin kerjaan malam hari.',
    share_weekly_load: true,
    shared_load_snapshot_json: {
      days_recorded: 3,
      average_load: 3.7,
      peak_day: 'Rab',
      peak_load: 5,
      points: [
        { date: '2026-12-10', day_label: 'Kam', load_level: 3 },
        { date: '2026-12-11', day_label: 'Jum', load_level: 5 },
      ],
    },
    status: 'confirmed',
    meeting_link: 'https://meet.uwind.app/care/uwcare4821',
    psychologist_response_note: 'Sampai jumpa di sesi sore ini ya.',
    clinical_notes: 'CATATAN RAHASIA KLINIS PSIKOLOG',
    client_reflection: 'REFLEKSI PRIBADI KLIEN',
    created_at: '2026-12-13T10:00:00.000Z',
    updated_at: '2026-12-13T10:05:00.000Z',
    client_nama: 'Raka Pratama',
    client_email: 'raka@example.com',
    psychologist_display_name: 'Dr. Nadia Larasati, M.Psi.',
    psychologist_category: 'stres_kerja',
    psychologist_avatar_url: '/care/mascots/psikolog-1.png',
    ...overrides,
  };
}

test('serializeBookingForClient strips clinical_notes and gates meeting_link by confirmed status', () => {
  const confirmed = serializeBookingForClient(makeSampleBookingRow({ status: 'confirmed' }));
  assert.equal('clinical_notes' in confirmed, false);
  assert.equal(confirmed.meeting_link, 'https://meet.uwind.app/care/uwcare4821');
  assert.equal(confirmed.client_reflection, 'REFLEKSI PRIBADI KLIEN');

  const pending = serializeBookingForClient(makeSampleBookingRow({ status: 'pending' }));
  assert.equal(pending.meeting_link, null);
});

test('serializeBookingForPsychologist strips client_reflection and hides load snapshot when consent is false', () => {
  const consented = serializeBookingForPsychologist(makeSampleBookingRow({ share_weekly_load: true }));
  assert.equal('client_reflection' in consented, false);
  assert.equal(consented.clinical_notes, 'CATATAN RAHASIA KLINIS PSIKOLOG');
  assert.equal(consented.shared_load_snapshot?.peak_load, 5);

  const isolated = serializeBookingForPsychologist(makeSampleBookingRow({ share_weekly_load: false }));
  assert.equal(isolated.shared_load_snapshot, null);
});

test('normalizeStressToLoadLevel stays bounded between 1 and 5', () => {
  assert.equal(normalizeStressToLoadLevel(0), 1);
  assert.equal(normalizeStressToLoadLevel(13), 3);
  assert.equal(normalizeStressToLoadLevel(99), 5);
});

test('canPsychologistTransition enforces valid booking lifecycle', () => {
  assert.equal(canPsychologistTransition('pending', 'confirmed'), true);
  assert.equal(canPsychologistTransition('pending', 'declined'), true);
  assert.equal(canPsychologistTransition('pending', 'completed'), false);
  assert.equal(canPsychologistTransition('confirmed', 'completed'), true);
  assert.equal(canPsychologistTransition('cancelled', 'confirmed'), false);
  assert.equal(canPsychologistTransition('completed', 'declined'), false);
});

test('registerBodySchema enforces SIPP number when registering as psychologist', () => {
  const missingSipp = registerBodySchema.safeParse({
    nama: 'Dr. Nadia Larasati',
    usn: 'dr_nadia',
    email: 'nadia@uwind.id',
    pw: 'Password123',
    account_role: 'psychologist',
  });
  assert.equal(missingSipp.success, false);

  const validPsy = registerBodySchema.safeParse({
    nama: 'Dr. Nadia Larasati',
    usn: 'dr_nadia',
    email: 'nadia@uwind.id',
    pw: 'Password123',
    account_role: 'psychologist',
    psychologist_profile: {
      sipp_number: '0482-19-2-1',
      category: 'stres_kerja',
    },
  });
  assert.equal(validPsy.success, true);
  if (validPsy.success) {
    assert.equal(validPsy.data.account_role, 'psychologist');
    assert.equal(validPsy.data.psychologist_profile?.sipp_number, '0482-19-2-1');
  }
});
