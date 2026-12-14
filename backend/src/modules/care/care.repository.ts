import { pool, type Queryable } from '../../db/pool.js';
import {
  normalizeStressToLoadLevel,
  type CareBookingJoinedRow,
  type CareBookingStatus,
  type CareCategoryId,
  type CareSessionFormat,
  type PsychologistAvailability,
  type PsychologistProfileRow,
  type SharedMentalLoadSnapshot,
} from './care.mapper.js';

const PROFILE_COLUMNS = `id, user_id, display_name, full_title, category, sipp_number, education,
  languages, formats_json, summary, approach, suitable_for_json, avatar_url, availability_json,
  is_accepting_bookings, created_at, updated_at`;

const BOOKING_SELECT = `b.id, b.ref_code, b.client_user_id, b.psychologist_id, b.format,
  b.session_date, b.time_start, b.time_end, b.client_note, b.share_weekly_load,
  b.shared_load_snapshot_json, b.status, b.meeting_link, b.psychologist_response_note,
  b.clinical_notes, b.client_reflection, b.created_at, b.updated_at,
  u.nama AS client_nama, u.email AS client_email,
  p.display_name AS psychologist_display_name, pu.email AS psychologist_email,
  p.category AS psychologist_category, p.avatar_url AS psychologist_avatar_url`;

