export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown, code = 'BAD_REQUEST') {
    super(400, code, message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Sesi kamu belum aktif atau sudah berakhir. Yuk masuk lagi.', code = 'UNAUTHORIZED') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Kamu tidak punya akses untuk tindakan ini.', code = 'FORBIDDEN') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Data yang dicari tidak ditemukan.', code = 'NOT_FOUND') {
    super(404, code, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = 'CONFLICT') {
    super(409, code, message);
  }
}

export class UnprocessableError extends AppError {
  constructor(message: string, details?: unknown, code = 'UNPROCESSABLE_ENTITY') {
    super(422, code, message, details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message = 'Terlalu banyak percobaan dalam waktu singkat. Tarik napas sebentar, lalu coba lagi ya.',
    code = 'RATE_LIMITED',
  ) {
    super(429, code, message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Layanan sedang sibuk. Coba sebentar lagi ya.', code = 'SERVICE_UNAVAILABLE') {
    super(503, code, message);
  }
}
