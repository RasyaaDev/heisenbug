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
    title: `${env.APP_NAME} API`,
    version: '1.0.0',
    description:
      'REST API Uwind (Auth, Onboarding jam kerja & istirahat, AI Priority Planner dari curhatan, dan Manajemen Tugas).',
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
    { name: 'Health', description: 'Liveness dan readiness probes server & PostgreSQL' },
    { name: 'Auth', description: 'Register, Login, Refresh rotation, dan Logout' },
    { name: 'Account', description: 'Profil pengguna aktif dan penghapusan akun' },
    { name: 'Onboarding', description: 'Pengaturan jam kerja, istirahat, peran, dan preferensi' },
    { name: 'Plans', description: 'Ekstraksi curhatan menjadi prioritas harian oleh Uwind' },
    { name: 'Tasks', description: 'Edit nilai, tambah tugas manual, jadwal manual, dan status' },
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
      WorkBreak: {
        type: 'object',
        additionalProperties: false,
        required: ['start', 'end', 'label'],
        properties: {
          start: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', example: '12:00' },
          end: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', example: '13:00' },
          label: { type: 'string', minLength: 1, maxLength: 60, example: 'Istirahat siang' },
        },
      },
      UpsertOnboardingRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['work_start', 'work_end'],
        properties: {
          work_start: { type: 'string', example: '09:00' },
          work_end: { type: 'string', example: '17:00' },
          breaks: {
            type: 'array',
            maxItems: 5,
            items: { $ref: '#/components/schemas/WorkBreak' },
          },
          role: { type: ['string', 'null'], enum: ['worker', 'student', null], example: 'worker' },
          timezone: { type: 'string', example: 'Asia/Jakarta' },
          nudges_enabled: { type: 'boolean', example: true },
        },
      },
      OnboardingProfileResponse: {
        type: 'object',
        required: ['profile'],
        properties: {
          profile: {
            type: 'object',
            required: [
              'work_start',
              'work_end',
              'breaks',
              'available_work_minutes',
              'role',
              'timezone',
              'nudges_enabled',
              'onboarding_completed',
              'onboarding_completed_at',
            ],
            properties: {
              work_start: { type: ['string', 'null'], example: '09:00' },
              work_end: { type: ['string', 'null'], example: '17:00' },
              breaks: { type: 'array', items: { $ref: '#/components/schemas/WorkBreak' } },
              available_work_minutes: { type: ['integer', 'null'], example: 420 },
              role: { type: ['string', 'null'], enum: ['worker', 'student', null] },
              timezone: { type: 'string', example: 'Asia/Jakarta' },
              nudges_enabled: { type: 'boolean', example: true },
              onboarding_completed: { type: 'boolean', example: true },
              onboarding_completed_at: { type: ['string', 'null'], format: 'date-time' },
            },
          },
        },
      },
      GeneratePlanRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['plan_date', 'raw_dump'],
        properties: {
          plan_date: { type: 'string', format: 'date', example: '2026-11-30' },
          raw_dump: {
            type: 'string',
            minLength: 5,
            maxLength: 4000,
            example:
              'Besok jam 10 ada presentasi ke klien, jujur takut banget soalnya slide belum kelar. Sore pulang kerja mau beli galon.',
          },
          force_regenerate: { type: 'boolean', default: false },
        },
      },
      FactorDetail: {
        type: 'object',
        required: ['score', 'evidence'],
        properties: {
          score: { type: 'integer', minimum: 0, maximum: 2, example: 2 },
          evidence: { type: 'string', example: 'Presentasi langsung ke klien' },
        },
      },
      TaskFactors: {
        type: 'object',
        required: ['cognitive', 'stakes', 'time_pressure', 'social', 'uncertainty', 'emotion'],
        properties: {
          cognitive: { $ref: '#/components/schemas/FactorDetail' },
          stakes: { $ref: '#/components/schemas/FactorDetail' },
          time_pressure: { $ref: '#/components/schemas/FactorDetail' },
          social: { $ref: '#/components/schemas/FactorDetail' },
          uncertainty: { $ref: '#/components/schemas/FactorDetail' },
          emotion: { $ref: '#/components/schemas/FactorDetail' },
        },
      },
      CapacitySummary: {
        type: 'object',
        required: [
          'available_work_minutes',
          'total_estimated_minutes',
          'outside_work_minutes',
          'utilization_ratio',
          'daily_stress_score',
          'stress_threshold',
          'status',
          'warning',
        ],
        properties: {
          available_work_minutes: { type: 'integer', example: 420 },
          total_estimated_minutes: { type: 'integer', example: 105 },
          outside_work_minutes: { type: 'integer', example: 15 },
          utilization_ratio: { type: 'number', example: 0.25 },
          daily_stress_score: { type: 'number', example: 6.75 },
          stress_threshold: { type: 'number', example: 17.5 },
          status: { type: 'string', enum: ['safe', 'tight', 'overloaded'], example: 'safe' },
          warning: { type: ['string', 'null'], example: null },
        },
      },
      PlanTask: {
        type: 'object',
        required: [
          'id',
          'plan_id',
          'source',
          'title',
          'task_type',
          'priority_score',
          'priority_rank',
          'mental_load',
          'mental_load_label',
          'estimated_minutes',
          'factors',
          'time_hint',
          'outside_work_hours',
          'scheduled_start',
          'scheduled_end',
          'source_quote',
          'ai_confidence',
          'overrides',
          'status',
          'completed_at',
        ],
        properties: {
          id: { type: 'string', format: 'uuid' },
          plan_id: { type: 'string', format: 'uuid' },
          source: { type: 'string', enum: ['ai', 'manual'] },
          title: { type: 'string' },
          task_type: { type: 'string', enum: ['main', 'side'] },
          priority_score: { type: 'number' },
          priority_rank: { type: 'integer' },
          mental_load: { type: 'integer', minimum: 1, maximum: 5 },
          mental_load_label: { type: 'string' },
          estimated_minutes: { type: 'integer', minimum: 5, maximum: 480 },
          factors: {
            oneOf: [{ $ref: '#/components/schemas/TaskFactors' }, { type: 'null' }],
          },
          time_hint: {
            type: 'object',
            required: ['fixed_start', 'deadline'],
            properties: {
              fixed_start: { type: ['string', 'null'] },
              deadline: { type: ['string', 'null'] },
            },
          },
          outside_work_hours: { type: 'boolean' },
          scheduled_start: { type: ['string', 'null'] },
          scheduled_end: { type: ['string', 'null'] },
          source_quote: { type: ['string', 'null'] },
          ai_confidence: { type: ['string', 'null'], enum: ['low', 'medium', 'high', null] },
          overrides: {
            type: 'object',
            required: ['mental_load', 'estimated_minutes', 'task_type'],
            properties: {
              mental_load: { type: 'boolean' },
              estimated_minutes: { type: 'boolean' },
              task_type: { type: 'boolean' },
            },
          },
          status: { type: 'string', enum: ['todo', 'done', 'skipped'] },
          completed_at: { type: ['string', 'null'], format: 'date-time' },
        },
      },
      PlanResponse: {
        type: 'object',
        required: ['plan'],
        properties: {
          plan: {
            type: 'object',
            required: [
              'id',
              'plan_date',
              'ai_status',
              'ai_summary',
              'clarifying_questions',
              'capacity',
              'main_tasks',
              'side_tasks',
              'created_at',
              'updated_at',
            ],
            properties: {
              id: { type: 'string', format: 'uuid' },
              plan_date: { type: 'string', format: 'date' },
              ai_status: { type: 'string', enum: ['ok', 'needs_clarification', 'no_tasks', 'safety'] },
              ai_summary: { type: ['string', 'null'] },
              clarifying_questions: { type: 'array', items: { type: 'string' } },
              capacity: { $ref: '#/components/schemas/CapacitySummary' },
              main_tasks: { type: 'array', items: { $ref: '#/components/schemas/PlanTask' } },
              side_tasks: { type: 'array', items: { $ref: '#/components/schemas/PlanTask' } },
              created_at: { type: ['string', 'null'], format: 'date-time' },
              updated_at: { type: ['string', 'null'], format: 'date-time' },
            },
          },
        },
      },
      CreateManualTaskRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['title'],
        properties: {
          title: { type: 'string', minLength: 2, maxLength: 200, example: 'Review PR tim' },
          task_type: { type: 'string', enum: ['main', 'side'], default: 'side' },
          mental_load: { type: 'integer', minimum: 1, maximum: 5, default: 3 },
          estimated_minutes: { type: 'integer', minimum: 5, maximum: 480, default: 30 },
          outside_work_hours: { type: 'boolean', default: false },
          hint_fixed_start: { type: ['string', 'null'] },
          hint_deadline: { type: ['string', 'null'] },
          scheduled_start: { type: ['string', 'null'] },
          scheduled_end: { type: ['string', 'null'] },
        },
      },
      UpdateTaskRequest: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string', minLength: 2, maxLength: 200 },
          task_type: { type: 'string', enum: ['main', 'side'] },
          mental_load: { type: 'integer', minimum: 1, maximum: 5 },
          estimated_minutes: { type: 'integer', minimum: 5, maximum: 480 },
          outside_work_hours: { type: 'boolean' },
          hint_fixed_start: { type: ['string', 'null'] },
          hint_deadline: { type: ['string', 'null'] },
          scheduled_start: { type: ['string', 'null'] },
          scheduled_end: { type: ['string', 'null'] },
          status: { type: 'string', enum: ['todo', 'done', 'skipped'] },
        },
      },
      ScheduleWarning: {
        type: 'object',
        required: ['code', 'message'],
        properties: {
          code: { type: 'string', enum: ['BREAK_CONFLICT', 'OUTSIDE_WORK_HOURS', 'TASK_OVERLAP'] },
          message: { type: 'string' },
          related_task_id: { type: 'string', format: 'uuid' },
        },
      },
      TaskMutationResponse: {
        type: 'object',
        required: ['task', 'capacity', 'warnings'],
        properties: {
          task: { $ref: '#/components/schemas/PlanTask' },
          capacity: { $ref: '#/components/schemas/CapacitySummary' },
          warnings: { type: 'array', items: { $ref: '#/components/schemas/ScheduleWarning' } },
        },
      },
      DeleteTaskResponse: {
        type: 'object',
        required: ['deleted', 'capacity'],
        properties: {
          deleted: { type: 'boolean', example: true },
          capacity: { $ref: '#/components/schemas/CapacitySummary' },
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
        summary: 'Readiness probe (cek koneksi PostgreSQL)',
        operationId: 'getReadiness',
        responses: {
          '200': {
            description: 'Server dan PostgreSQL siap melayani permintaan',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ReadinessResponse' },
              },
            },
          },
          '503': {
            description: 'Koneksi PostgreSQL tidak tersedia',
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
    '/api/v1/onboarding': {
      get: {
        tags: ['Onboarding'],
        summary: 'Ambil profil jam kerja, istirahat, dan status onboarding',
        operationId: 'getOnboardingProfile',
        security: bearerSecurity,
        responses: {
          '200': {
            description: 'Profil kerja dan status onboarding',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OnboardingProfileResponse' },
              },
            },
          },
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
        },
      },
      put: {
        tags: ['Onboarding'],
        summary: 'Simpan atau perbarui jam kerja dan jam istirahat',
        operationId: 'upsertOnboardingProfile',
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpsertOnboardingRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Profil onboarding tersimpan',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OnboardingProfileResponse' },
              },
            },
          },
          '400': errorResponse('Validasi jam kerja atau istirahat gagal', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
        },
      },
    },
    '/api/v1/plans/generate': {
      post: {
        tags: ['Plans'],
        summary: 'Ubah curhatan menjadi daftar prioritas harian (maks 3 utama)',
        operationId: 'generateDailyPlan',
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/GeneratePlanRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Plan harian berhasil dibuat oleh Uwind',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PlanResponse' },
              },
            },
          },
          '400': errorResponse('Input curhatan tidak valid', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '409': errorResponse('Plan sudah ada atau sedang diproses', 'PLAN_ALREADY_EXISTS', 'Rencana untuk tanggal ini sudah ada. Aktifkan buat ulang kalau mau menggantinya.'),
          '422': errorResponse('Onboarding belum selesai', 'ONBOARDING_REQUIRED', 'Atur jam kerja dan istirahatmu dulu sebelum bikin rencana ya.'),
          '429': errorResponse('Terlalu banyak permintaan AI', 'AI_RATE_LIMITED', 'Uwind lagi butuh jeda sebentar karena banyak permintaan beruntun.'),
          '503': errorResponse('Layanan AI gagal menghasilkan JSON valid', 'AI_EXTRACTION_FAILED', 'Uwind lagi butuh waktu lebih lama memproses curhatanmu. Coba lagi sebentar ya.'),
        },
      },
    },
    '/api/v1/plans/{date}': {
      get: {
        tags: ['Plans'],
        summary: 'Ambil plan prioritas untuk tanggal tertentu (YYYY-MM-DD)',
        operationId: 'getPlanByDate',
        security: bearerSecurity,
        parameters: [
          {
            name: 'date',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'date' },
            example: '2026-11-30',
          },
        ],
        responses: {
          '200': {
            description: 'Detail plan harian',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PlanResponse' },
              },
            },
          },
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Plan belum ada', 'PLAN_NOT_FOUND', 'Belum ada rencana untuk tanggal tersebut.'),
        },
      },
    },
    '/api/v1/plans/{planId}/tasks': {
      post: {
        tags: ['Tasks'],
        summary: 'Tambah tugas manual ke plan',
        operationId: 'createManualTask',
        security: bearerSecurity,
        parameters: [
          {
            name: 'planId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateManualTaskRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Tugas manual berhasil ditambahkan',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TaskMutationResponse' },
              },
            },
          },
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Plan tidak ditemukan', 'PLAN_NOT_FOUND', 'Plan tidak ditemukan.'),
          '409': errorResponse('Tugas utama sudah mencapai batas 3', 'MAX_MAIN_TASKS_REACHED', 'Maksimal 3 tugas utama ya biar fokusmu nggak pecah.'),
        },
      },
    },
    '/api/v1/tasks/{id}': {
      patch: {
        tags: ['Tasks'],
        summary: 'Edit durasi, beban mental, tipe prioritas, jadwal manual, atau status tugas',
        operationId: 'updateTask',
        security: bearerSecurity,
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateTaskRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Tugas diperbarui beserta kapasitas terbaru dan peringatan jadwal opsional',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TaskMutationResponse' },
              },
            },
          },
          '400': errorResponse('Data edit tidak valid', 'VALIDATION_ERROR', 'Ada data yang belum pas nih. Coba cek lagi ya.'),
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Tugas tidak ditemukan', 'TASK_NOT_FOUND', 'Tugas tidak ditemukan.'),
          '409': errorResponse('Tugas utama sudah mencapai batas 3', 'MAX_MAIN_TASKS_REACHED', 'Maksimal 3 tugas utama ya biar fokusmu nggak pecah.'),
        },
      },
      delete: {
        tags: ['Tasks'],
        summary: 'Hapus tugas dari plan',
        operationId: 'deleteTask',
        security: bearerSecurity,
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          '200': {
            description: 'Tugas dihapus dan kapasitas dihitung ulang',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DeleteTaskResponse' },
              },
            },
          },
          '401': errorResponse('Belum login', 'UNAUTHORIZED', 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.'),
          '404': errorResponse('Tugas tidak ditemukan', 'TASK_NOT_FOUND', 'Tugas tidak ditemukan.'),
        },
      },
    },
  },
} as const;
