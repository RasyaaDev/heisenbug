import assert from 'node:assert/strict';
import test from 'node:test';
import { registerBodySchema } from '../src/modules/auth/auth.schema.js';
import {
  normalizeStressToLoadLevel,
  serializeBookingForClient,
  serializeBookingForPsychologist,
  type CareBookingJoinedRow,
  type PsychologistProfileRow,
} from '../src/modules/care/care.mapper.js';
import { careRepository } from '../src/modules/care/care.repository.js';
import { canPsychologistTransition, careService } from '../src/modules/care/care.service.js';
import { buildCareBookingOfferEmail } from '../src/modules/mail/care.templates.js';
import {
  clearTestMailOutbox,
  getTestMailOutbox,
  sendCareBookingOfferEmail,
  setTestMailCapture,
} from '../src/modules/mail/mailer.js';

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
    psychologist_email: 'nadia.psikolog@uwind.id',
    psychologist_category: 'stres_kerja',
    psychologist_avatar_url: '/care/mascots/psikolog-1.png',
    ...overrides,
  };
}

test('serializeBookingForClient strips clinical_notes and gates meeting_link by confirmed status', () => {
  const confirmed = serializeBookingForClient(makeSampleBookingRow({ status: 'confirmed' }));
  assert.equal('clinical_notes' in confirmed, false);
  assert.equal('psychologist_email' in confirmed, false);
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

test('buildCareBookingOfferEmail escapes HTML and gates weekly load snapshot by consent', () => {
  const snapshot = {
    days_recorded: 3,
    average_load: 4.3,
    peak_day: 'Rab',
    peak_load: 5,
    points: [
      { date: '2026-12-10', day_label: 'Kam', load_level: 4 },
      { date: '2026-12-11', day_label: 'Jum', load_level: 5 },
    ],
  };

  const withConsent = buildCareBookingOfferEmail({
    appName: 'Uwind',
    psychologistName: 'Dr. Nadia Larasati, M.Psi.',
    clientName: 'Raka <script>alert(1)</script>',
    clientEmail: 'raka@example.com',
    refCode: '#UW-CARE-4821',
    sessionDate: '2026-12-15',
    timeStart: '16:00',
    timeEnd: '16:50',
    format: 'video',
    clientNote: 'Butuh bantuan <b>burnout</b>',
    shareWeeklyLoad: true,
    sharedLoadSnapshot: snapshot,
    portalUrl: 'https://heisenbug.example/psikolog',
  });

  assert.match(withConsent.subject, /Tawaran Booking Sesi Baru #UW-CARE-4821/);
  assert.equal(withConsent.html.includes('<script>'), false);
  assert.equal(withConsent.html.includes('&lt;script&gt;'), true);
  assert.equal(withConsent.html.includes('&lt;b&gt;burnout&lt;/b&gt;'), true);
  assert.match(withConsent.html, /Rata-rata 4\.3\/5/);
  assert.match(withConsent.text, /Selasa, 15 Desember 2026/);
  assert.match(withConsent.html, /https:\/\/heisenbug\.example\/psikolog/);

  const withoutConsent = buildCareBookingOfferEmail({
    appName: 'Uwind',
    psychologistName: 'Dr. Nadia Larasati, M.Psi.',
    clientName: 'Raka Pratama',
    clientEmail: 'raka@example.com',
    refCode: '#UW-CARE-4821',
    sessionDate: '2026-12-15',
    timeStart: '16:00',
    timeEnd: '16:50',
    format: 'chat',
    clientNote: '',
    shareWeeklyLoad: false,
    sharedLoadSnapshot: snapshot,
    portalUrl: 'https://heisenbug.example/psikolog',
    isReschedule: true,
  });

  assert.match(withoutConsent.subject, /Permintaan Ubah Jadwal #UW-CARE-4821/);
  assert.equal(withoutConsent.html.includes('Rata-rata 4.3/5'), false);
  assert.equal(withoutConsent.text.includes('4.3/5'), false);
  assert.match(withoutConsent.html, /tidak dibagikan/i);
});

test('sendCareBookingOfferEmail dispatches captured offer mail to psychologist address', async () => {
  setTestMailCapture(true);
  clearTestMailOutbox();
  try {
    await sendCareBookingOfferEmail({
      to: 'nadia.psikolog@uwind.id',
      psychologistName: 'Dr. Nadia Larasati, M.Psi.',
      clientName: 'Raka Pratama',
      clientEmail: 'raka@example.com',
      refCode: '#UW-CARE-7711',
      sessionDate: '2026-12-16',
      timeStart: '14:00',
      timeEnd: '14:50',
      format: 'video',
      clientNote: 'Merasa kewalahan dengan tenggat waktu minggu ini.',
      shareWeeklyLoad: false,
      sharedLoadSnapshot: null,
    });

    const outbox = getTestMailOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0]?.to, 'nadia.psikolog@uwind.id');
    assert.equal(outbox[0]?.meta?.kind, 'care_booking_offer');
    assert.equal(outbox[0]?.meta?.refCode, '#UW-CARE-7711');
    assert.match(outbox[0]?.meta?.actionUrl ?? '', /\/psikolog$/);
  } finally {
    clearTestMailOutbox();
    setTestMailCapture(false);
  }
});

test('careService.createClientBooking sends booking offer email to psychologist email', async (t) => {
  setTestMailCapture(true);
  clearTestMailOutbox();

  const samplePsychologist: PsychologistProfileRow = {
    id: '33333333-3333-4333-8333-333333333333',
    user_id: '44444444-4444-4444-8444-444444444444',
    display_name: 'Dr. Nadia Larasati, M.Psi.',
    full_title: 'Dr. Nadia Larasati, M.Psi., Psikolog Klinis',
    category: 'stres_kerja',
    sipp_number: 'SIPP 0482-19-2-1',
    education: 'Universitas Indonesia',
    languages: 'Indonesia',
    formats_json: ['video', 'chat'],
    summary: 'Ringkasan',
    approach: 'Pendekatan',
    suitable_for_json: ['Burnout'],
    avatar_url: '/care/mascots/psikolog-1.png',
    availability_json: { days: [1, 2, 3, 4, 5, 6], slots: ['16:00'] },
    is_accepting_bookings: true,
    created_at: '2026-12-10T00:00:00.000Z',
    updated_at: '2026-12-10T00:00:00.000Z',
  };

  t.mock.method(careRepository, 'findPsychologistById', async () => samplePsychologist);
  t.mock.method(careRepository, 'hasConflictingBooking', async () => false);
  t.mock.method(careRepository, 'insertBooking', async (data) =>
    makeSampleBookingRow({
      id: data.id,
      ref_code: data.refCode,
      session_date: data.sessionDate,
      time_start: data.timeStart,
      time_end: data.timeEnd,
      client_note: data.clientNote,
      share_weekly_load: data.shareWeeklyLoad,
      shared_load_snapshot_json: data.sharedLoadSnapshot,
      status: 'pending',
      psychologist_email: 'nadia.psikolog@uwind.id',
    }),
  );

  try {
    const result = await careService.createClientBooking('22222222-2222-4222-8222-222222222222', {
      psychologist_id: samplePsychologist.id,
      format: 'video',
      session_date: '2026-12-15',
      time_start: '16:00',
      time_end: '16:50',
      client_note: 'Ingin diskusi batas jam kerja.',
      share_weekly_load: false,
    });

    assert.equal(result.email_notified, true);
    assert.equal(result.booking.status, 'pending');
    const outbox = getTestMailOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0]?.to, 'nadia.psikolog@uwind.id');
    assert.equal(outbox[0]?.meta?.kind, 'care_booking_offer');
    assert.equal(outbox[0]?.meta?.refCode, result.booking.ref_code);
    assert.match(outbox[0]?.text ?? '', /Ingin diskusi batas jam kerja\./);
  } finally {
    clearTestMailOutbox();
    setTestMailCapture(false);
  }
});
