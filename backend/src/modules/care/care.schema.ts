import { z } from 'zod';

const isoDateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.');

const hhmmField = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format jam harus HH:MM (contoh 16:00).');

export const careCategorySchema = z.enum(['stres_kerja', 'burnout', 'akademik', 'cemas_tidur']);
export const careFormatSchema = z.enum(['video', 'chat']);

export const bookingIdParamSchema = z
  .object({
    id: z.string().uuid('ID booking tidak valid.'),
  })
  .strict();

export const createCareBookingBodySchema = z
  .object({
    psychologist_id: z.string().uuid('ID psikolog tidak valid.'),
    format: careFormatSchema,
    session_date: isoDateField,
    time_start: hhmmField,
    time_end: hhmmField,
    client_note: z.string().trim().max(500, 'Catatan maksimal 500 karakter.').default(''),
    share_weekly_load: z.boolean().default(false),
  })
  .strict();

export type CreateCareBookingInput = z.infer<typeof createCareBookingBodySchema>;

export const clientUpdateCareBookingBodySchema = z
  .object({
    action: z.enum(['cancel', 'reschedule', 'reflection']),
    format: careFormatSchema.optional(),
    session_date: isoDateField.optional(),
    time_start: hhmmField.optional(),
    time_end: hhmmField.optional(),
    client_reflection: z.string().trim().max(1000, 'Refleksi maksimal 1000 karakter.').optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === 'reschedule') {
      if (!data.session_date || !data.time_start || !data.time_end || !data.format) {
        ctx.addIssue({
          code: 'custom',
          path: ['session_date'],
          message: 'Format, tanggal, jam mulai, dan jam selesai wajib diisi untuk jadwal ulang.',
        });
      }
    }
    if (data.action === 'reflection' && data.client_reflection === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['client_reflection'],
        message: 'Isi refleksi pribadi wajib dikirim.',
      });
    }
  });

export type ClientUpdateCareBookingInput = z.infer<typeof clientUpdateCareBookingBodySchema>;

export const psychologistUpdateCareBookingBodySchema = z
  .object({
    status: z.enum(['confirmed', 'declined', 'completed']).optional(),
    meeting_link: z
      .string()
      .trim()
      .max(300, 'Tautan ruang sesi maksimal 300 karakter.')
      .refine(
        (val) => val.length === 0 || /^https?:\/\/.+/i.test(val),
        'Tautan ruang sesi harus diawali http:// atau https://.',
      )
      .nullable()
      .optional(),
    psychologist_response_note: z
      .string()
      .trim()
      .max(500, 'Pesan untuk klien maksimal 500 karakter.')
      .optional(),
    clinical_notes: z
      .string()
      .trim()
      .max(3000, 'Catatan klinis maksimal 3000 karakter.')
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.status === undefined &&
      data.meeting_link === undefined &&
      data.psychologist_response_note === undefined &&
      data.clinical_notes === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['status'],
        message: 'Minimal satu perubahan status atau catatan harus dikirim.',
      });
    }
  });

export type PsychologistUpdateCareBookingInput = z.infer<
  typeof psychologistUpdateCareBookingBodySchema
>;

export const psychologistAvailabilitySchema = z
  .object({
    days: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Minimal pilih 1 hari praktik.')
      .max(7, 'Maksimal 7 hari praktik.')
      .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b)),
    slots: z
      .array(hhmmField)
      .min(1, 'Minimal pilih 1 slot jam praktik.')
      .max(12, 'Maksimal 12 slot per hari.')
      .transform((slots) => Array.from(new Set(slots)).sort()),
  })
  .strict();

export const updatePsychologistProfileBodySchema = z
  .object({
    display_name: z.string().trim().min(2).max(120).optional(),
    full_title: z.string().trim().min(2).max(180).optional(),
    category: careCategorySchema.optional(),
    sipp_number: z.string().trim().min(4).max(64).optional(),
    education: z.string().trim().min(2).max(200).optional(),
    languages: z.string().trim().min(2).max(120).optional(),
    formats: z
      .array(careFormatSchema)
      .min(1, 'Minimal pilih 1 format sesi.')
      .max(2)
      .transform((items) => Array.from(new Set(items)))
      .optional(),
    summary: z.string().trim().min(10).max(400).optional(),
    approach: z.string().trim().min(10).max(1200).optional(),
    suitable_for: z
      .array(z.string().trim().min(3).max(180))
      .min(1)
      .max(5)
      .optional(),
    avatar_url: z.string().trim().min(1).max(180).optional(),
    is_accepting_bookings: z.boolean().optional(),
    availability: psychologistAvailabilitySchema.optional(),
  })
  .strict();

export type UpdatePsychologistProfileInput = z.infer<typeof updatePsychologistProfileBodySchema>;
