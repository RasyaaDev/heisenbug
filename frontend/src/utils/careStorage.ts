export type CareCategoryId = 'all' | 'stres_kerja' | 'burnout' | 'akademik' | 'cemas_tidur';
export type CareSessionFormat = 'video' | 'chat';
export type CareBookingStatus = 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'declined';

export interface PsychologistProfile {
  id: string;
  name: string;
  fullName: string;
  category: Exclude<CareCategoryId, 'all'>;
  categoryTag: string;
  profileTag: string;
  tagBg: string;
  tagInk: string;
  avatarBg: string;
  avatar: string;
  metaLine: string;
  formats: CareSessionFormat[];
  summary: string;
  approach: string;
  suitableFor: [string, string, string];
  education: string;
  sippNote: string;
  languages: string;
  defaultSlotOffsetDays: number;
  defaultSlotTime: string;
  availability?: { days: number[]; slots: string[] };
  bookedSlots?: Array<{ date: string; time_start: string }>;
}

export interface CareSlotOption {
  start: string;
  end: string;
  group: 'pagi' | 'siang' | 'sore_malam';
  full?: boolean;
}

export interface CareDateOption {
  isoDate: string;
  shortDay: string;
  dayNum: string;
  fullLabel: string;
  slotsAvailable: number;
  status: 'open' | 'full' | 'off';
  slots: CareSlotOption[];
}

export interface CareCalendarCell {
  isoDate: string;
  dayNumber: number;
  status: 'past' | 'off' | 'full' | 'open';
  slots: CareSlotOption[];
  slotsAvailable: number;
  isToday: boolean;
}

export interface CareMonthCalendar {
  year: number;
  monthIndex: number;
  label: string;
  leadingEmptyDays: number;
  cells: CareCalendarCell[];
}

export interface CareBooking {
  id: string;
  refCode: string;
  psychologistId: string;
  format: CareSessionFormat;
  dateIso: string;
  timeStart: string;
  timeEnd: string;
  note: string;
  shareWeeklyLoad: boolean;
  status: CareBookingStatus;
  createdAt: string;
  reflectionNote?: string;
  meetingLink?: string | null;
  psychologistResponseNote?: string;
  source?: 'api' | 'local';
}

const CARE_BOOKINGS_KEY = 'uwind_care_bookings_v1';

