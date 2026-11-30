# Heisenbug Backend (Auth Service)

Express 5 + TypeScript + MySQL REST API focused on hardened user registration (`nama`, `usn`, `email`, `pw`), login, refresh-token rotation, session management, and interactive OpenAPI 3.1 + Scalar documentation.

## Features & Security Controls

- **Argon2id Password Hashing**: Native Node.js `crypto.argon2('argon2id')` (`m=65536, t=3, p=1`) with CSPRNG 16-byte salts, timing-safe comparison, and dummy hash verification for missing accounts to prevent user enumeration.
- **Short-Lived JWT + Rotating Refresh Cookies**:
  - `HS256` JWT access tokens (pinned algorithm, `issuer`, `audience`, default 15 min TTL).
  - 384-bit opaque refresh tokens stored as `SHA-256` digests in `refresh_tokens`, delivered in `HttpOnly`, `SameSite=Lax` cookies scoped to `/api/v1/auth`.
  - Reuse detection: replaying a revoked refresh token immediately revokes the entire token family.
- **Brute-Force & Abuse Protection**:
  - Account lockout after 5 consecutive failed logins (15-minute lock window).
  - Endpoint-specific IP rate limiters (`register`: 15/15m, `login`: 15/15m, `refresh`: 30/15m, global: 200/15m).
  - Strict Zod v4 boundary validation blocking unknown/mass-assignment fields.
- **HTTP & Database Hardening**:
  - `helmet` CSP/HSTS/`nosniff`/`no-referrer`, strict `CORS_ORIGINS` allowlist, Origin/Referer CSRF verification on cookie endpoints, `compression`, `32kb` JSON limit, `X-Powered-By` disabled.
  - `mysql2/promise` connection pool with `multipleStatements: false` and parameterized queries.
  - Pino structured logging with credential/token redaction.
- **Interactive API Docs (OpenAPI 3.1 + Scalar)**:
  - `GET /docs` renders the Scalar API Reference UI with browser *Try It Out* and `curl`/`fetch` examples.
  - `GET /docs/openapi.json` serves the OpenAPI 3.1.0 JSON schema (ready to import into Postman, Insomnia, Bruno, or frontend codegen).
  - Controlled via `DOCS_ENABLED` (`true` by default in `development`/`test`, `false` in `production` unless explicitly set to `true`).

## Setup

1. Copy `.env.example` to `.env` and fill database credentials and `JWT_ACCESS_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run database migrations:
   ```bash
   npm run db:migrate
   ```
4. Start development or production server:
   ```bash
   npm run dev
   # or
   npm run build && npm start
   ```

## Scripts

- `npm run dev` — Run with `tsx watch`
- `npm run typecheck` — TypeScript strict check (`tsc --noEmit`)
- `npm run build` — Compile to `dist/`
- `npm start` — Run compiled `dist/server.js`
- `npm run db:migrate` — Apply SQL migrations in `src/db/migrations/`
- `npm test` — Run end-to-end integration tests against MySQL

## Endpoints

| Method     | Path                                        | Auth   | Description                                                      |
| :--------- | :------------------------------------------ | :----- | :--------------------------------------------------------------- |
| `GET`    | `/docs`                                   | Public | Scalar interactive API reference UI (when `DOCS_ENABLED=true`) |
| `GET`    | `/docs/openapi.json`                      | Public | OpenAPI 3.1.0 JSON specification                                 |
| `GET`    | `/health`                                 | Public | Liveness probe                                                   |
| `GET`    | `/health/ready`                           | Public | MySQL readiness probe                                            |
| `POST`   | `/api/v1/auth/register`                   | Public | Register with `nama`, `usn`, `email`, `pw`               |
| `POST`   | `/api/v1/auth/login`                      | Public | Login via `identifier`/`email`/`usn` + `pw`              |
| `POST`   | `/api/v1/auth/refresh`                    | Cookie | Rotate refresh token & issue new access token                    |
| `POST`   | `/api/v1/auth/logout`                     | Cookie | Revoke current session and clear cookie                          |
| `POST`   | `/api/v1/auth/logout-all`                 | Bearer | Revoke all active sessions for user                              |
| `GET`    | `/api/v1/auth/me` (`GET /api/v1/me`)    | Bearer | Get authenticated user profile                                   |
| `DELETE` | `/api/v1/auth/me` (`DELETE /api/v1/me`) | Bearer | Permanently delete user account (`{ "confirm": true }`)        |

### Register Example

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "nama": "Nadia Putri",
    "usn": "nadiaputri",
    "email": "nadia@example.com",
    "pw": "Rahasia123"
  }'
```

### Login Example

```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "nadiaputri",
    "pw": "Rahasia123"
  }'
```
