# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are Indonesian Gen Z students and young professionals managing daily tasks alongside their mental load. The app also supports psychologist accounts (`/psikolog`) for care coordination.

## Product Purpose

Uwind (in the `heisenbug` repository) is a calm, human, distraction-free daily planner web application that turns free-form personal reflections ("curhat") into calibrated daily plans, paired with gentle focus sessions, stretch/rest breaks, end-of-day wrap-ups, and psychologist care access.

## Positioning

Instead of treating productivity as an isolated checklist, Uwind converts unstructured "curhat" into realistic, mental-load-calibrated daily plans and integrates focus, rest (`Rehat`), reflection (`Tutup Hari`), and professional care in one low-pressure flow.

## Operating Context

Web application built with React 19, Vite, TypeScript, and Tailwind CSS (`frontend/`), backed by an Express 5 + TypeScript + MySQL REST API (`backend/`) proxied at `/api` and `/health`. Includes onboarding work-hour capacity and 6-factor mental load calibration, dashboard, focus timer with ambient audio, calendar (`Kalender`), insights (`Insight`), care directory/booking/sessions (`Care`), and a psychologist portal (`/psikolog`).

## Capabilities and Constraints

- Confirmed routes and surfaces include landing (`/`), auth flows (login, signup, email verification, password reset), onboarding (`/onboarding`), main app (`/dashboard`, `/fokus`, `/rehat`, `/kalender`, `/tutup-hari`, `/insight`, `/care`, `/profil`), privacy policy (`/privasi`), and psychologist view (`/psikolog`).
- Existing codebase uses Indonesian-language UI copy and supports both regular user and `psychologist` account roles.
- Formal brand/copy lock-in preferences were not explicitly confirmed during init (treat existing Uwind name, `/brand/uwind-mark.png`, and Indonesian copy as incumbent repo conventions unless the user directs otherwise).

## Brand Commitments

- Product name: Uwind
- Brand mark present at `frontend/public/brand/uwind-mark.png`

## Evidence on Hand

- `README.md` and `frontend/README.md` describing the Curhat-to-Plan planner, onboarding work-hour capacity, and 6-factor mental load calibration
- Existing frontend implementation across `frontend/src/pages/` and `frontend/src/components/`

## Product Principles

- Keep planning calm, human, and low-pressure rather than overwhelming.
- Calibrate daily plans to real work-hour capacity and mental load, not idealized output.
- Support the full daily rhythm: curhat/planning, focus, rest, end-of-day closure, and care when needed.
