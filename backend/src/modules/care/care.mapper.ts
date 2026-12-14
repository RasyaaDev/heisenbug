import { fromMysqlDateTime } from '../../utils/dates.js';
import { parseJsonColumn } from '../../utils/json.js';

export type CareCategoryId = 'stres_kerja' | 'burnout' | 'akademik' | 'cemas_tidur';
export type CareSessionFormat = 'video' | 'chat';
export type CareBookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'declined';

export interface PsychologistAvailability {
  days: number[];
  slots: string[];
}

export interface SharedLoadDayPoint {
  date: string;
  day_label: string;
  load_level: number;
}

export interface SharedMentalLoadSnapshot {
  days_recorded: number;
  average_load: number;
  peak_day: string | null;
  peak_load: number;
  points: SharedLoadDayPoint[];
}

export interface PsychologistProfileRow {
  id: string;
  user_id: string;
  display_name: string;
  full_title: string;
  category: CareCategoryId;
  sipp_number: string;
  education: string;
  languages: string;
  formats_json: unknown;
  summary: string;
  approach: string;
  suitable_for_json: unknown;
  avatar_url: string;
  availability_json: unknown;
  is_accepting_bookings: boolean | number;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface CareBookingJoinedRow {
  id: string;
  ref_code: string;
  client_user_id: string;
  psychologist_id: string;
  format: CareSessionFormat;
  session_date: Date | string;
  time_start: string;
  time_end: string;
  client_note: string;
  share_weekly_load: boolean | number;
  shared_load_snapshot_json: unknown;
  status: CareBookingStatus;
  meeting_link: string | null;
  psychologist_response_note: string;
  clinical_notes: string;
  client_reflection: string;
  created_at: Date | string;
  updated_at: Date | string;
  client_nama?: string;
  client_email?: string;
  psychologist_display_name?: string;
  psychologist_email?: string;
  psychologist_category?: CareCategoryId;
  psychologist_avatar_url?: string;
}

export interface BookedSlotItem {
  date: string;
  time_start: string;
}

export interface PsychologistProfileDto {
  id: string;
  user_id: string;
  display_name: string;
  full_title: string;
  category: CareCategoryId;
  sipp_number: string;
  education: string;
  languages: string;
  formats: CareSessionFormat[];
  summary: string;
  approach: string;
  suitable_for: string[];
  avatar_url: string;
  availability: PsychologistAvailability;
  is_accepting_bookings: boolean;
  booked_slots?: BookedSlotItem[];
  created_at: string | null;
  updated_at: string | null;
}

export interface CareBookingClientDto {
  id: string;
  ref_code: string;
  psychologist_id: string;
  psychologist_name: string;
  psychologist_category: CareCategoryId;
  psychologist_avatar_url: string;
  format: CareSessionFormat;
  session_date: string;
  time_start: string;
  time_end: string;
  client_note: string;
  share_weekly_load: boolean;
  status: CareBookingStatus;
  meeting_link: string | null;
  psychologist_response_note: string;
  client_reflection: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface CareBookingPsychologistDto {
  id: string;
  ref_code: string;
  client_id: string;
  client_name: string;
  client_email: string;
  format: CareSessionFormat;
  session_date: string;
  time_start: string;
  time_end: string;
  client_note: string;
  share_weekly_load: boolean;
  shared_load_snapshot: SharedMentalLoadSnapshot | null;
  status: CareBookingStatus;
  meeting_link: string | null;
  psychologist_response_note: string;
  clinical_notes: string;
  created_at: string | null;
  updated_at: string | null;
}

const DEFAULT_AVAILABILITY: PsychologistAvailability = {
  days: [1, 2, 3, 4, 5, 6],
  slots: ['13:00', '14:00', '16:00', '19:00'],
};

function formatDateOnly(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

export function normalizeStressToLoadLevel(dailyStressScore: number): number {
  if (!Number.isFinite(dailyStressScore) || dailyStressScore <= 0) return 1;
  const scaled = Math.round(1 + (Math.min(dailyStressScore, 26) / 26) * 4);
  return Math.max(1, Math.min(5, scaled));
}

export function parseAvailability(raw: unknown): PsychologistAvailability {
  const parsed = parseJsonColumn<Partial<PsychologistAvailability> | null>(raw, null);
  const days = Array.isArray(parsed?.days)
    ? parsed.days
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
    : DEFAULT_AVAILABILITY.days;
  const slots = Array.isArray(parsed?.slots)
    ? parsed.slots.filter((s): s is string => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s))
    : DEFAULT_AVAILABILITY.slots;
  return {
    days: days.length > 0 ? Array.from(new Set(days)).sort((a, b) => a - b) : DEFAULT_AVAILABILITY.days,
    slots: slots.length > 0 ? Array.from(new Set(slots)).sort() : DEFAULT_AVAILABILITY.slots,
  };
}

export function serializePsychologistProfile(row: PsychologistProfileRow): PsychologistProfileDto {
  const parsedFormats = parseJsonColumn<unknown>(row.formats_json, ['video', 'chat']);
  const formats: CareSessionFormat[] = Array.isArray(parsedFormats)
    ? parsedFormats.filter((f): f is CareSessionFormat => f === 'video' || f === 'chat')
    : ['video', 'chat'];

  const parsedSuitable = parseJsonColumn<unknown>(row.suitable_for_json, []);
  const suitableFor = Array.isArray(parsedSuitable)
    ? parsedSuitable.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  return {
    id: row.id,
    user_id: row.user_id,
    display_name: row.display_name,
    full_title: row.full_title,
    category: row.category,
    sipp_number: row.sipp_number,
    education: row.education,
    languages: row.languages,
    formats: formats.length > 0 ? formats : ['video', 'chat'],
    summary: row.summary,
    approach: row.approach,
    suitable_for: suitableFor,
    avatar_url: row.avatar_url || '/care/mascots/psikolog-1.png',
    availability: parseAvailability(row.availability_json),
    is_accepting_bookings: Boolean(row.is_accepting_bookings),
    created_at: fromMysqlDateTime(row.created_at),
    updated_at: fromMysqlDateTime(row.updated_at),
  };
}

export function serializeBookingForClient(row: CareBookingJoinedRow): CareBookingClientDto {
  return {
    id: row.id,
    ref_code: row.ref_code,
    psychologist_id: row.psychologist_id,
    psychologist_name: row.psychologist_display_name ?? 'Psikolog Mitra Uwind',
    psychologist_category: row.psychologist_category ?? 'stres_kerja',
    psychologist_avatar_url: row.psychologist_avatar_url ?? '/care/mascots/psikolog-1.png',
    format: row.format,
    session_date: formatDateOnly(row.session_date),
    time_start: row.time_start.trim(),
    time_end: row.time_end.trim(),
    client_note: row.client_note ?? '',
    share_weekly_load: Boolean(row.share_weekly_load),
    status: row.status,
    meeting_link: row.status === 'confirmed' ? row.meeting_link ?? null : null,
    psychologist_response_note: row.psychologist_response_note ?? '',
    client_reflection: row.client_reflection ?? '',
    created_at: fromMysqlDateTime(row.created_at),
    updated_at: fromMysqlDateTime(row.updated_at),
  };
}

export function serializeBookingForPsychologist(
  row: CareBookingJoinedRow,
): CareBookingPsychologistDto {
  const shareWeeklyLoad = Boolean(row.share_weekly_load);
  const parsedSnapshot = shareWeeklyLoad
    ? parseJsonColumn<SharedMentalLoadSnapshot | null>(row.shared_load_snapshot_json, null)
    : null;

  return {
    id: row.id,
    ref_code: row.ref_code,
    client_id: row.client_user_id,
    client_name: row.client_nama ?? 'Pengguna Uwind',
    client_email: row.client_email ?? '',
    format: row.format,
    session_date: formatDateOnly(row.session_date),
    time_start: row.time_start.trim(),
    time_end: row.time_end.trim(),
    client_note: row.client_note ?? '',
    share_weekly_load: shareWeeklyLoad,
    shared_load_snapshot: parsedSnapshot,
    status: row.status,
    meeting_link: row.meeting_link ?? null,
    psychologist_response_note: row.psychologist_response_note ?? '',
    clinical_notes: row.clinical_notes ?? '',
    created_at: fromMysqlDateTime(row.created_at),
    updated_at: fromMysqlDateTime(row.updated_at),
  };
}
