import type {
  AccountRole,
  CapacityStatus,
  CapacitySummary,
  CareBookingPsychologistDto,
  CreateManualPlanPayload,
  CreateManualTaskPayload,
  DailyPlan,
  GeneratePlanPayload,
  MentalLoadLabel,
  MentalLoadLevel,
  OnboardingProfile,
  PlanHistoryItem,
  PlanTask,
  PsychologistDashboardDto,
  PsychologistDashboardStats,
  PsychologistProfileDto,
  PublicUser,
  ScheduleWarning,
  SharedLoadDayPoint,
  TaskFactors,
  UpdatePsychologistBookingPayload,
  UpdatePsychologistProfilePayload,
  UpdateTaskPayload,
  UpsertOnboardingPayload,
  WorkBreak,
} from '../types/api';
import { getTodayIsoDate } from '../utils/dashboardUtils';
import { shiftIsoDate } from '../utils/kalenderStorage';

const DEMO_ACTIVE_KEY = 'uwind_demo_active_v1';
const DEMO_ROLE_KEY = 'uwind_demo_role_v1';
const DEMO_STATE_KEY = 'uwind_demo_state_v1';
const DEMO_PSY_STATE_KEY = 'uwind_demo_psychologist_state_v1';

interface DemoState {
  user: PublicUser;
  onboarding: OnboardingProfile;
  plans: PlanHistoryItem[];
}

interface PsychologistDemoState {
  user: PublicUser;
  profile: PsychologistProfileDto;
  bookings: CareBookingPsychologistDto[];
}

function makeUuidLike(prefix: string): string {
  const rand = Math.random().toString(16).slice(2, 10);
  const stamp = Date.now().toString(16).slice(-6);
  return `demo-${prefix}-${stamp}-${rand}`;
}

function hhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
}

function computeAvailableMinutes(workStart: string, workEnd: string, breaks: readonly WorkBreak[]): number {
  const span = Math.max(0, hhmmToMinutes(workEnd) - hhmmToMinutes(workStart));
  const breakTotal = breaks.reduce(
    (sum, item) => sum + Math.max(0, hhmmToMinutes(item.end) - hhmmToMinutes(item.start)),
    0,
  );
  return Math.max(60, span - breakTotal);
}

function getMentalLoadLabel(level: MentalLoadLevel): MentalLoadLabel {
  switch (level) {
    case 1:
      return 'Santai';
    case 2:
      return 'Ringan';
    case 3:
      return 'Sedang';
    case 4:
      return 'Berat';
    case 5:
      return 'Sangat berat';
  }
}

function computeCapacity(tasks: readonly PlanTask[], availableWorkMinutes: number): CapacitySummary {
  const active = tasks.filter((t) => t.status !== 'skipped');
  const insideWork = active.filter((t) => !t.outside_work_hours);
  const outsideWork = active.filter((t) => t.outside_work_hours);

  const totalEstimated = insideWork.reduce((sum, t) => sum + t.estimated_minutes, 0);
  const outsideMinutes = outsideWork.reduce((sum, t) => sum + t.estimated_minutes, 0);
  const utilizationRatio = availableWorkMinutes > 0 ? totalEstimated / availableWorkMinutes : 0;
  const stressThreshold = 22;
  const dailyStressScore = Number(
    active.reduce((sum, t) => sum + t.mental_load * Math.max(0.5, t.estimated_minutes / 45), 0).toFixed(2),
  );

  let status: CapacityStatus = 'safe';
  let warning: string | null = null;
  if (utilizationRatio > 1 || dailyStressScore > stressThreshold) {
    status = 'overloaded';
    warning = 'Beban hari ini cukup padat. Pertimbangkan menunda tugas sampingan jika terasa berat.';
  } else if (utilizationRatio > 0.85 || dailyStressScore > stressThreshold * 0.8) {
    status = 'tight';
    warning = 'Jadwalmu terisi cukup penuh, sisakan jeda antar tugas ya.';
  }

  return {
    available_work_minutes: availableWorkMinutes,
    total_estimated_minutes: totalEstimated,
    outside_work_minutes: outsideMinutes,
    utilization_ratio: Number(utilizationRatio.toFixed(3)),
    daily_stress_score: dailyStressScore,
    stress_threshold: stressThreshold,
    status,
    warning,
  };
}

function buildFactors(scores: {
  cognitive: 0 | 1 | 2;
  stakes: 0 | 1 | 2;
  time_pressure: 0 | 1 | 2;
  social: 0 | 1 | 2;
  uncertainty: 0 | 1 | 2;
  emotion: 0 | 1 | 2;
}, evidenceNote: string): TaskFactors {
  return {
    cognitive: { score: scores.cognitive, evidence: evidenceNote },
    stakes: { score: scores.stakes, evidence: scores.stakes > 0 ? 'Berdampak pada jadwal utama hari ini.' : 'Dampak ringan.' },
    time_pressure: { score: scores.time_pressure, evidence: scores.time_pressure > 0 ? 'Perlu diselesaikan hari ini.' : 'Waktu cukup fleksibel.' },
    social: { score: scores.social, evidence: scores.social > 0 ? 'Melibatkan koordinasi dengan orang lain.' : 'Dikerjakan mandiri.' },
    uncertainty: { score: scores.uncertainty, evidence: scores.uncertainty > 0 ? 'Perlu penyesuaian detail di tengah jalan.' : 'Langkah pengerjaan sudah jelas.' },
    emotion: { score: scores.emotion, evidence: scores.emotion > 0 ? 'Terasa cukup menyita pikiran.' : 'Perasaan relatif tenang.' },
  };
}

