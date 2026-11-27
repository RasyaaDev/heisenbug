# Heisenbug

Daily planner web application designed to feel human, calm, and distraction-free.

## Repository Structure

- [`backend/`](./backend/README.md) — Express 5 + TypeScript + MySQL REST API (Register, Login, Refresh Rotation, Logout, OpenAPI 3.1 + Scalar docs)
- `frontend/` — Web client application (upcoming)

## Quick Start (Backend)

```bash
cd backend
cp .env.example .env
npm install
npm run db:migrate
npm run dev
```

Interactive API docs are available at `GET /docs` (OpenAPI 3.1 JSON at `GET /docs/openapi.json`) when `DOCS_ENABLED=true`.