export const PSYCHOLOGIST_CATALOG: readonly PsychologistProfile[] = [
  {
    id: 'psy-1',
    name: 'Psikolog Mitra 1 (Contoh), M.Psi.',
    fullName: 'Psikolog Mitra 1 (Contoh), M.Psi., Psikolog Klinis',
    category: 'stres_kerja',
    categoryTag: 'Khusus Stres Kerja',
    profileTag: 'Khusus Stres Kerja & Burnout',
    tagBg: '#E4F2EC',
    tagInk: '#234A42',
    avatarBg: '#E9F4EF',
    avatar: '/care/mascots/psikolog-1.png',
    metaLine: 'SIPP Terverifikasi · Video & Chat · 50 mnt',
    formats: ['video', 'chat'],
    summary: 'Bantu urai tekanan deadline kerja dan bikin batas waktu istirahat.',
    approach:
      'Pendekatan CBT & Acceptance Therapy untuk mengurai stres kerja dan kelelahan emosional dengan langkah realistis sesuai kapasitas energimu.',
    suitableFor: [
      'Merasa lelah terus meski sudah libur akhir pekan.',
      'Susah berhenti mikirin kerjaan setelah jam pulang.',
      'Butuh ruang aman buat susun batas diri tanpa rasa bersalah.',
    ],
    education: 'Magister Psikologi Profesi Klinis [Universitas Mitra]',
    sippNote: 'SIPP [Nomor Resmi Terverifikasi]',
    languages: 'Indonesia & Inggris',
    defaultSlotOffsetDays: 2,
    defaultSlotTime: '16:00',
  },
  {
    id: 'psy-2',
    name: 'Psikolog Mitra 2 (Contoh), M.Psi.',
    fullName: 'Psikolog Mitra 2 (Contoh), M.Psi., Psikolog Klinis',
    category: 'burnout',
    categoryTag: 'Khusus Burnout',
    profileTag: 'Khusus Burnout & Pemulihan Energi',
    tagBg: '#FBF0D9',
    tagInk: '#7A5216',
    avatarBg: '#FAF1DF',
    avatar: '/care/mascots/psikolog-2.png',
    metaLine: 'SIPP Terverifikasi · Video & Chat · 50 mnt',
    formats: ['video', 'chat'],
    summary: 'Fokus memulihkan energi saat burnout, perfeksionisme, dan capek mental.',
    approach:
      'Pendekatan Compassion-Focused Therapy & manajemen energi untuk membantu keluar dari kelelahan berkepanjangan dan standar perfeksionis yang menguras.',
    suitableFor: [
      'Bangun pagi sudah terasa berat dan kehilangan semangat kerja.',
      'Sering merasa pencapaian belum pernah cukup meski sudah maksimal.',
      'Ingin menyusun ulang ritme harian agar tidak kembali burnout.',
    ],
    education: 'Magister Psikologi Profesi Klinis [Universitas Mitra]',
    sippNote: 'SIPP [Nomor Resmi Terverifikasi]',
    languages: 'Indonesia',
    defaultSlotOffsetDays: 3,
    defaultSlotTime: '14:00',
  },
  {
    id: 'psy-3',
    name: 'Psikolog Mitra 3 (Contoh), M.Psi.',
    fullName: 'Psikolog Mitra 3 (Contoh), M.Psi., Psikolog Pendidikan & Klinis',
    category: 'akademik',
    categoryTag: 'Khusus Akademik',
    profileTag: 'Khusus Akademik & Transisi Karier',
    tagBg: '#E4F2F7',
    tagInk: '#1B4F61',
    avatarBg: '#E8F3F7',
    avatar: '/care/mascots/psikolog-3.png',
    metaLine: 'SIPP Terverifikasi · Video Call · 50 mnt',
    formats: ['video'],
    summary: 'Pendampingan stres skripsi, tugas akhir, dan ritme kuliah sambil kerja.',
    approach:
      'Pendekatan Solution-Focused Brief Therapy untuk memecah kebuntuan akademik, kecemasan bimbingan, serta keseimbangan kuliah dan pekerjaan.',
    suitableFor: [
      'Menunda skripsi atau tugas besar karena merasa terlalu kewalahan.',
      'Kewalahan membagi fokus antara kelas, organisasi, dan kerja paruh waktu.',
      'Sering membandingkan progres diri sendiri dengan teman sebaya.',
    ],
    education: 'Magister Psikologi Profesi [Universitas Mitra]',
    sippNote: 'SIPP [Nomor Resmi Terverifikasi]',
    languages: 'Indonesia & Inggris',
    defaultSlotOffsetDays: 4,
    defaultSlotTime: '10:00',
  },
  {
    id: 'psy-4',
    name: 'Psikolog Mitra 4 (Contoh), M.Psi.',
    fullName: 'Psikolog Mitra 4 (Contoh), M.Psi., Psikolog Klinis Dewasa',
    category: 'cemas_tidur',
    categoryTag: 'Khusus Cemas & Tidur',
    profileTag: 'Khusus Cemas, Overthinking & Tidur',
    tagBg: '#FBECE8',
    tagInk: '#8A3522',
    avatarBg: '#F9ECE9',
    avatar: '/care/mascots/psikolog-4.png',
    metaLine: 'SIPP Terverifikasi · Chat & Video · 50 mnt',
    formats: ['chat', 'video'],
    summary: 'Tenangkan overthinking malam hari, regulasi emosi, dan kualitas tidur.',
    approach:
      'Pendekatan CBT-I (Cognitive Behavioral Therapy for Insomnia) & regulasi sistem saraf untuk membantu pikiran lebih tenang sebelum tidur.',
    suitableFor: [
      'Pikiran sulit berhenti berputar tiap malam menjelang tidur.',
      'Jantung berdebar atau tegang ketika jadwal harian mendadak berubah.',
      'Ingin melatih teknik grounding yang praktis saat cemas muncul.',
    ],
    education: 'Magister Psikologi Profesi Klinis [Universitas Mitra]',
    sippNote: 'SIPP [Nomor Resmi Terverifikasi]',
    languages: 'Indonesia',
    defaultSlotOffsetDays: 5,
    defaultSlotTime: '19:00',
  },
];

