import { z } from 'zod';
import { isValidIanaTimezone } from '../../utils/dates.js';

const usernameField = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username minimal 3 karakter.')
  .max(30, 'Username maksimal 30 karakter.')
  .regex(
    /^[a-z0-9._-]+$/,
    'Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, atau tanda hubung.',
  );

const namaField = z
  .string()
  .trim()
  .min(2, 'Nama minimal 2 karakter.')
  .max(100, 'Nama maksimal 100 karakter.');

const passwordField = z
  .string()
  .min(8, 'Password minimal 8 karakter.')
  .max(128, 'Password maksimal 128 karakter.');

export const registerBodySchema = z
  .object({
    nama: namaField.optional(),
    name: namaField.optional(),
    display_name: namaField.optional(),
    usn: usernameField.optional(),
    username: usernameField.optional(),
    email: z.email('Format email tidak valid.').trim().toLowerCase().max(255),
    pw: passwordField.optional(),
    password: passwordField.optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidIanaTimezone, 'Zona waktu IANA tidak valid.')
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const nama = data.nama ?? data.display_name ?? data.name;
    if (!nama) {
      ctx.addIssue({
        code: 'custom',
        path: ['nama'],
        message: 'Nama wajib diisi.',
      });
    }

    const usn = data.usn ?? data.username;
    if (!usn) {
      ctx.addIssue({
        code: 'custom',
        path: ['usn'],
        message: 'Username wajib diisi.',
      });
    }

    const pw = data.pw ?? data.password;
    if (!pw) {
      ctx.addIssue({
        code: 'custom',
        path: ['pw'],
        message: 'Password wajib diisi.',
      });
    } else if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
      ctx.addIssue({
        code: 'custom',
        path: ['pw'],
        message: 'Password harus menggabungkan huruf dan angka.',
      });
    }
  })
  .transform((data) => ({
    nama: (data.nama ?? data.display_name ?? data.name)!,
    usn: (data.usn ?? data.username)!,
    email: data.email,
    password: (data.pw ?? data.password)!,
    timezone: data.timezone ?? 'Asia/Jakarta',
  }));

export type RegisterInput = z.infer<typeof registerBodySchema>;

export const loginBodySchema = z
  .object({
    identifier: z.string().trim().toLowerCase().min(3).max(255).optional(),
    email: z.string().trim().toLowerCase().min(3).max(255).optional(),
    usn: z.string().trim().toLowerCase().min(3).max(30).optional(),
    username: z.string().trim().toLowerCase().min(3).max(30).optional(),
    pw: z.string().min(1).max(128).optional(),
    password: z.string().min(1).max(128).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const identifier = data.identifier ?? data.email ?? data.usn ?? data.username;
    if (!identifier) {
      ctx.addIssue({
        code: 'custom',
        path: ['identifier'],
        message: 'Email atau username wajib diisi.',
      });
    }

    const pw = data.pw ?? data.password;
    if (!pw) {
      ctx.addIssue({
        code: 'custom',
        path: ['pw'],
        message: 'Password wajib diisi.',
      });
    }
  })
  .transform((data) => ({
    identifier: (data.identifier ?? data.email ?? data.usn ?? data.username)!,
    password: (data.pw ?? data.password)!,
  }));

export type LoginInput = z.infer<typeof loginBodySchema>;

export const deleteAccountBodySchema = z
  .object({
    confirm: z.literal(true, 'Konfirmasi eksplisit diperlukan untuk menghapus akun.'),
  })
  .strict();

export type DeleteAccountInput = z.infer<typeof deleteAccountBodySchema>;
