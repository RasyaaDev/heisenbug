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

const opaqueTokenField = z
  .string()
  .trim()
  .min(32, 'Tautan atau token tidak valid.')
  .max(256, 'Tautan atau token tidak valid.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Format token tidak valid.');

const otpCodeField = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Kode verifikasi harus berupa 6 digit angka.');

const emailField = z.email('Format email tidak valid.').trim().toLowerCase().max(255);

export const registerPsychologistMetaSchema = z
  .object({
    sipp_number: z
      .string()
      .trim()
      .min(4, 'Nomor SIPP minimal 4 karakter.')
      .max(64, 'Nomor SIPP maksimal 64 karakter.'),
    category: z.enum(['stres_kerja', 'burnout', 'akademik', 'cemas_tidur']).default('stres_kerja'),
    full_title: z.string().trim().min(2).max(180).optional(),
    education: z.string().trim().min(2).max(200).optional(),
    formats: z.array(z.enum(['video', 'chat'])).min(1).max(2).optional(),
  })
  .strict();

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
    account_role: z.enum(['user', 'psychologist']).optional(),
    psychologist_profile: registerPsychologistMetaSchema.optional(),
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

    if (data.account_role === 'psychologist' && !data.psychologist_profile?.sipp_number) {
      ctx.addIssue({
        code: 'custom',
        path: ['psychologist_profile', 'sipp_number'],
        message: 'Nomor SIPP wajib diisi untuk akun Psikolog Mitra.',
      });
    }
  })
  .transform((data) => ({
    nama: (data.nama ?? data.display_name ?? data.name)!,
    usn: (data.usn ?? data.username)!,
    email: data.email,
    password: (data.pw ?? data.password)!,
    account_role: (data.account_role ?? 'user') as 'user' | 'psychologist',
    psychologist_profile: data.psychologist_profile ?? null,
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

export const forgotPasswordBodySchema = z
  .object({
    email: z.email('Format email tidak valid.').trim().toLowerCase().max(255),
  })
  .strict();

export type ForgotPasswordInput = z.infer<typeof forgotPasswordBodySchema>;

export const resendVerificationBodySchema = z
  .object({
    email: z.email('Format email tidak valid.').trim().toLowerCase().max(255),
  })
  .strict();

export type ResendVerificationInput = z.infer<typeof resendVerificationBodySchema>;

export const verifyEmailBodySchema = z
  .object({
    token: opaqueTokenField.optional(),
    email: emailField.optional(),
    code: otpCodeField.optional(),
    otp: otpCodeField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const code = data.code ?? data.otp;
    if (!data.token && !(data.email && code)) {
      ctx.addIssue({
        code: 'custom',
        path: ['code'],
        message: 'Kirimkan tautan token atau email beserta kode OTP 6 digit.',
      });
    }
  })
  .transform((data) => {
    const code = data.code ?? data.otp;
    if (data.token) {
      return { token: data.token } as const;
    }
    return { email: data.email!, code: code! } as const;
  });

export type VerifyEmailInput = z.infer<typeof verifyEmailBodySchema>;

export const validateResetTokenBodySchema = z
  .object({
    token: opaqueTokenField.optional(),
    email: emailField.optional(),
    code: otpCodeField.optional(),
    otp: otpCodeField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const code = data.code ?? data.otp;
    if (!data.token && !(data.email && code)) {
      ctx.addIssue({
        code: 'custom',
        path: ['code'],
        message: 'Kirimkan tautan token atau email beserta kode reset 6 digit.',
      });
    }
  })
  .transform((data) => {
    const code = data.code ?? data.otp;
    if (data.token) {
      return { token: data.token } as const;
    }
    return { email: data.email!, code: code! } as const;
  });

export type ValidateResetTokenInput = z.infer<typeof validateResetTokenBodySchema>;

export const resetPasswordBodySchema = z
  .object({
    token: opaqueTokenField.optional(),
    email: emailField.optional(),
    code: otpCodeField.optional(),
    otp: otpCodeField.optional(),
    pw: passwordField.optional(),
    password: passwordField.optional(),
    new_password: passwordField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const code = data.code ?? data.otp;
    if (!data.token && !(data.email && code)) {
      ctx.addIssue({
        code: 'custom',
        path: ['code'],
        message: 'Kirimkan tautan token atau email beserta kode reset 6 digit.',
      });
    }
    const pw = data.pw ?? data.new_password ?? data.password;
    if (!pw) {
      ctx.addIssue({
        code: 'custom',
        path: ['pw'],
        message: 'Kata sandi baru wajib diisi.',
      });
    } else if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
      ctx.addIssue({
        code: 'custom',
        path: ['pw'],
        message: 'Kata sandi baru harus menggabungkan huruf dan angka.',
      });
    }
  })
  .transform((data) => {
    const password = (data.pw ?? data.new_password ?? data.password)!;
    const code = data.code ?? data.otp;
    if (data.token) {
      return { token: data.token, password } as const;
    }
    return { email: data.email!, code: code!, password } as const;
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordBodySchema>;

export const googleStartQuerySchema = z.object({
  mode: z.enum(['login', 'signup']).default('login'),
  canonical: z.enum(['0', '1']).optional(),
});

export type GoogleStartQuery = z.infer<typeof googleStartQuerySchema>;

export const googleCallbackQuerySchema = z.object({
  code: z.string().trim().min(1).max(2048).optional(),
  state: z.string().trim().min(1).max(256).optional(),
  error: z.string().trim().min(1).max(128).optional(),
  error_description: z.string().trim().max(512).optional(),
});

export type GoogleCallbackQuery = z.infer<typeof googleCallbackQuerySchema>;

export const deleteAccountBodySchema = z
  .object({
    confirm: z.literal(true, 'Konfirmasi eksplisit diperlukan untuk menghapus akun.'),
  })
  .strict();

export type DeleteAccountInput = z.infer<typeof deleteAccountBodySchema>;

export const changePasswordBodySchema = z
  .object({
    current_password: z.string().min(1, 'Kata sandi saat ini wajib diisi.').max(128),
    new_password: passwordField,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!/[A-Za-z]/.test(data.new_password) || !/[0-9]/.test(data.new_password)) {
      ctx.addIssue({
        code: 'custom',
        path: ['new_password'],
        message: 'Kata sandi baru harus menggabungkan huruf dan angka.',
      });
    }
    if (data.new_password === data.current_password) {
      ctx.addIssue({
        code: 'custom',
        path: ['new_password'],
        message: 'Kata sandi baru harus berbeda dari kata sandi saat ini.',
      });
    }
  });

export type ChangePasswordInput = z.infer<typeof changePasswordBodySchema>;

export const updateProfileBodySchema = z
  .object({
    nama: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
    piko_nickname: z.string().trim().max(60).nullable().optional(),
    personal_focus: z.string().trim().max(200).nullable().optional(),
    avatar_id: z
      .enum([
        'avatar-01',
        'avatar-02',
        'avatar-03',
        'avatar-04',
        'avatar-05',
        'avatar-06',
        'avatar-07',
      ])
      .nullable()
      .optional(),
    role: z.enum(['worker', 'student', 'hybrid']).nullable().optional(),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileBodySchema>;
