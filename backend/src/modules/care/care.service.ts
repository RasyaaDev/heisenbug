import { randomInt, randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { authRepository } from '../auth/auth.repository.js';
import {
  parseAvailability,
  serializeBookingForClient,
  serializeBookingForPsychologist,
  serializePsychologistProfile,
  type BookedSlotItem,
  type CareBookingClientDto,
  type CareBookingPsychologistDto,
  type CareBookingStatus,
  type PsychologistProfileDto,
} from './care.mapper.js';
import { careRepository } from './care.repository.js';
import type {
  ClientUpdateCareBookingInput,
  CreateCareBookingInput,
  PsychologistUpdateCareBookingInput,
  UpdatePsychologistProfileInput,
} from './care.schema.js';

export interface PsychologistDashboardStats {
  pending_count: number;
  today_count: number;
  upcoming_count: number;
  completed_count: number;
}

export interface PsychologistDashboardResult {
  profile: PsychologistProfileDto;
  stats: PsychologistDashboardStats;
  bookings: CareBookingPsychologistDto[];
}

function generateBookingRefCode(): string {
  const num = randomInt(1000, 9999);
  return `#UW-CARE-${num}`;
}

function buildDefaultMeetingLink(refCode: string): string {
  const slug = refCode.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  return `https://meet.uwind.app/care/${slug}`;
}

export function canPsychologistTransition(
  from: CareBookingStatus,
  to: 'confirmed' | 'declined' | 'completed',
): boolean {
  if (from === to) return true;
  if (from === 'pending' && (to === 'confirmed' || to === 'declined')) return true;
  if (from === 'confirmed' && (to === 'completed' || to === 'declined')) return true;
  return false;
}

export class CareService {
  async listPublicPsychologists(): Promise<{ psychologists: PsychologistProfileDto[] }> {
    const rows = await careRepository.listPublicPsychologists();
    const slotRows = await careRepository.listActiveBookedSlotsForPsychologists(
      rows.map((r) => r.id),
    );
    const bookedByPsy = new Map<string, BookedSlotItem[]>();
    for (const s of slotRows) {
      const dateStr =
        s.session_date instanceof Date
          ? s.session_date.toISOString().slice(0, 10)
          : String(s.session_date).slice(0, 10);
      const list = bookedByPsy.get(s.psychologist_id) ?? [];
      list.push({ date: dateStr, time_start: s.time_start.trim() });
      bookedByPsy.set(s.psychologist_id, list);
    }

    return {
      psychologists: rows.map((row) => ({
        ...serializePsychologistProfile(row),
        booked_slots: bookedByPsy.get(row.id) ?? [],
      })),
    };
  }

  async listClientBookings(clientUserId: string): Promise<{ bookings: CareBookingClientDto[] }> {
    const rows = await careRepository.listBookingsForClient(clientUserId);
    return {
      bookings: rows.map(serializeBookingForClient),
    };
  }

  async createClientBooking(
    clientUserId: string,
    input: CreateCareBookingInput,
  ): Promise<{ booking: CareBookingClientDto }> {
    const psychologist = await careRepository.findPsychologistById(input.psychologist_id);
    if (!psychologist) {
      throw new NotFoundError('Psikolog mitra tidak ditemukan.');
    }
    if (!psychologist.is_accepting_bookings) {
      throw new BadRequestError(
        'Psikolog mitra sedang menutup jadwal booking sementara.',
        undefined,
        'PSYCHOLOGIST_UNAVAILABLE',
      );
    }

    const availability = parseAvailability(psychologist.availability_json);
    const [y, m, d] = input.session_date.split('-').map(Number);
    const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
    const isoDay = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
    if (!availability.days.includes(isoDay) || !availability.slots.includes(input.time_start)) {
      throw new BadRequestError(
        'Slot tanggal atau jam ini tidak tersedia pada jadwal praktik psikolog.',
        undefined,
        'SLOT_UNAVAILABLE',
      );
    }

    const conflict = await careRepository.hasConflictingBooking(
      psychologist.id,
      input.session_date,
      input.time_start,
    );
    if (conflict) {
      throw new ConflictError(
        'Slot jam tersebut baru saja dipesan klien lain. Pilih jam alternatif ya.',
        'SLOT_ALREADY_BOOKED',
      );
    }

    const sharedSnapshot = input.share_weekly_load
      ? await careRepository.computeClientSevenDayLoadSnapshot(clientUserId)
      : null;

    const created = await careRepository.insertBooking({
      id: randomUUID(),
      refCode: generateBookingRefCode(),
      clientUserId,
      psychologistId: psychologist.id,
      format: input.format,
      sessionDate: input.session_date,
      timeStart: input.time_start,
      timeEnd: input.time_end,
      clientNote: input.client_note,
      shareWeeklyLoad: input.share_weekly_load,
      sharedLoadSnapshot: sharedSnapshot,
    });

    return {
      booking: serializeBookingForClient(created),
    };
  }

  async updateClientBooking(
    clientUserId: string,
    bookingId: string,
    input: ClientUpdateCareBookingInput,
  ): Promise<{ booking: CareBookingClientDto }> {
    const existing = await careRepository.findBookingById(bookingId);
    if (!existing) {
      throw new NotFoundError('Sesi konseling tidak ditemukan.');
    }
    if (existing.client_user_id !== clientUserId) {
      throw new ForbiddenError('Kamu tidak memiliki akses ke sesi konseling ini.');
    }

    if (input.action === 'cancel') {
      if (existing.status === 'completed') {
        throw new BadRequestError('Sesi yang sudah selesai tidak dapat dibatalkan.');
      }
      const updated = await careRepository.updateBookingByClient(bookingId, {
        status: 'cancelled',
      });
      return { booking: serializeBookingForClient(updated!) };
    }

    if (input.action === 'reschedule') {
      if (existing.status === 'completed' || existing.status === 'cancelled') {
        throw new BadRequestError('Sesi ini tidak dapat dijadwalkan ulang.');
      }
      const conflict = await careRepository.hasConflictingBooking(
        existing.psychologist_id,
        input.session_date!,
        input.time_start!,
        bookingId,
      );
      if (conflict) {
        throw new ConflictError(
          'Slot jam tujuan sudah terisi. Silakan pilih jam lain ya.',
          'SLOT_ALREADY_BOOKED',
        );
      }
      const updated = await careRepository.updateBookingByClient(bookingId, {
        status: 'pending',
        format: input.format,
        sessionDate: input.session_date,
        timeStart: input.time_start,
        timeEnd: input.time_end,
      });
      return { booking: serializeBookingForClient(updated!) };
    }

    const updated = await careRepository.updateBookingByClient(bookingId, {
      clientReflection: input.client_reflection ?? '',
    });
    return { booking: serializeBookingForClient(updated!) };
  }

  private async ensurePsychologistProfile(userId: string) {
    const existing = await careRepository.findPsychologistByUserId(userId);
    if (existing) return existing;

    const userRow = await authRepository.findById(userId);
    if (!userRow) {
      throw new NotFoundError('Akun psikolog tidak ditemukan.');
    }
    return careRepository.createDefaultPsychologistProfile({
      id: randomUUID(),
      userId,
      displayName: userRow.nama,
    });
  }

  async getPsychologistDashboard(userId: string): Promise<PsychologistDashboardResult> {
    const profileRow = await this.ensurePsychologistProfile(userId);
    const bookingRows = await careRepository.listBookingsForPsychologist(profileRow.id);
    const serializedBookings = bookingRows.map(serializeBookingForPsychologist);

    const todayIso = new Date().toISOString().slice(0, 10);
    const stats: PsychologistDashboardStats = {
      pending_count: serializedBookings.filter((b) => b.status === 'pending').length,
      today_count: serializedBookings.filter(
        (b) => b.status === 'confirmed' && b.session_date === todayIso,
      ).length,
      upcoming_count: serializedBookings.filter(
        (b) => b.status === 'confirmed' && b.session_date >= todayIso,
      ).length,
      completed_count: serializedBookings.filter((b) => b.status === 'completed').length,
    };

    return {
      profile: serializePsychologistProfile(profileRow),
      stats,
      bookings: serializedBookings,
    };
  }

  async updatePsychologistBooking(
    userId: string,
    bookingId: string,
    input: PsychologistUpdateCareBookingInput,
  ): Promise<{ booking: CareBookingPsychologistDto }> {
    const profileRow = await this.ensurePsychologistProfile(userId);
    const existing = await careRepository.findBookingById(bookingId);
    if (!existing) {
      throw new NotFoundError('Permintaan sesi tidak ditemukan.');
    }
    if (existing.psychologist_id !== profileRow.id) {
      throw new ForbiddenError('Permintaan sesi ini bukan milik akun psikolog kamu.');
    }

    if (input.status && !canPsychologistTransition(existing.status, input.status)) {
      throw new BadRequestError(
        `Status sesi tidak dapat diubah dari ${existing.status} menjadi ${input.status}.`,
        undefined,
        'INVALID_BOOKING_TRANSITION',
      );
    }

    let resolvedMeetingLink = input.meeting_link;
    if (input.status === 'confirmed') {
      const provided = typeof input.meeting_link === 'string' ? input.meeting_link.trim() : '';
      resolvedMeetingLink = provided || existing.meeting_link || buildDefaultMeetingLink(existing.ref_code);
    }

    const updated = await careRepository.updateBookingByPsychologist(bookingId, {
      status: input.status,
      meetingLink: resolvedMeetingLink,
      psychologistResponseNote: input.psychologist_response_note,
      clinicalNotes: input.clinical_notes,
    });

    return {
      booking: serializeBookingForPsychologist(updated!),
    };
  }

  async updatePsychologistProfile(
    userId: string,
    input: UpdatePsychologistProfileInput,
  ): Promise<{ profile: PsychologistProfileDto }> {
    const existingRow = await this.ensurePsychologistProfile(userId);
    const existing = serializePsychologistProfile(existingRow);

    const updated = await careRepository.updatePsychologistProfile(userId, {
      displayName: input.display_name ?? existing.display_name,
      fullTitle: input.full_title ?? existing.full_title,
      category: input.category ?? existing.category,
      sippNumber: input.sipp_number ?? existing.sipp_number,
      education: input.education ?? existing.education,
      languages: input.languages ?? existing.languages,
      formats: input.formats ?? existing.formats,
      summary: input.summary ?? existing.summary,
      approach: input.approach ?? existing.approach,
      suitableFor: input.suitable_for ?? existing.suitable_for,
      avatarUrl: input.avatar_url ?? existing.avatar_url,
      isAcceptingBookings:
        input.is_accepting_bookings !== undefined
          ? input.is_accepting_bookings
          : existing.is_accepting_bookings,
      availability: input.availability ?? existing.availability,
    });

    if (!updated) {
      throw new NotFoundError('Profil psikolog tidak ditemukan.');
    }

    return {
      profile: serializePsychologistProfile(updated),
    };
  }
}

export const careService = new CareService();
