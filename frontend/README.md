# Heisenbug Frontend (AI Test Mockup)

React 19 + Vite + TypeScript workbench for testing the Heisenbug backend AI planner (`Curhat-to-Plan`), onboarding work-hour capacity, 6-factor mental load calibration, manual task controls, and raw API JSON inspection.

## Setup & Running Locally

1. Ensure the backend server is configured and running on port `4000` (with MySQL migrations applied):
   ```powershell
   cd ..\backend
   npm run db:migrate
   npm run dev
   ```
2. Install frontend dependencies and start Vite on port `5173`:
   ```powershell
   cd ..\frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`. Vite proxies `/api` and `/health` requests to `http://localhost:4000` while preserving browser `Origin` and `HttpOnly` refresh cookies.

## Scripts

- `npm run dev` — Start Vite dev server on port `5173`
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm run build` — Typecheck and build production bundle to `dist/`
- `npm run preview` — Preview production build locally