const SHORT_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const FULL_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ISO_DAY_SHORT_LABELS: Record<number, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
  7: 'Min',
};
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const FULL_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function parseUtc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function toUtcIso(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPsychologistById(id: string): PsychologistProfile | undefined {
  return PSYCHOLOGIST_CATALOG.find((p) => p.id === id);
}

function addFiftyMin(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Math.min(23 * 60 + 50, (Number(hStr) || 0) * 60 + (Number(mStr) || 0) + 50);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function classifySlotGroup(hhmm: string): 'pagi' | 'siang' | 'sore_malam' {
  const hour = Number(hhmm.split(':')[0] ?? 12);
  if (hour < 12) return 'pagi';
  if (hour < 15) return 'siang';
  return 'sore_malam';
}

export function formatPracticeDaysSummary(days?: number[]): string {
  const normalized = Array.from(
    new Set((days?.length ? days : [1, 2, 3, 4, 5, 6]).filter((d) => d >= 1 && d <= 7)),
  ).sort((a, b) => a - b);

  if (normalized.length === 0) return 'Sen - Sab';
  if (normalized.length === 7) return 'Setiap Hari';

  const isContiguous = normalized.every((day, idx) => idx === 0 || day === normalized[idx - 1]! + 1);
  if (isContiguous && normalized.length >= 3) {
    return `${ISO_DAY_SHORT_LABELS[normalized[0]!] ?? 'Sen'} - ${
      ISO_DAY_SHORT_LABELS[normalized[normalized.length - 1]!] ?? 'Sab'
    }`;
  }

  return normalized.map((d) => ISO_DAY_SHORT_LABELS[d] ?? '').filter(Boolean).join(', ');
}

export function formatCareFormatsSummary(formats: CareSessionFormat[]): string {
  if (formats.includes('video') && formats.includes('chat')) {
    return 'Online · Video Call & Chat';
  }
  if (formats.includes('chat')) {
    return 'Online · Chat Terstruktur';
  }
  return 'Online · Video Call';
}

export function getSlotsForCareDate(
  isoDate: string,
  todayIso: string,
  availability?: { days: number[]; slots: string[] },
  bookedSlots?: Array<{ date: string; time_start: string }>,
): { status: 'past' | 'off' | 'full' | 'open'; slots: CareSlotOption[]; slotsAvailable: number } {
  if (isoDate < todayIso) {
    return { status: 'past', slots: [], slotsAvailable: 0 };
  }

  const allowedDays = availability?.days?.length ? availability.days : [1, 2, 3, 4, 5, 6];
  const configuredSlots = availability?.slots?.length
    ? [...availability.slots].sort()
    : ['13:00', '14:00', '16:00', '19:00'];
  const bookedSet = new Set(
    (bookedSlots ?? []).map((item) => `${item.date}|${item.time_start.trim()}`),
  );

  const dt = parseUtc(isoDate);
  const dow = dt.getUTCDay();
  const isoDay = dow === 0 ? 7 : dow;
  if (!allowedDays.includes(isoDay)) {
    return { status: 'off', slots: [], slotsAvailable: 0 };
  }

  const slots: CareSlotOption[] = configuredSlots.map((start) => ({
    start,
    end: addFiftyMin(start),
    group: classifySlotGroup(start),
    full: bookedSet.has(`${isoDate}|${start}`),
  }));
  const slotsAvailable = slots.filter((s) => !s.full).length;

  return {
    status: slotsAvailable > 0 ? 'open' : 'full',
    slots,
    slotsAvailable,
  };
}

export function buildCareMonthCalendar(
  year: number,
  monthIndex: number,
  todayIso: string,
  availability?: { days: number[]; slots: string[] },
  bookedSlots?: Array<{ date: string; time_start: string }>,
): CareMonthCalendar {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const dow = firstOfMonth.getUTCDay();
  const leadingEmptyDays = dow === 0 ? 6 : dow - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  const cells: CareCalendarCell[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(Date.UTC(year, monthIndex, day));
    const isoDate = toUtcIso(dt);
    const evaluated = getSlotsForCareDate(isoDate, todayIso, availability, bookedSlots);
    cells.push({
      isoDate,
      dayNumber: day,
      status: evaluated.status,
      slots: evaluated.slots,
      slotsAvailable: evaluated.slotsAvailable,
      isToday: isoDate === todayIso,
    });
  }

  return {
    year,
    monthIndex,
    label: `${FULL_MONTHS[monthIndex] ?? 'Januari'} ${year}`,
    leadingEmptyDays,
    cells,
  };
}

export function findFirstAvailableCareSlot(
  todayIso: string,
  availability?: { days: number[]; slots: string[] },
  bookedSlots?: Array<{ date: string; time_start: string }>,
  lookaheadDays = 60,
): { isoDate: string; start: string; end: string } | null {
  const base = parseUtc(todayIso);
  for (let offset = 0; offset < lookaheadDays; offset += 1) {
    const dt = new Date(base.getTime());
    dt.setUTCDate(base.getUTCDate() + offset);
    const isoDate = toUtcIso(dt);
    const evaluated = getSlotsForCareDate(isoDate, todayIso, availability, bookedSlots);
    if (evaluated.status === 'open') {
      const openSlot = evaluated.slots.find((s) => !s.full);
      if (openSlot) {
        return { isoDate, start: openSlot.start, end: openSlot.end };
      }
    }
  }
  return null;
}

export function buildCareDateOptions(
  todayIso: string,
  availability?: { days: number[]; slots: string[] },
  bookedSlots?: Array<{ date: string; time_start: string }>,
): CareDateOption[] {
  const base = parseUtc(todayIso);
  const options: CareDateOption[] = [];

  for (let offset = 0; offset < 7; offset += 1) {
    const dt = new Date(base.getTime());
    dt.setUTCDate(base.getUTCDate() + offset);
    const isoDate = toUtcIso(dt);
    const dow = dt.getUTCDay();
    const shortDay = SHORT_DAYS[dow] ?? 'Sen';
    const fullDay = FULL_DAYS[dow] ?? 'Senin';
    const dayNum = String(dt.getUTCDate()).padStart(2, '0');
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const fullLabel = `${fullDay}, ${dayNum}/${mm}/${dt.getUTCFullYear()}`;
    const evaluated = getSlotsForCareDate(isoDate, todayIso, availability, bookedSlots);

    options.push({
      isoDate,
      shortDay,
      dayNum,
      fullLabel,
      slotsAvailable: evaluated.slotsAvailable,
      status: evaluated.status === 'past' ? 'off' : evaluated.status,
      slots: evaluated.slots,
    });
  }

  return options;
}

export function formatSlotShortDate(isoDate: string): string {
  const dt = parseUtc(isoDate);
  const shortDay = SHORT_DAYS[dt.getUTCDay()] ?? 'Sen';
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${shortDay}, ${dd}/${mm}`;
}

export function formatCareFullDate(isoDate: string): string {
  const dt = parseUtc(isoDate);
  const fullDay = FULL_DAYS[dt.getUTCDay()] ?? 'Senin';
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${fullDay}, ${dd}/${mm}/${dt.getUTCFullYear()}`;
}

export function formatCareBadgeDate(isoDate: string): { dayLabel: string; dateShort: string } {
  const dt = parseUtc(isoDate);
  const fullDay = (FULL_DAYS[dt.getUTCDay()] ?? 'Senin').toUpperCase();
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  const mon = (SHORT_MONTHS[dt.getUTCMonth()] ?? 'JAN').toUpperCase();
  return { dayLabel: fullDay, dateShort: `${dd} ${mon}` };
}

export function loadCareBookings(): CareBooking[] {
  try {
    const raw = window.localStorage.getItem(CARE_BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CareBooking =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CareBooking).id === 'string' &&
        typeof (item as CareBooking).psychologistId === 'string',
    );
  } catch {
    return [];
  }
}

export function saveCareBookings(items: CareBooking[]): void {
  try {
    window.localStorage.setItem(CARE_BOOKINGS_KEY, JSON.stringify(items));
  } catch {
    return;
  }
}

export function createCareBooking(input: {
  psychologistId: string;
  format: CareSessionFormat;
  dateIso: string;
  timeStart: string;
  timeEnd: string;
  note: string;
  shareWeeklyLoad: boolean;
}): CareBooking {
  const existing = loadCareBookings();
  const codeNum = String(1000 + Math.floor(Math.random() * 8999));
  const booking: CareBooking = {
    id: `care-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    refCode: `#UW-CARE-${codeNum}`,
    psychologistId: input.psychologistId,
    format: input.format,
    dateIso: input.dateIso,
    timeStart: input.timeStart,
    timeEnd: input.timeEnd,
    note: input.note.trim(),
    shareWeeklyLoad: input.shareWeeklyLoad,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  saveCareBookings([booking, ...existing]);
  return booking;
}

export function updateCareBookingStatus(
  bookingId: string,
  status: CareBookingStatus,
): CareBooking[] {
  const next = loadCareBookings().map((b) => (b.id === bookingId ? { ...b, status } : b));
  saveCareBookings(next);
  return next;
}

export function rescheduleCareBooking(
  bookingId: string,
  patch: { dateIso: string; timeStart: string; timeEnd: string; format: CareSessionFormat },
): CareBooking | null {
  let updated: CareBooking | null = null;
  const next = loadCareBookings().map((b) => {
    if (b.id !== bookingId) return b;
    updated = { ...b, ...patch, status: 'pending' };
    return updated;
  });
  saveCareBookings(next);
  return updated;
}

export function saveCareReflection(bookingId: string, reflectionNote: string): CareBooking[] {
  const next = loadCareBookings().map((b) =>
    b.id === bookingId ? { ...b, reflectionNote: reflectionNote.trim() } : b,
  );
  saveCareBookings(next);
  return next;
}