function createInitialDemoState(): DemoState {
  const timezone = 'Asia/Jakarta';
  const todayIso = getTodayIsoDate(timezone);
  const yesterdayIso = shiftIsoDate(todayIso, -1);
  const twoDaysAgoIso = shiftIsoDate(todayIso, -2);
  const threeDaysAgoIso = shiftIsoDate(todayIso, -3);
  const availableMinutes = 420;
  const nowIso = new Date().toISOString();

  const user: PublicUser = {
    id: 'demo-user-0001',
    nama: 'Raka Pratama (Demo)',
    usn: 'raka_demo',
    email: 'demo@uwind.local',
    timezone,
    role: 'worker',
    account_role: 'user',
    piko_nickname: 'Raka',
    personal_focus: 'Fokus beresin prioritas tanpa kepala penuh',
    avatar_id: 'avatar-01',
    nudges_enabled: true,
    email_verified: true,
    email_verified_at: nowIso,
    auth_providers: ['password'],
    last_login_at: nowIso,
    created_at: nowIso,
  };

  const onboarding: OnboardingProfile = {
    work_start: '09:00',
    work_end: '17:00',
    breaks: [{ start: '12:00', end: '13:00', label: 'Istirahat Siang' }],
    work_days: [1, 2, 3, 4, 5],
    stretch_interval_minutes: 60,
    available_work_minutes: availableMinutes,
    role: 'worker',
    timezone,
    nudges_enabled: true,
    onboarding_completed: true,
    onboarding_completed_at: nowIso,
  };

  const todayPlanId = 'demo-plan-today';
  const todayMainTasks: PlanTask[] = [
    {
      id: 'demo-task-1',
      plan_id: todayPlanId,
      source: 'ai',
      title: 'Rapikan 3 slide inti presentasi klien',
      task_type: 'main',
      priority_score: 0.89,
      priority_rank: 1,
      mental_load: 4,
      mental_load_label: 'Berat',
      estimated_minutes: 45,
      factors: buildFactors(
        { cognitive: 2, stakes: 2, time_pressure: 1, social: 2, uncertainty: 1, emotion: 1 },
        'Menyusun alur argumen slide inti untuk presentasi klien.',
      ),
      time_hint: { fixed_start: '10:00', deadline: '14:00' },
      outside_work_hours: false,
      scheduled_start: '10:00',
      scheduled_end: '10:45',
      source_quote: 'harus rapikan 3 slide inti presentasi klien sebelum jam 2 siang',
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    },
    {
      id: 'demo-task-2',
      plan_id: todayPlanId,
      source: 'ai',
      title: 'Review progres sprint dan catatan tim backend',
      task_type: 'main',
      priority_score: 0.76,
      priority_rank: 2,
      mental_load: 3,
      mental_load_label: 'Sedang',
      estimated_minutes: 30,
      factors: buildFactors(
        { cognitive: 1, stakes: 1, time_pressure: 1, social: 1, uncertainty: 0, emotion: 0 },
        'Mengecek pembaruan sprint bersama tim.',
      ),
      time_hint: { fixed_start: '13:30', deadline: null },
      outside_work_hours: false,
      scheduled_start: '13:30',
      scheduled_end: '14:00',
      source_quote: 'siang ada review progres sprint bareng tim backend',
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    },
    {
      id: 'demo-task-3',
      plan_id: todayPlanId,
      source: 'ai',
      title: 'Bayar tagihan internet kos sebelum sore',
      task_type: 'main',
      priority_score: 0.65,
      priority_rank: 3,
      mental_load: 2,
      mental_load_label: 'Ringan',
      estimated_minutes: 15,
      factors: buildFactors(
        { cognitive: 0, stakes: 2, time_pressure: 1, social: 0, uncertainty: 0, emotion: 0 },
        'Pembayaran rutin agar layanan tidak terputus.',
      ),
      time_hint: { fixed_start: null, deadline: '16:30' },
      outside_work_hours: false,
      scheduled_start: null,
      scheduled_end: null,
      source_quote: 'jangan lupa bayar tagihan internet kos sebelum sore',
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    },
  ];

  const todaySideTasks: PlanTask[] = [
    {
      id: 'demo-task-4',
      plan_id: todayPlanId,
      source: 'ai',
      title: 'Balas email HR soal jadwal check-in bulanan',
      task_type: 'side',
      priority_score: 0.42,
      priority_rank: 1,
      mental_load: 2,
      mental_load_label: 'Ringan',
      estimated_minutes: 15,
      factors: buildFactors(
        { cognitive: 0, stakes: 1, time_pressure: 0, social: 1, uncertainty: 0, emotion: 0 },
        'Komunikasi singkat lewat email.',
      ),
      time_hint: { fixed_start: null, deadline: null },
      outside_work_hours: false,
      scheduled_start: null,
      scheduled_end: null,
      source_quote: 'balas email HR soal jadwal check-in',
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'done',
      completed_at: nowIso,
    },
    {
      id: 'demo-task-5',
      plan_id: todayPlanId,
      source: 'ai',
      title: 'Beli galon dan isi ulang buah di minimarket',
      task_type: 'side',
      priority_score: 0.25,
      priority_rank: 2,
      mental_load: 1,
      mental_load_label: 'Santai',
      estimated_minutes: 25,
      factors: buildFactors(
        { cognitive: 0, stakes: 0, time_pressure: 0, social: 0, uncertainty: 0, emotion: 0 },
        'Aktivitas rutin setelah jam kerja.',
      ),
      time_hint: { fixed_start: null, deadline: null },
      outside_work_hours: true,
      scheduled_start: '17:30',
      scheduled_end: '17:55',
      source_quote: 'pulang kerja mau beli galon sama buah',
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    },
  ];

  const buildHistoryPlan = (
    id: string,
    date: string,
    summary: string,
    rawDump: string,
    specs: Array<{ title: string; type: 'main' | 'side'; load: MentalLoadLevel; mins: number; done: boolean }>,
  ): PlanHistoryItem => {
    const tasks: PlanTask[] = specs.map((spec, idx) => ({
      id: `${id}-t-${idx + 1}`,
      plan_id: id,
      source: 'ai',
      title: spec.title,
      task_type: spec.type,
      priority_score: Number((0.85 - idx * 0.12).toFixed(2)),
      priority_rank: idx + 1,
      mental_load: spec.load,
      mental_load_label: getMentalLoadLabel(spec.load),
      estimated_minutes: spec.mins,
      factors: null,
      time_hint: { fixed_start: null, deadline: null },
      outside_work_hours: false,
      scheduled_start: null,
      scheduled_end: null,
      source_quote: spec.title,
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: spec.done ? 'done' : 'todo',
      completed_at: spec.done ? `${date}T15:00:00.000Z` : null,
    }));

    return {
      id,
      plan_date: date,
      ai_status: 'ok',
      ai_summary: summary,
      clarifying_questions: [],
      capacity: computeCapacity(tasks, availableMinutes),
      main_tasks: tasks.filter((t) => t.task_type === 'main'),
      side_tasks: tasks.filter((t) => t.task_type === 'side'),
      created_at: `${date}T08:30:00.000Z`,
      updated_at: `${date}T16:00:00.000Z`,
      raw_dump: rawDump,
    };
  };

  const todayAllTasks = [...todayMainTasks, ...todaySideTasks];
  const todayPlan: PlanHistoryItem = {
    id: todayPlanId,
    plan_date: todayIso,
    ai_status: 'ok',
    ai_summary:
      'Oke Raka, aku sudah pilah jadi 3 fokus utama supaya energimu aman. Bereskan slide presentasi lebih dulu ya.',
    clarifying_questions: [],
    capacity: computeCapacity(todayAllTasks, availableMinutes),
    main_tasks: todayMainTasks,
    side_tasks: todaySideTasks,
    created_at: nowIso,
    updated_at: nowIso,
    raw_dump:
      'Hari ini agak padat, harus rapikan 3 slide inti presentasi klien sebelum jam 2 siang, lanjut review progres sprint bareng tim backend, jangan lupa bayar tagihan internet kos sebelum sore, balas email HR soal jadwal check-in, dan pulang kerja mau beli galon sama buah.',
  };

  const plans: PlanHistoryItem[] = [
    todayPlan,
    buildHistoryPlan(
      'demo-plan-d1',
      yesterdayIso,
      'Fokus kemarin berjalan rapi dan ritme sore tetap terjaga.',
      'Kemarin beresin desain halaman profil, rapat mingguan, dan catat agenda belanja.',
      [
        { title: 'Finalisasi desain halaman profil', type: 'main', load: 3, mins: 60, done: true },
        { title: 'Rapat evaluasi mingguan tim', type: 'main', load: 3, mins: 45, done: true },
        { title: 'Rapikan dokumen catatan rapat', type: 'side', load: 1, mins: 20, done: true },
      ],
    ),
    buildHistoryPlan(
      'demo-plan-d2',
      twoDaysAgoIso,
      'Hari yang cukup padat tapi tetap terkendali dengan jeda siang.',
      'Perlu debug API integrasi dan siapkan bahan diskusi produk.',
      [
        { title: 'Perbaiki bug endpoint sinkronisasi', type: 'main', load: 4, mins: 75, done: true },
        { title: 'Siapkan poin diskusi fitur baru', type: 'main', load: 3, mins: 40, done: true },
        { title: 'Bersihkan kotak masuk email kerja', type: 'side', load: 2, mins: 20, done: false },
      ],
    ),
    buildHistoryPlan(
      'demo-plan-d3',
      threeDaysAgoIso,
      'Langkah kecil di awal pekan sudah cukup untuk menjaga momentum.',
      'Susun target minggu ini dan rapikan folder kerja.',
      [
        { title: 'Susun daftar prioritas mingguan', type: 'main', load: 2, mins: 30, done: true },
        { title: 'Rapikan struktur folder proyek', type: 'side', load: 1, mins: 25, done: true },
      ],
    ),
  ];

  return { user, onboarding, plans };
}

