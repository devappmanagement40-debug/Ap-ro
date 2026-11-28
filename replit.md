# DIAMANT

## Project Overview
Full-stack investment and payments platform. Express + TypeScript backend, React + Vite frontend, PostgreSQL (Supabase) via Drizzle ORM, Passport.js session auth, NowPayments crypto integration.

## Stack
- **Backend**: Express 5, TypeScript, Passport.js (local strategy), Drizzle ORM
- **Frontend**: React 18, Vite, Tailwind CSS, Radix UI, TanStack Query, Wouter
- **Database**: PostgreSQL via Supabase (pooler connection)
- **Payments**: NowPayments (crypto)

## Running the app
Install the imported dependencies with `pnpm install --frozen-lockfile`.
Set `SUPABASE_DATABASE_URL` and `SESSION_SECRET` in Replit Secrets, then use
the **Run** button (`Start application`) to start the existing app on port 5000.

```bash
npm run dev       # development (port 5000)
npm run build     # production build
npm start         # serve production build
npm run db:push   # explicit schema change: review the target database first
```

Development does not run `db:push`, startup seeding, or legacy-data migrations.
The Supabase connection can target the same database as Plesk: normal actions
such as registration, purchases, and admin edits still write to that database.
Do not test financial operations against live accounts.

## Required Secrets
- `SUPABASE_DATABASE_URL` — Supabase PostgreSQL pooler connection string
- `SESSION_SECRET` — express-session secret

## Environment Variables
- `PORT` — defaults to 5000
- `APP_URL` / `PUBLIC_URL` — public HTTPS URL read from the Plesk environment (`APP_URL` has priority); no hard-coded domain fallback is used, and payment callbacks remain unavailable until one is valid

## Notes
- Production startup retains its existing seeding and migration behavior.
- Production deployment targets Plesk (nginx reverse proxy + Passenger)
- See `.agents/memory/` for architecture decisions and known quirks

## User Preferences
- After each requested change is complete and verified, commit the finished project changes and push them to `origin/main` on `devappmanagement40-debug/Deva`. Do not push unfinished intermediate work. This repository is public, so never commit secrets or sensitive data.