const SHORT_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export class CareRepository {
  async listPublicPsychologists(conn: Queryable = pool): Promise<PsychologistProfileRow[]> {
    const { rows } = await conn.query<PsychologistProfileRow>(
      `SELECT ${PROFILE_COLUMNS}
       FROM psychologist_profiles
       WHERE is_accepting_bookings = TRUE
       ORDER BY created_at ASC`,
    );
    return rows;
  }

  async listActiveBookedSlotsForPsychologists(
    psychologistIds: string[],
    conn: Queryable = pool,
  ): Promise<Array<{ psychologist_id: string; session_date: Date | string; time_start: string }>> {
    if (psychologistIds.length === 0) return [];
    const { rows } = await conn.query<{
      psychologist_id: string;
      session_date: Date | string;
      time_start: string;
    }>(
      `SELECT psychologist_id, session_date, time_start
       FROM care_bookings
       WHERE psychologist_id = ANY($1::uuid[])
         AND status IN ('pending', 'confirmed')
         AND session_date >= CURRENT_DATE
       ORDER BY session_date ASC, time_start ASC`,
      [psychologistIds],
    );
    return rows;
  }

  async hasConflictingBooking(
    psychologistId: string,
    sessionDate: string,
    timeStart: string,
    excludeBookingId?: string,
    conn: Queryable = pool,
  ): Promise<boolean> {
    const { rows } = await conn.query<{ exists: number }>(
      `SELECT 1 AS exists
       FROM care_bookings
       WHERE psychologist_id = $1
         AND session_date = $2::date
         AND time_start = $3
         AND status IN ('pending', 'confirmed')
         AND ($4::uuid IS NULL OR id <> $4::uuid)
       LIMIT 1`,
      [psychologistId, sessionDate, timeStart, excludeBookingId ?? null],
    );
    return rows.length > 0;
  }

  async findPsychologistById(
    psychologistId: string,
    conn: Queryable = pool,
  ): Promise<PsychologistProfileRow | null> {
    const { rows } = await conn.query<PsychologistProfileRow>(
      `SELECT ${PROFILE_COLUMNS}
       FROM psychologist_profiles
       WHERE id = $1
       LIMIT 1`,
      [psychologistId],
    );
    return rows[0] ?? null;
  }

  async findPsychologistByUserId(
    userId: string,
    conn: Queryable = pool,
  ): Promise<PsychologistProfileRow | null> {
    const { rows } = await conn.query<PsychologistProfileRow>(
      `SELECT ${PROFILE_COLUMNS}
       FROM psychologist_profiles
       WHERE user_id = $1
       LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async createDefaultPsychologistProfile(
    data: {
      id: string;
      userId: string;
      displayName: string;
    },
    conn: Queryable = pool,
  ): Promise<PsychologistProfileRow> {
    const { rows } = await conn.query<PsychologistProfileRow>(
      `INSERT INTO psychologist_profiles (id, user_id, display_name, full_title, sipp_number)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
       RETURNING ${PROFILE_COLUMNS}`,
      [data.id, data.userId, data.displayName, `${data.displayName}, M.Psi., Psikolog`, 'SIPP-PENDING'],
    );
    return rows[0]!;
  }

  async updatePsychologistProfile(
    userId: string,
    patch: {
      displayName: string;
      fullTitle: string;
      category: CareCategoryId;
      sippNumber: string;
      education: string;
      languages: string;
      formats: CareSessionFormat[];
      summary: string;
      approach: string;
      suitableFor: string[];
      avatarUrl: string;
      isAcceptingBookings: boolean;
      availability: PsychologistAvailability;
    },
    conn: Queryable = pool,
  ): Promise<PsychologistProfileRow | null> {
    const { rows } = await conn.query<PsychologistProfileRow>(
      `UPDATE psychologist_profiles
       SET display_name = $1,
           full_title = $2,
           category = $3,
           sipp_number = $4,
           education = $5,
           languages = $6,
           formats_json = $7::jsonb,
           summary = $8,
           approach = $9,
           suitable_for_json = $10::jsonb,
           avatar_url = $11,
           is_accepting_bookings = $12,
           availability_json = $13::jsonb,
           updated_at = NOW()
       WHERE user_id = $14
       RETURNING ${PROFILE_COLUMNS}`,
      [
        patch.displayName,
        patch.fullTitle,
        patch.category,
        patch.sippNumber,
        patch.education,
        patch.languages,
        JSON.stringify(patch.formats),
        patch.summary,
        patch.approach,
        JSON.stringify(patch.suitableFor),
        patch.avatarUrl,
        patch.isAcceptingBookings,
        JSON.stringify(patch.availability),
        userId,
      ],
    );
    if (rows[0]) {
      await conn.query('UPDATE users SET nama = $1, updated_at = NOW() WHERE id = $2', [
        patch.displayName,
        userId,
      ]);
    }
    return rows[0] ?? null;
  }

  async computeClientSevenDayLoadSnapshot(
    clientUserId: string,
    conn: Queryable = pool,
  ): Promise<SharedMentalLoadSnapshot> {
    const { rows } = await conn.query<{
      plan_date: Date | string;
      daily_stress_score: string | number;
    }>(
      `SELECT plan_date, daily_stress_score
       FROM daily_plans
       WHERE user_id = $1 AND plan_date >= CURRENT_DATE - INTERVAL '6 days'
       ORDER BY plan_date ASC`,
      [clientUserId],
    );

    const points = rows.map((row) => {
      const iso =
        row.plan_date instanceof Date
          ? row.plan_date.toISOString().slice(0, 10)
          : String(row.plan_date).slice(0, 10);
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
      const dayLabel = SHORT_DAYS[dt.getUTCDay()] ?? 'Sen';
      return {
        date: iso,
        day_label: dayLabel,
        load_level: normalizeStressToLoadLevel(Number(row.daily_stress_score)),
      };
    });

    if (points.length === 0) {
      return {
        days_recorded: 0,
        average_load: 0,
        peak_day: null,
        peak_load: 0,
        points: [],
      };
    }

    const total = points.reduce((sum, item) => sum + item.load_level, 0);
    let peak = points[0]!;
    for (const item of points) {
      if (item.load_level > peak.load_level) {
        peak = item;
      }
    }

    return {
      days_recorded: points.length,
      average_load: Number((total / points.length).toFixed(1)),
      peak_day: peak.day_label,
      peak_load: peak.load_level,
      points,
    };
  }

  async insertBooking(
    data: {
      id: string;
      refCode: string;
      clientUserId: string;
      psychologistId: string;
      format: CareSessionFormat;
      sessionDate: string;
      timeStart: string;
      timeEnd: string;
      clientNote: string;
      shareWeeklyLoad: boolean;
      sharedLoadSnapshot: SharedMentalLoadSnapshot | null;
    },
    conn: Queryable = pool,
  ): Promise<CareBookingJoinedRow> {
    await conn.query(
      `INSERT INTO care_bookings (
         id, ref_code, client_user_id, psychologist_id, format, session_date,
         time_start, time_end, client_note, share_weekly_load, shared_load_snapshot_json
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)`,
      [
        data.id,
        data.refCode,
        data.clientUserId,
        data.psychologistId,
        data.format,
        data.sessionDate,
        data.timeStart,
        data.timeEnd,
        data.clientNote,
        data.shareWeeklyLoad,
        data.sharedLoadSnapshot ? JSON.stringify(data.sharedLoadSnapshot) : null,
      ],
    );

    const joined = await this.findBookingById(data.id, conn);
    if (!joined) {
      throw new Error('Failed to reload created care booking');
    }
    return joined;
  }

  async findBookingById(
    bookingId: string,
    conn: Queryable = pool,
  ): Promise<CareBookingJoinedRow | null> {
    const { rows } = await conn.query<CareBookingJoinedRow>(
      `SELECT ${BOOKING_SELECT}
       FROM care_bookings b
       JOIN users u ON u.id = b.client_user_id
       JOIN psychologist_profiles p ON p.id = b.psychologist_id
       JOIN users pu ON pu.id = p.user_id
       WHERE b.id = $1
       LIMIT 1`,
      [bookingId],
    );
    return rows[0] ?? null;
  }

  async listBookingsForClient(
    clientUserId: string,
    conn: Queryable = pool,
  ): Promise<CareBookingJoinedRow[]> {
    const { rows } = await conn.query<CareBookingJoinedRow>(
      `SELECT ${BOOKING_SELECT}
       FROM care_bookings b
       JOIN users u ON u.id = b.client_user_id
       JOIN psychologist_profiles p ON p.id = b.psychologist_id
       JOIN users pu ON pu.id = p.user_id
       WHERE b.client_user_id = $1
       ORDER BY b.created_at DESC`,
      [clientUserId],
    );
    return rows;
  }

  async listBookingsForPsychologist(
    psychologistId: string,
    conn: Queryable = pool,
  ): Promise<CareBookingJoinedRow[]> {
    const { rows } = await conn.query<CareBookingJoinedRow>(
      `SELECT ${BOOKING_SELECT}
       FROM care_bookings b
       JOIN users u ON u.id = b.client_user_id
       JOIN psychologist_profiles p ON p.id = b.psychologist_id
       JOIN users pu ON pu.id = p.user_id
       WHERE b.psychologist_id = $1
       ORDER BY
         CASE b.status
           WHEN 'pending' THEN 0
           WHEN 'confirmed' THEN 1
           WHEN 'completed' THEN 2
           ELSE 3
         END,
         b.session_date ASC,
         b.time_start ASC`,
      [psychologistId],
    );
    return rows;
  }

  async updateBookingByClient(
    bookingId: string,
    patch: {
      status?: CareBookingStatus;
      format?: CareSessionFormat;
      sessionDate?: string;
      timeStart?: string;
      timeEnd?: string;
      clientReflection?: string;
    },
    conn: Queryable = pool,
  ): Promise<CareBookingJoinedRow | null> {
    await conn.query(
      `UPDATE care_bookings
       SET status = COALESCE($1, status),
           format = COALESCE($2, format),
           session_date = COALESCE($3::date, session_date),
           time_start = COALESCE($4, time_start),
           time_end = COALESCE($5, time_end),
           client_reflection = COALESCE($6, client_reflection),
           updated_at = NOW()
       WHERE id = $7`,
      [
        patch.status ?? null,
        patch.format ?? null,
        patch.sessionDate ?? null,
        patch.timeStart ?? null,
        patch.timeEnd ?? null,
        patch.clientReflection ?? null,
        bookingId,
      ],
    );
    return this.findBookingById(bookingId, conn);
  }

  async updateBookingByPsychologist(
    bookingId: string,
    patch: {
      status?: CareBookingStatus;
      meetingLink?: string | null;
      psychologistResponseNote?: string;
      clinicalNotes?: string;
    },
    conn: Queryable = pool,
  ): Promise<CareBookingJoinedRow | null> {
    const hasMeetingLink = patch.meetingLink !== undefined;
    await conn.query(
      `UPDATE care_bookings
       SET status = COALESCE($1, status),
           meeting_link = CASE WHEN $2::boolean THEN $3 ELSE meeting_link END,
           psychologist_response_note = COALESCE($4, psychologist_response_note),
           clinical_notes = COALESCE($5, clinical_notes),
           updated_at = NOW()
       WHERE id = $6`,
      [
        patch.status ?? null,
        hasMeetingLink,
        patch.meetingLink ?? null,
        patch.psychologistResponseNote ?? null,
        patch.clinicalNotes ?? null,
        bookingId,
      ],
    );
    return this.findBookingById(bookingId, conn);
  }
}

export const careRepository = new CareRepository();