function readDemoState(): DemoState {
  try {
    const raw = window.localStorage.getItem(DEMO_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && parsed.user && parsed.onboarding && Array.isArray(parsed.plans)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to freshly seeded demo state.
  }
  const fresh = createInitialDemoState();
  writeDemoState(fresh);
  return fresh;
}

function writeDemoState(state: DemoState): void {
  try {
    window.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in demo mode.
  }
}

function buildDemoLoadPoints(todayIso: string, values: number[]): SharedLoadDayPoint[] {
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return values.map((load, idx) => {
    const date = shiftIsoDate(todayIso, idx - values.length);
    const parsed = new Date(`${date}T00:00:00Z`);
    const dayLabel = dayNames[parsed.getUTCDay()] ?? 'Sen';
    return {
      date,
      day_label: dayLabel,
      load_level: load,
    };
  });
}

function createInitialPsychologistDemoState(): PsychologistDemoState {
  const timezone = 'Asia/Jakarta';
  const todayIso = getTodayIsoDate(timezone);
  const tomorrowIso = shiftIsoDate(todayIso, 1);
  const inTwoDaysIso = shiftIsoDate(todayIso, 2);
  const inThreeDaysIso = shiftIsoDate(todayIso, 3);
  const twoDaysAgoIso = shiftIsoDate(todayIso, -2);
  const fourDaysAgoIso = shiftIsoDate(todayIso, -4);
  const nowIso = new Date().toISOString();

  const user: PublicUser = {
    id: 'demo-psy-user-0001',
    nama: 'Dr. Nadia Larasati, M.Psi. (Demo)',
    usn: 'dr_nadia_demo',
    email: 'demo-psikolog@uwind.local',
    timezone,
    role: 'worker',
    account_role: 'psychologist',
    piko_nickname: null,
    personal_focus: null,
    avatar_id: 'avatar-01',
    nudges_enabled: false,
    email_verified: true,
    email_verified_at: nowIso,
    auth_providers: ['password'],
    last_login_at: nowIso,
    created_at: nowIso,
  };

  const profile: PsychologistProfileDto = {
    id: 'demo-psy-profile-0001',
    user_id: user.id,
    display_name: 'Dr. Nadia Larasati, M.Psi.',
    full_title: 'Dr. Nadia Larasati, M.Psi., Psikolog Klinis',
    category: 'stres_kerja',
    sipp_number: 'SIPP 0482-19-2-1',
    education: 'Magister Psikologi Profesi Klinis · Universitas Indonesia',
    languages: 'Indonesia & Inggris',
    formats: ['video', 'chat'],
    summary:
      'Bantu urai tekanan deadline kerja, kelelahan emosional, dan susun batas istirahat sehat.',
    approach:
      'Pendekatan CBT & Acceptance Therapy untuk mengurai stres kerja dan kelelahan emosional dengan langkah realistis sesuai kapasitas energi harianmu.',
    suitable_for: [
      'Merasa lelah terus meski sudah libur akhir pekan.',
      'Susah berhenti memikirkan kerjaan setelah jam pulang.',
      'Butuh ruang aman untuk menyusun batas diri tanpa rasa bersalah.',
    ],
    avatar_url: '/care/mascots/psikolog-1.png',
    availability: {
      days: [1, 2, 3, 4, 5, 6],
      slots: ['10:00', '13:00', '14:00', '16:00', '19:00'],
    },
    is_accepting_bookings: true,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const loadPointsA = buildDemoLoadPoints(todayIso, [3, 4, 4, 5, 4, 3, 4]);
  const loadPointsB = buildDemoLoadPoints(todayIso, [2, 3, 3, 4, 4, 3, 3]);

  const bookings: CareBookingPsychologistDto[] = [
    {
      id: 'demo-booking-1',
      ref_code: '#UW-CARE-401',
      client_id: 'demo-client-1',
      client_name: 'Raka Pratama',
      client_email: 'raka.pratama@mail.local',
      format: 'video',
      session_date: tomorrowIso,
      time_start: '14:00',
      time_end: '14:50',
      client_note:
        'Belakangan susah tidur karena kepikiran deadline sprint dan sering merasa bersalah kalau ambil istirahat sore.',
      share_weekly_load: true,
      shared_load_snapshot: {
        days_recorded: 7,
        average_load: 3.9,
        peak_day: loadPointsA[3]?.day_label ?? 'Rab',
        peak_load: 5,
        points: loadPointsA,
      },
      status: 'pending',
      meeting_link: null,
      psychologist_response_note: '',
      clinical_notes: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'demo-booking-2',
      ref_code: '#UW-CARE-402',
      client_id: 'demo-client-2',
      client_name: 'Salsa Maharani',
      client_email: 'salsa.m@mail.local',
      format: 'chat',
      session_date: inTwoDaysIso,
      time_start: '19:00',
      time_end: '19:50',
      client_note:
        'Ingin diskusi cara menghadapi tekanan skripsi sambil magang paruh waktu agar tidak burnout lagi.',
      share_weekly_load: false,
      shared_load_snapshot: null,
      status: 'pending',
      meeting_link: null,
      psychologist_response_note: '',
      clinical_notes: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'demo-booking-3',
      ref_code: '#UW-CARE-398',
      client_id: 'demo-client-3',
      client_name: 'Dimas Wijaya',
      client_email: 'dimas.w@mail.local',
      format: 'video',
      session_date: todayIso,
      time_start: '16:00',
      time_end: '16:50',
      client_note:
        'Lanjutan sesi minggu lalu untuk evaluasi batas jam kerja dan latihan grounding saat cemas malam.',
      share_weekly_load: true,
      shared_load_snapshot: {
        days_recorded: 7,
        average_load: 3.1,
        peak_day: loadPointsB[3]?.day_label ?? 'Kam',
        peak_load: 4,
        points: loadPointsB,
      },
      status: 'confirmed',
      meeting_link: 'https://meet.uwind.app/care/uwcare398',
      psychologist_response_note:
        'Ruang sesi sudah siap. Kamera boleh dimatikan di 10 menit awal kalau masih butuh penyesuaian.',
      clinical_notes:
        'Sesi awal menunjukkan pemicu utama cemas berasal dari pesan kerja larut malam. Fokus hari ini: cek implementasi jam tutup notifikasi.',
      created_at: fourDaysAgoIso,
      updated_at: nowIso,
    },
    {
      id: 'demo-booking-4',
      ref_code: '#UW-CARE-405',
      client_id: 'demo-client-4',
      client_name: 'Alya Putri',
      client_email: 'alya.putri@mail.local',
      format: 'chat',
      session_date: inThreeDaysIso,
      time_start: '10:00',
      time_end: '10:50',
      client_note: 'Butuh teman diskusi untuk menyusun ulang ekspektasi di tempat kerja baru.',
      share_weekly_load: false,
      shared_load_snapshot: null,
      status: 'confirmed',
      meeting_link: 'https://meet.uwind.app/care/uwcare405',
      psychologist_response_note: 'Jadwal terkonfirmasi. Sampai jumpa di ruang chat terstruktur.',
      clinical_notes: '',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'demo-booking-5',
      ref_code: '#UW-CARE-389',
      client_id: 'demo-client-5',
      client_name: 'Bagas Prakoso',
      client_email: 'bagas.p@mail.local',
      format: 'video',
      session_date: twoDaysAgoIso,
      time_start: '13:00',
      time_end: '13:50',
      client_note: 'Susah fokus karena overthinking evaluasi kinerja kuartal.',
      share_weekly_load: true,
      shared_load_snapshot: {
        days_recorded: 7,
        average_load: 3.6,
        peak_day: 'Sel',
        peak_load: 4,
        points: loadPointsB,
      },
      status: 'completed',
      meeting_link: 'https://meet.uwind.app/care/uwcare389',
      psychologist_response_note: 'Terima kasih sudah berbagi hari ini, Bagas.',
      clinical_notes:
        'Latihan cognitive reframing berjalan baik. Klien sepakat membagi target harian maksimal 3 tugas inti dan menjadwalkan jeda rehat siang.',
      created_at: fourDaysAgoIso,
      updated_at: twoDaysAgoIso,
    },
    {
      id: 'demo-booking-6',
      ref_code: '#UW-CARE-381',
      client_id: 'demo-client-6',
      client_name: 'Nisa Ramadhani',
      client_email: 'nisa.r@mail.local',
      format: 'chat',
      session_date: fourDaysAgoIso,
      time_start: '16:00',
      time_end: '16:50',
      client_note: 'Ingin menjadwalkan ulang ke pekan depan karena ada kegiatan kampus mendadak.',
      share_weekly_load: false,
      shared_load_snapshot: null,
      status: 'cancelled',
      meeting_link: null,
      psychologist_response_note: '',
      clinical_notes: '',
      created_at: fourDaysAgoIso,
      updated_at: fourDaysAgoIso,
    },
  ];

  return { user, profile, bookings };
}

function readPsychologistDemoState(): PsychologistDemoState {
  try {
    const raw = window.localStorage.getItem(DEMO_PSY_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PsychologistDemoState;
      if (parsed && parsed.user && parsed.profile && Array.isArray(parsed.bookings)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to freshly seeded psychologist demo state.
  }
  const fresh = createInitialPsychologistDemoState();
  writePsychologistDemoState(fresh);
  return fresh;
}

function writePsychologistDemoState(state: PsychologistDemoState): void {
  try {
    window.localStorage.setItem(DEMO_PSY_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in demo mode.
  }
}

export function isDemoModeActive(): boolean {
  try {
    return window.localStorage.getItem(DEMO_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

export function getDemoRole(): AccountRole {
  try {
    const role = window.localStorage.getItem(DEMO_ROLE_KEY);
    return role === 'psychologist' ? 'psychologist' : 'user';
  } catch {
    return 'user';
  }
}

export function enableDemoSession(
  accountRole: AccountRole = 'user',
): { user: PublicUser; onboarding: OnboardingProfile | null } {
  const normalizedRole: AccountRole = accountRole === 'psychologist' ? 'psychologist' : 'user';
  try {
    window.localStorage.setItem(DEMO_ACTIVE_KEY, '1');
    window.localStorage.setItem(DEMO_ROLE_KEY, normalizedRole);
  } catch {
    if (normalizedRole === 'psychologist') {
      return { user: readPsychologistDemoState().user, onboarding: null };
    }
    const state = readDemoState();
    return { user: state.user, onboarding: state.onboarding };
  }
  if (normalizedRole === 'psychologist') {
    const psyState = readPsychologistDemoState();
    return { user: psyState.user, onboarding: null };
  }
  const state = readDemoState();
  return { user: state.user, onboarding: state.onboarding };
}

export function disableDemoSession(): void {
  try {
    window.localStorage.removeItem(DEMO_ACTIVE_KEY);
    window.localStorage.removeItem(DEMO_ROLE_KEY);
  } catch {
    return;
  }
}

export function resetDemoSessionData(): DemoState {
  const fresh = createInitialDemoState();
  writeDemoState(fresh);
  return fresh;
}

export function resetPsychologistDemoData(): PsychologistDemoState {
  const fresh = createInitialPsychologistDemoState();
  writePsychologistDemoState(fresh);
  return fresh;
}

function recalculatePlan(plan: PlanHistoryItem, availableWorkMinutes: number): PlanHistoryItem {
  const allTasks = [...plan.main_tasks, ...plan.side_tasks];
  return {
    ...plan,
    capacity: computeCapacity(allTasks, availableWorkMinutes),
    updated_at: new Date().toISOString(),
  };
}

function toDailyPlan(item: PlanHistoryItem): DailyPlan {
  const { raw_dump: _raw, ...rest } = item;
  return rest;
}

export function demoGetMe(): { user: PublicUser } {
  if (getDemoRole() === 'psychologist') {
    return { user: readPsychologistDemoState().user };
  }
  return { user: readDemoState().user };
}

export function demoGetPsychologistDashboard(): PsychologistDashboardDto {
  const state = readPsychologistDemoState();
  const todayIso = getTodayIsoDate(state.user.timezone || 'Asia/Jakarta');
  const stats: PsychologistDashboardStats = {
    pending_count: state.bookings.filter((b) => b.status === 'pending').length,
    today_count: state.bookings.filter(
      (b) => b.status === 'confirmed' && b.session_date === todayIso,
    ).length,
    upcoming_count: state.bookings.filter(
      (b) => b.status === 'confirmed' && b.session_date >= todayIso,
    ).length,
    completed_count: state.bookings.filter((b) => b.status === 'completed').length,
  };
  return {
    profile: state.profile,
    stats,
    bookings: state.bookings,
  };
}

export function demoUpdatePsychologistBooking(
  bookingId: string,
  payload: UpdatePsychologistBookingPayload,
): { booking: CareBookingPsychologistDto; message: string } | null {
  const state = readPsychologistDemoState();
  const idx = state.bookings.findIndex((b) => b.id === bookingId);
  if (idx === -1) return null;

  const existing = state.bookings[idx]!;
  const nextStatus = payload.status ?? existing.status;
  const slug = existing.ref_code.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const defaultLink = `https://meet.uwind.app/care/${slug}`;
  const nextMeetingLink =
    payload.meeting_link !== undefined
      ? payload.meeting_link
      : nextStatus === 'confirmed'
        ? existing.meeting_link ?? defaultLink
        : existing.meeting_link;

  const updated: CareBookingPsychologistDto = {
    ...existing,
    status: nextStatus,
    meeting_link: nextMeetingLink,
    psychologist_response_note:
      payload.psychologist_response_note !== undefined
        ? payload.psychologist_response_note
        : existing.psychologist_response_note,
    clinical_notes:
      payload.clinical_notes !== undefined ? payload.clinical_notes : existing.clinical_notes,
    updated_at: new Date().toISOString(),
  };

  const nextBookings = [...state.bookings];
  nextBookings[idx] = updated;
  writePsychologistDemoState({ ...state, bookings: nextBookings });

  let message = 'Perubahan sesi tersimpan (Mode Demo).';
  if (payload.status === 'confirmed') {
    message = 'Sesi dikonfirmasi dan tautan ruang privat siap digunakan (Mode Demo).';
  } else if (payload.status === 'declined') {
    message = 'Permintaan sesi ditolak (Mode Demo).';
  } else if (payload.status === 'completed') {
    message = 'Sesi ditandai selesai dan masuk ke arsip klinis (Mode Demo).';
  }

  return { booking: updated, message };
}

export function demoUpdatePsychologistProfile(
  payload: UpdatePsychologistProfilePayload,
): { profile: PsychologistProfileDto; message: string } {
  const state = readPsychologistDemoState();
  const nextProfile: PsychologistProfileDto = {
    ...state.profile,
    display_name: payload.display_name ?? state.profile.display_name,
    full_title: payload.full_title ?? state.profile.full_title,
    category: payload.category ?? state.profile.category,
    sipp_number: payload.sipp_number ?? state.profile.sipp_number,
    education: payload.education ?? state.profile.education,
    languages: payload.languages ?? state.profile.languages,
    formats: payload.formats ?? state.profile.formats,
    summary: payload.summary ?? state.profile.summary,
    approach: payload.approach ?? state.profile.approach,
    suitable_for: payload.suitable_for ?? state.profile.suitable_for,
    avatar_url: payload.avatar_url ?? state.profile.avatar_url,
    is_accepting_bookings:
      payload.is_accepting_bookings !== undefined
        ? payload.is_accepting_bookings
        : state.profile.is_accepting_bookings,
    availability: payload.availability ?? state.profile.availability,
    updated_at: new Date().toISOString(),
  };

  const nextUser: PublicUser = {
    ...state.user,
    nama: nextProfile.display_name,
  };

  writePsychologistDemoState({
    ...state,
    user: nextUser,
    profile: nextProfile,
  });

  return {
    profile: nextProfile,
    message: 'Profil dan jadwal praktik diperbarui (Mode Demo).',
  };
}

export function demoUpdateProfile(payload: {
  nama: string;
  piko_nickname?: string | null;
  personal_focus?: string | null;
  avatar_id?: PublicUser['avatar_id'];
  role?: PublicUser['role'];
}): { user: PublicUser; message: string } {
  const state = readDemoState();
  const nextUser: PublicUser = {
    ...state.user,
    nama: payload.nama,
    piko_nickname: payload.piko_nickname ?? state.user.piko_nickname,
    personal_focus: payload.personal_focus ?? state.user.personal_focus,
    avatar_id: payload.avatar_id ?? state.user.avatar_id,
    role: payload.role !== undefined ? payload.role : state.user.role,
  };
  const nextState: DemoState = {
    ...state,
    user: nextUser,
    onboarding: {
      ...state.onboarding,
      role: nextUser.role,
    },
  };
  writeDemoState(nextState);
  return { user: nextUser, message: 'Profil demo berhasil diperbarui.' };
}

export function demoGetOnboarding(): { profile: OnboardingProfile } {
  return { profile: readDemoState().onboarding };
}

export function demoSaveOnboarding(payload: UpsertOnboardingPayload): { profile: OnboardingProfile } {
  const state = readDemoState();
  const available = computeAvailableMinutes(payload.work_start, payload.work_end, payload.breaks);
  const nextProfile: OnboardingProfile = {
    ...state.onboarding,
    work_start: payload.work_start,
    work_end: payload.work_end,
    breaks: payload.breaks,
    work_days: payload.work_days ?? state.onboarding.work_days,
    stretch_interval_minutes: payload.stretch_interval_minutes ?? state.onboarding.stretch_interval_minutes,
    available_work_minutes: available,
    role: payload.role !== undefined ? payload.role : state.onboarding.role,
    timezone: payload.timezone ?? state.onboarding.timezone,
    nudges_enabled: payload.nudges_enabled ?? state.onboarding.nudges_enabled,
    onboarding_completed: true,
    onboarding_completed_at: state.onboarding.onboarding_completed_at ?? new Date().toISOString(),
  };

  const nextPlans = state.plans.map((p) => recalculatePlan(p, available));
  writeDemoState({
    ...state,
    user: {
      ...state.user,
      role: nextProfile.role,
      timezone: nextProfile.timezone,
      nudges_enabled: nextProfile.nudges_enabled,
    },
    onboarding: nextProfile,
    plans: nextPlans,
  });
  return { profile: nextProfile };
}

export function demoGetPlanByDate(date: string): { plan: DailyPlan } | null {
  const state = readDemoState();
  const found = state.plans.find((p) => p.plan_date === date);
  return found ? { plan: toDailyPlan(found) } : null;
}

export function demoGetPlanHistory(params?: {
  start?: string;
  end?: string;
  limit?: number;
}): { items: PlanHistoryItem[] } {
  const state = readDemoState();
  let filtered = [...state.plans].sort((a, b) => b.plan_date.localeCompare(a.plan_date));
  if (params?.start) {
    filtered = filtered.filter((p) => p.plan_date >= params.start!);
  }
  if (params?.end) {
    filtered = filtered.filter((p) => p.plan_date <= params.end!);
  }
  if (params?.limit !== undefined) {
    filtered = filtered.slice(0, params.limit);
  }
  return { items: filtered };
}

export function demoGeneratePlan(payload: GeneratePlanPayload): { plan: DailyPlan } {
  const state = readDemoState();
  const available = state.onboarding.available_work_minutes ?? 420;
  const planId = makeUuidLike('plan');
  const nowIso = new Date().toISOString();

  const segments = payload.raw_dump
    .split(/[\n.!?;]+|(?:,\s*(?:terus|lalu|sama|kemudian|dan)\s+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4)
    .slice(0, 6);

  const taskInputs =
    segments.length > 0 ? segments : [payload.raw_dump.trim().slice(0, 120)];

  const tasks: PlanTask[] = taskInputs.map((segment, index) => {
    const taskType = index < 3 ? 'main' : 'side';
    const cleanTitle = segment.charAt(0).toUpperCase() + segment.slice(1, 110);
    const mentalLoad: MentalLoadLevel = index === 0 ? 4 : index < 3 ? 3 : 2;
    const mins = index === 0 ? 45 : index < 3 ? 30 : 20;

    return {
      id: makeUuidLike('task'),
      plan_id: planId,
      source: 'ai',
      title: cleanTitle,
      task_type: taskType,
      priority_score: Number((0.9 - index * 0.1).toFixed(2)),
      priority_rank: index < 3 ? index + 1 : index - 2,
      mental_load: mentalLoad,
      mental_load_label: getMentalLoadLabel(mentalLoad),
      estimated_minutes: mins,
      factors: buildFactors(
        {
          cognitive: index === 0 ? 2 : 1,
          stakes: index < 2 ? 2 : 1,
          time_pressure: 1,
          social: 0,
          uncertainty: index === 0 ? 1 : 0,
          emotion: 0,
        },
        `Diekstrak dari curhat demo: "${segment.slice(0, 70)}"`,
      ),
      time_hint: { fixed_start: null, deadline: null },
      outside_work_hours: false,
      scheduled_start: null,
      scheduled_end: null,
      source_quote: segment,
      ai_confidence: 'high',
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    };
  });

  const newPlan: PlanHistoryItem = {
    id: planId,
    plan_date: payload.plan_date,
    ai_status: 'ok',
    ai_summary:
      'Ini simulasi hasil pemilahan mode demo dari ceritamu. Kamu bisa langsung coba atur prioritas, timer fokus, dan rehat.',
    clarifying_questions: [],
    capacity: computeCapacity(tasks, available),
    main_tasks: tasks.filter((t) => t.task_type === 'main'),
    side_tasks: tasks.filter((t) => t.task_type === 'side'),
    created_at: nowIso,
    updated_at: nowIso,
    raw_dump: payload.raw_dump,
  };

  const remaining = state.plans.filter((p) => p.plan_date !== payload.plan_date);
  writeDemoState({
    ...state,
    plans: [newPlan, ...remaining],
  });

  return { plan: toDailyPlan(newPlan) };
}

export function demoCreateManualPlan(payload: CreateManualPlanPayload): { plan: DailyPlan } {
  const state = readDemoState();
  const available = state.onboarding.available_work_minutes ?? 420;
  const planId = makeUuidLike('plan');
  const nowIso = new Date().toISOString();

  let mainRank = 1;
  let sideRank = 1;
  const tasks: PlanTask[] = payload.tasks.map((item) => {
    const rank = item.task_type === 'main' ? mainRank++ : sideRank++;
    return {
      id: makeUuidLike('task'),
      plan_id: planId,
      source: 'manual',
      title: item.title,
      task_type: item.task_type,
      priority_score: item.task_type === 'main' ? 0.85 : 0.45,
      priority_rank: rank,
      mental_load: item.mental_load,
      mental_load_label: getMentalLoadLabel(item.mental_load),
      estimated_minutes: item.estimated_minutes,
      factors: null,
      time_hint: { fixed_start: null, deadline: null },
      outside_work_hours: false,
      scheduled_start: null,
      scheduled_end: null,
      source_quote: null,
      ai_confidence: null,
      overrides: { mental_load: false, estimated_minutes: false, task_type: false },
      status: 'todo',
      completed_at: null,
    };
  });

  const newPlan: PlanHistoryItem = {
    id: planId,
    plan_date: payload.plan_date,
    ai_status: 'ok',
    ai_summary: 'Rencana manualmu sudah tersimpan di mode demo.',
    clarifying_questions: [],
    capacity: computeCapacity(tasks, available),
    main_tasks: tasks.filter((t) => t.task_type === 'main'),
    side_tasks: tasks.filter((t) => t.task_type === 'side'),
    created_at: nowIso,
    updated_at: nowIso,
    raw_dump: '',
  };

  const remaining = state.plans.filter((p) => p.plan_date !== payload.plan_date);
  writeDemoState({ ...state, plans: [newPlan, ...remaining] });
  return { plan: toDailyPlan(newPlan) };
}

export function demoCreateManualTask(
  planId: string,
  payload: CreateManualTaskPayload,
): { task: PlanTask; capacity: CapacitySummary; warnings: ScheduleWarning[] } | null {
  const state = readDemoState();
  const planIdx = state.plans.findIndex((p) => p.id === planId);
  if (planIdx === -1) return null;

  const targetPlan = state.plans[planIdx]!;
  const available = state.onboarding.available_work_minutes ?? targetPlan.capacity.available_work_minutes;
  const list = payload.task_type === 'main' ? targetPlan.main_tasks : targetPlan.side_tasks;

  const task: PlanTask = {
    id: makeUuidLike('task'),
    plan_id: planId,
    source: 'manual',
    title: payload.title,
    task_type: payload.task_type,
    priority_score: payload.task_type === 'main' ? 0.8 : 0.4,
    priority_rank: list.length + 1,
    mental_load: payload.mental_load,
    mental_load_label: getMentalLoadLabel(payload.mental_load),
    estimated_minutes: payload.estimated_minutes,
    factors: null,
    time_hint: {
      fixed_start: payload.hint_fixed_start ?? null,
      deadline: payload.hint_deadline ?? null,
    },
    outside_work_hours: Boolean(payload.outside_work_hours),
    scheduled_start: payload.scheduled_start ?? null,
    scheduled_end: payload.scheduled_end ?? null,
    source_quote: null,
    ai_confidence: null,
    overrides: { mental_load: false, estimated_minutes: false, task_type: false },
    status: 'todo',
    completed_at: null,
  };

  const nextPlan = recalculatePlan(
    {
      ...targetPlan,
      main_tasks:
        payload.task_type === 'main' ? [...targetPlan.main_tasks, task] : targetPlan.main_tasks,
      side_tasks:
        payload.task_type === 'side' ? [...targetPlan.side_tasks, task] : targetPlan.side_tasks,
    },
    available,
  );

  const nextPlans = [...state.plans];
  nextPlans[planIdx] = nextPlan;
  writeDemoState({ ...state, plans: nextPlans });
  return { task, capacity: nextPlan.capacity, warnings: [] };
}

export function demoUpdateTask(
  taskId: string,
  payload: UpdateTaskPayload,
): { task: PlanTask; capacity: CapacitySummary; warnings: ScheduleWarning[] } | null {
  const state = readDemoState();
  const available = state.onboarding.available_work_minutes ?? 420;

  for (let pIdx = 0; pIdx < state.plans.length; pIdx++) {
    const plan = state.plans[pIdx]!;
    const allTasks = [...plan.main_tasks, ...plan.side_tasks];
    const existing = allTasks.find((t) => t.id === taskId);
    if (!existing) continue;

    const nextType = payload.task_type ?? existing.task_type;
    const nextLoad = payload.mental_load ?? existing.mental_load;
    const nextStatus = payload.status ?? existing.status;
    const updatedTask: PlanTask = {
      ...existing,
      title: payload.title ?? existing.title,
      task_type: nextType,
      mental_load: nextLoad,
      mental_load_label: getMentalLoadLabel(nextLoad),
      estimated_minutes: payload.estimated_minutes ?? existing.estimated_minutes,
      outside_work_hours: payload.outside_work_hours ?? existing.outside_work_hours,
      scheduled_start:
        payload.scheduled_start !== undefined ? payload.scheduled_start : existing.scheduled_start,
      scheduled_end:
        payload.scheduled_end !== undefined ? payload.scheduled_end : existing.scheduled_end,
      status: nextStatus,
      completed_at:
        nextStatus === 'done'
          ? existing.completed_at ?? new Date().toISOString()
          : null,
      overrides: {
        mental_load: existing.overrides.mental_load || payload.mental_load !== undefined,
        estimated_minutes:
          existing.overrides.estimated_minutes || payload.estimated_minutes !== undefined,
        task_type: existing.overrides.task_type || payload.task_type !== undefined,
      },
    };

    let nextMain: PlanTask[];
    let nextSide: PlanTask[];

    if (nextType === existing.task_type) {
      nextMain = plan.main_tasks
        .map((t) => (t.id === taskId ? updatedTask : t))
        .map((t, idx) => ({ ...t, priority_rank: idx + 1 }));
      nextSide = plan.side_tasks
        .map((t) => (t.id === taskId ? updatedTask : t))
        .map((t, idx) => ({ ...t, priority_rank: idx + 1 }));
    } else {
      const remainingOthers = allTasks.filter((t) => t.id !== taskId);
      nextMain = [
        ...remainingOthers.filter((t) => t.task_type === 'main'),
        ...(updatedTask.task_type === 'main' ? [updatedTask] : []),
      ].map((t, idx) => ({ ...t, priority_rank: idx + 1 }));

      nextSide = [
        ...remainingOthers.filter((t) => t.task_type === 'side'),
        ...(updatedTask.task_type === 'side' ? [updatedTask] : []),
      ].map((t, idx) => ({ ...t, priority_rank: idx + 1 }));
    }

    const nextPlan = recalculatePlan(
      {
        ...plan,
        main_tasks: nextMain,
        side_tasks: nextSide,
      },
      available,
    );

    const nextPlans = [...state.plans];
    nextPlans[pIdx] = nextPlan;
    writeDemoState({ ...state, plans: nextPlans });
    const persistedTask =
      [...nextPlan.main_tasks, ...nextPlan.side_tasks].find((t) => t.id === taskId) ?? updatedTask;
    return { task: persistedTask, capacity: nextPlan.capacity, warnings: [] };
  }

  return null;
}

export function demoReorderTasks(
  planId: string,
  taskType: 'main' | 'side',
  orderedTaskIds: string[],
): { plan: DailyPlan } | null {
  const state = readDemoState();
  const planIdx = state.plans.findIndex((p) => p.id === planId);
  if (planIdx === -1) return null;
  const plan = state.plans[planIdx]!;
  const sourceList = taskType === 'main' ? plan.main_tasks : plan.side_tasks;
  const byId = new Map(sourceList.map((t) => [t.id, t]));
  const ordered: PlanTask[] = [];
  for (const id of orderedTaskIds) {
    const found = byId.get(id);
    if (found && !ordered.some((item) => item.id === id)) {
      ordered.push(found);
    }
  }
  for (const item of sourceList) {
    if (!ordered.some((existing) => existing.id === item.id)) {
      ordered.push(item);
    }
  }
  const ranked = ordered.map((t, idx) => ({ ...t, priority_rank: idx + 1 }));
  const nextPlan: PlanHistoryItem = {
    ...plan,
    main_tasks: taskType === 'main' ? ranked : plan.main_tasks,
    side_tasks: taskType === 'side' ? ranked : plan.side_tasks,
    updated_at: new Date().toISOString(),
  };
  const nextPlans = [...state.plans];
  nextPlans[planIdx] = nextPlan;
  writeDemoState({ ...state, plans: nextPlans });
  return { plan: nextPlan };
}

export function demoDeleteTask(taskId: string): { deleted: true; capacity: CapacitySummary } | null {
  const state = readDemoState();
  const available = state.onboarding.available_work_minutes ?? 420;

  for (let pIdx = 0; pIdx < state.plans.length; pIdx++) {
    const plan = state.plans[pIdx]!;
    const hasTask =
      plan.main_tasks.some((t) => t.id === taskId) ||
      plan.side_tasks.some((t) => t.id === taskId);
    if (!hasTask) continue;

    const nextPlan = recalculatePlan(
      {
        ...plan,
        main_tasks: plan.main_tasks.filter((t) => t.id !== taskId),
        side_tasks: plan.side_tasks.filter((t) => t.id !== taskId),
      },
      available,
    );

    const nextPlans = [...state.plans];
    nextPlans[pIdx] = nextPlan;
    writeDemoState({ ...state, plans: nextPlans });
    return { deleted: true, capacity: nextPlan.capacity };
  }

  return null;
}

export function demoClearAllPlans(): { cleared: true; deleted_plans: number; message: string } {
  const state = readDemoState();
  const count = state.plans.length;
  writeDemoState({ ...state, plans: [] });
  return {
    cleared: true,
    deleted_plans: count,
    message: 'Seluruh rencana demo berhasil dibersihkan.',
  };
}

export function demoExportUserData(): {
  exported_at: string;
  user: PublicUser;
  onboarding: OnboardingProfile | null;
  plans: Array<DailyPlan & { raw_dump: string }>;
} {
  const state = readDemoState();
  return {
    exported_at: new Date().toISOString(),
    user: state.user,
    onboarding: state.onboarding,
    plans: state.plans,
  };
}
