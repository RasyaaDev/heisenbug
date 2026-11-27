import { env } from '../config/env.js';

const bearerSecurity = [{ bearerAuth: [] }];
const cookieSecurity = [{ refreshCookie: [] }];

function errorResponse(description: string, exampleCode: string, exampleMessage: string) {
  return {
    description,
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
        example: {
          status: 'error',
          code: exampleCode,
          message: exampleMessage,
        },
      },
    },
  };
}

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: `${env.APP_NAME} Auth API`,
    version: '1.0.0',
    description:
      'REST API autentikasi Heisenbug v1 (Register, Login, Refresh Token Rotation, Logout, dan Profil Sesi). Menggunakan Argon2id hashing, short-lived HS256 JWT Bearer access token, HttpOnly rotating refresh cookie dengan reuse detection, account lockout 5x gagal login, serta rate limiting.',
  },
  servers: [
    {
      url: '/',
      description: 'Current origin',
    },
    {
      url: `http://localhost:${env.PORT}`,
      description: 'Local development server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Liveness dan readiness probes server & MySQL' },
    { name: 'Auth', description: 'Register, Login, Refresh rotation, dan Logout' },
    { name: 'Account', description: 'Profil pengguna aktif dan penghapusan akun' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Short-lived HS256 JWT access token dari endpoint register, login, atau refresh.',
      },
      refreshCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'hb_refresh_token',
        description: 'HttpOnly SameSite=Lax cookie scoped to /api/v1/auth.',
      },
    },
    schemas: {
      PublicUser: {
        type: 'object',
        required: [
          'id',
          'nama',
          'usn',
          'email',
          'timezone',
          'role',
          'nudges_enabled',
          'last_login_at',
          'created_at',
        ],
        properties: {
          id: { type: 'string', format: 'uuid', example: '8a6c1b2e-94c1-4c22-9111-1f8e7d3b4c5a' },
          nama: { type: 'string', minLength: 2, maxLength: 100, example: 'Nadia Putri' },
          usn: { type: 'string', minLength: 3, maxLength: 30, example: 'nadiaputri' },
          email: { type: 'string', format: 'email', maxLength: 255, example: 'nadia@example.com' },
          timezone: { type: 'string', maxLength: 64, example: 'Asia/Jakarta' },
          role: { type: ['string', 'null'], enum: ['worker', 'student', null], example: null },
          nudges_enabled: { type: 'boolean', example: true },
          last_login_at: { type: ['string', 'null'], format: 'date-time', example: '2026-11-27T07:00:00.000Z' },
          created_at: { type: ['string', 'null'], format: 'date-time', example: '2026-11-27T06:55:00.000Z' },
        },
      },
      RegisterRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['nama', 'usn', 'email', 'pw'],
        description: 'Field alias name/display_name (untuk nama), username (untuk usn), dan password (untuk pw) juga diterima.',
        properties: {
          nama: { type: 'string', minLength: 2, maxLength: 100, example: 'Nadia Putri' },
          usn: {
            type: 'string',
            minLength: 3,
            maxLength: 30,
            pattern: '^[a-z0-9._-]+$',
            example: 'nadiaputri',
          },
          email: { type: 'string', format: 'email', maxLength: 255, example: 'nadia@example.com' },
          pw: {
            type: 'string',
            format: 'password',
            minLength: 8,
            maxLength: 128,
            description: 'Minimal 8 karakter dengan kombinasi huruf dan angka.',
            example: 'Rahasia123',
          },
          timezone: { type: 'string', maxLength: 64, default: 'Asia/Jakarta', example: 'Asia/Jakarta' },
        },
      },
      LoginRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['identifier', 'pw'],
        description: 'Isi identifier dengan email atau username (usn). Alias email, usn, username, dan password juga diterima.',
        properties: {
          identifier: { type: 'string', minLength: 3, maxLength: 255, example: 'nadiaputri' },
          pw: { type: 'string', format: 'password', minLength: 1, maxLength: 128, example: 'Rahasia123' },
        },
      },
      AuthSessionResponse: {
        type: 'object',
        required: ['message', 'user', 'access_token', 'token_type', 'expires_in'],
        properties: {
          message: { type: 'string', example: 'Akun berhasil dibuat. Selamat datang!' },
          user: { $ref: '#/components/schemas/PublicUser' },
          access_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
          token_type: { type: 'string', enum: ['Bearer'], example: 'Bearer' },
          expires_in: { type: 'integer', example: 900 },
        },
      },
      RefreshResponse: {
        type: 'object',
        required: ['user', 'access_token', 'token_type', 'expires_in'],
        properties: {
          user: { $ref: '#/components/schemas/PublicUser' },
          access_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
          token_type: { type: 'string', enum: ['Bearer'], example: 'Bearer' },
          expires_in: { type: 'integer', example: 900 },
        },
      },
      LogoutResponse: {
        type: 'object',
        required: ['logged_out', 'message'],
        properties: {
          logged_out: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Kamu sudah keluar. Sampai jumpa besok ya.' },
        },
      },
      MeResponse: {
        type: 'object',
        required: ['user'],
        properties: {
          user: { $ref: '#/components/schemas/PublicUser' },
        },
      },
      DeleteAccountRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['confirm'],
        properties: {
          confirm: { type: 'boolean', const: true, example: true },
        },
      },
      DeleteAccountResponse: {
        type: 'object',
        required: ['deleted', 'message'],
        properties: {
          deleted: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Akun dan seluruh data sesi kamu sudah dihapus permanen.' },
        },
      },
      HealthResponse: {
        type: 'object',
        required: ['status', 'service', 'app', 'timestamp'],
        properties: {
          status: { type: 'string', enum: ['ok'], example: 'ok' },
          service: { type: 'string', example: 'heisenbug-backend' },
          app: { type: 'string', example: env.APP_NAME },
          timestamp: { type: 'string', format: 'date-time', example: '2026-11-27T07:00:00.000Z' },
        },
      },
      ReadinessResponse: {
        type: 'object',
        required: ['status', 'db'],
        properties: {
          status: { type: 'string', enum: ['ready', 'degraded'], example: 'ready' },
          db: { type: 'string', enum: ['connected', 'disconnected'], example: 'connected' },
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['status', 'code', 'message'],
        properties: {
          status: { type: 'string', enum: ['error'], example: 'error' },
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Ada data yang belum pas nih. Coba cek lagi ya.' },
          details: { type: 'object', additionalProperties: true },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness probe',
        operationId: 'getHealth',
        responses: {
          '200': {
            description: 'Server berjalan normal',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
        },
      },
    },
    '/health/ready': {
      get: {
        tags: ['Health'],
        summary: 'Readiness probe (cek koneksi MySQL)',
        operationId: 'getReadiness',
        responses: {
          '200': {
            description: 'Server dan MySQL siap melayani permintaan',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ReadinessResponse' },
              },
            },
          },
          '503': {
            description: 'Koneksi MySQL tidak tersedia',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ReadinessResponse' },
                example: { status: 'degraded', db: 'disconnected' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Daftar akun baru',
        description: 'Membuat akun baru dengan nama, usn, email, dan pw. Mengembalikan JWT access token dan cookie HttpOnly hb_refresh_token.',
        operationId: 'registerUser',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RegisterRequest' },
              example: {
                nama: 'Nadia Putri',
                usn: 'nadiaputri',
                email: 'nadia@example.com',
                pw: 'Rahasia123',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Akun berhasil dibuat',
            headers: {
              'Set-Cookie': {
                description: 'Cookie HttpOnly hb_refresh_token untuk rotasi sesi',
                schema: { type: 'string' },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionResponse' },
              },
            },
          },
          '400': errorResponse('Validasi gagal atau ada field yang tidak dikenal', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '409': errorResponse('Email atau username sudah terdaftar', 'EMAIL_TAKEN', 'Email ini sudah terdaftar. Coba masuk aja yuk.'),
          '429': errorResponse('Terlalu banyak percobaan registrasi', 'AUTH_RATE_LIMITED', 'Terlalu banyak percobaan akun dari jaringan ini. Tunggu beberapa menit lalu coba lagi ya.'),
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Masuk dengan email atau username',
        description: 'Mengautentikasi pengguna lewat email atau usn + pw. Mengunci akun selama 15 menit setelah 5 kali gagal beruntun.',
        operationId: 'loginUser',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
              examples: {
                byUsername: {
                  summary: 'Login pakai username (usn)',
                  value: { identifier: 'nadiaputri', pw: 'Rahasia123' },
                },
                byEmail: {
                  summary: 'Login pakai email',
                  value: { identifier: 'nadia@example.com', pw: 'Rahasia123' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login berhasil',
            headers: {
              'Set-Cookie': {
                description: 'Cookie HttpOnly hb_refresh_token baru',
                schema: { type: 'string' },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthSessionResponse' },
                example: {
                  message: 'Berhasil masuk.',
                  user: {
                    id: '8a6c1b2e-94c1-4c22-9111-1f8e7d3b4c5a',
                    nama: 'Nadia Putri',
                    usn: 'nadiaputri',
                    email: 'nadia@example.com',
                    timezone: 'Asia/Jakarta',
                    role: null,
                    nudges_enabled: true,
                    last_login_at: '2026-11-27T07:00:00.000Z',
                    created_at: '2026-11-27T06:55:00.000Z',
                  },
                  access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                  token_type: 'Bearer',
                  expires_in: 900,
                },
              },
            },
          },
          '400': errorResponse('Validasi input gagal', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '401': errorResponse('Kredensial tidak valid', 'INVALID_CREDENTIALS', 'Email/username atau password belum cocok nih.'),
          '429': errorResponse('Akun terkunci sementara atau rate limit tercapai', 'ACCOUNT_LOCKED', 'Akun terkunci sementara karena beberapa kali gagal masuk. Coba lagi beberapa menit lagi ya.'),
        },
      },
    },
    '/api/v1/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotasi refresh token dan perbarui access token',
        description: 'Membaca cookie HttpOnly hb_refresh_token, merotasi token, dan mencabut seluruh family token bila terdeteksi pemakaian ulang.',
        operationId: 'refreshSession',
        security: cookieSecurity,
        responses: {
          '200': {
            description: 'Access token baru berhasil diterbitkan',
            headers: {
              'Set-Cookie': {
                description: 'Cookie HttpOnly hb_refresh_token hasil rotasi',
                schema: { type: 'string' },
              },
            },
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RefreshResponse' },
              },
            },
          },
          '401': errorResponse('Refresh token tidak ada, kedaluwarsa, atau dicabut', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '403': errorResponse('Origin/Referer tidak diizinkan oleh proteksi CSRF', 'CSRF_ORIGIN_BLOCKED', 'Origin permintaan tidak diizinkan.'),
          '429': errorResponse('Batas percobaan refresh tercapai', 'AUTH_RATE_LIMITED', 'Terlalu banyak percobaan akun dari jaringan ini. Tunggu beberapa menit lalu coba lagi ya.'),
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Keluar dari sesi saat ini',
        operationId: 'logoutCurrentSession',
        security: cookieSecurity,
        responses: {
          '200': {
            description: 'Sesi saat ini dicabut dan cookie dibersihkan',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LogoutResponse' },
              },
            },
          },
          '403': errorResponse('Origin/Referer tidak diizinkan', 'CSRF_ORIGIN_BLOCKED', 'Origin permintaan tidak diizinkan.'),
        },
      },
    },
    '/api/v1/auth/logout-all': {
      post: {
        tags: ['Auth'],
        summary: 'Keluar dari semua perangkat/sesi aktif',
        operationId: 'logoutAllSessions',
        security: bearerSecurity,
        responses: {
          '200': {
            description: 'Semua refresh token pengguna dicabut',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LogoutResponse' },
                example: { logged_out: true, message: 'Semua sesi aktif sudah dikeluarkan.' },
              },
            },
          },
          '401': errorResponse('Access token tidak valid atau kedaluwarsa', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
        },
      },
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Account'],
        summary: 'Ambil profil pengguna aktif',
        operationId: 'getAuthMe',
        security: bearerSecurity,
        responses: {
          '200': {
            description: 'Profil pengguna aktif',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MeResponse' },
              },
            },
          },
          '401': errorResponse('Token tidak ada atau tidak valid', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Akun tidak ditemukan', 'NOT_FOUND', 'Akun tidak ditemukan.'),
        },
      },
      delete: {
        tags: ['Account'],
        summary: 'Hapus akun secara permanen',
        operationId: 'deleteAuthMe',
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DeleteAccountRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Akun dan semua token terkait dihapus permanen',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DeleteAccountResponse' },
              },
            },
          },
          '400': errorResponse('Konfirmasi eksplisit { confirm: true } tidak valid', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '401': errorResponse('Token tidak ada atau tidak valid', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Akun tidak ditemukan', 'NOT_FOUND', 'Akun tidak ditemukan.'),
        },
      },
    },
    '/api/v1/me': {
      get: {
        tags: ['Account'],
        summary: 'Alias ambil profil pengguna aktif',
        operationId: 'getMeAlias',
        security: bearerSecurity,
        responses: {
          '200': {
            description: 'Profil pengguna aktif',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MeResponse' },
              },
            },
          },
          '401': errorResponse('Token tidak ada atau tidak valid', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Akun tidak ditemukan', 'NOT_FOUND', 'Akun tidak ditemukan.'),
        },
      },
      delete: {
        tags: ['Account'],
        summary: 'Alias hapus akun secara permanen',
        operationId: 'deleteMeAlias',
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DeleteAccountRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Akun dan semua token terkait dihapus permanen',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DeleteAccountResponse' },
              },
            },
          },
          '400': errorResponse('Konfirmasi eksplisit { confirm: true } tidak valid', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '401': errorResponse('Token tidak ada atau tidak valid', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Akun tidak ditemukan', 'NOT_FOUND', 'Akun tidak ditemukan.'),
        },
      },
    },
  },
} as const;
