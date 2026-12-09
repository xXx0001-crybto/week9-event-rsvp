# Event RSVP

A small app to create events, collect RSVPs (yes/no) and enforce capacity. Generated with
[bolt.new](https://bolt.new) from one prompt, then reviewed and fixed. See
[`../writeup.md`](../writeup.md) for what was wrong and how each issue was fixed.

**Stack:** React 18 + Vite + TypeScript + Tailwind CSS, with [Supabase](https://supabase.com)
(PostgreSQL) for storage.

Features: create / view / edit / delete events; RSVP yes or no with name and email; "Event
full" once capacity is reached; live yes-count against capacity; validation with friendly
errors; guest list shows names only (emails stay private).

## Prerequisites

- **Node.js 20.19 or newer** (or 22.12+), with npm. Check with `node -v`.
- **A free Supabase project.** The app stores data in a hosted PostgreSQL database, so it
  cannot run without one. Create it at https://supabase.com/dashboard (New project). No credit
  card is needed.

## Install and run

1. **Install the packages**
   ```bash
   cd event-rsvp
   npm install
   ```
2. **Create the database tables.** In your Supabase project open **SQL Editor → New query**,
   then paste and run each file from [`supabase/migrations/`](supabase/migrations/) **one at a
   time, in this order**:
   1. `20261209020319_create_events_and_rsvps.sql`
   2. `20261209020330_rsvps_capacity_triggers.sql`
   3. `20261209040000_harden_rsvps.sql`
   4. `20261209050000_private_guest_emails.sql`

   (If you use the Supabase CLI, `supabase link` then `supabase db push` applies all four.)
3. **Add your project keys.** Copy the example file and fill in the two values from
   **Project Settings → API** (the *Project URL* and the *anon public* key):
   ```bash
   cp .env.example .env        # on Windows PowerShell: Copy-Item .env.example .env
   ```
4. **Start the app**
   ```bash
   npm run dev
   ```
   Open http://localhost:5173.

## Environment variables

| Variable | Required | Meaning |
|---|---|---|
| `VITE_SUPABASE_URL` | yes | Your Supabase project URL, e.g. `https://abcd1234.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | yes | The project's `anon` public key (safe to expose in a browser app, but see the limitations below) |

`.env` is git-ignored. Never commit it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm test` | Unit tests for the validation rules (Vitest) |

### Database checks (optional)

`supabase/tests/db_checks.py` applies the migrations to a throwaway PostgreSQL and checks the
rules that must hold whatever the browser sends: capacity (including two people racing for
the last seat), one RSVP per person, server-side validation and private emails. It never
touches your Supabase project.

```bash
pip install "psycopg[binary]"
docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=pw postgres:16
PGHOST=localhost PGUSER=postgres PGPASSWORD=pw python supabase/tests/db_checks.py
```

On Windows PowerShell set the variables first: `$env:PGHOST="localhost"; $env:PGUSER="postgres"; $env:PGPASSWORD="pw"`.

GitHub Actions runs the type check, lint, unit tests, build and these database checks on every
push (`.github/workflows/ci.yml`).

## Project layout

```
src/App.tsx                    page shell, event list loading, simple /event/:id routing
src/components/EventList.tsx   event cards, create / edit / delete dialogs
src/components/EventForm.tsx   create and edit form
src/components/EventDetail.tsx RSVP form, attendance bar, guest list
src/lib/validation.ts          client-side validation (mirrors the database rules)
src/lib/types.ts               TypeScript types for the Supabase schema
supabase/migrations/           the database schema, in order
supabase/tests/db_checks.py    database checks
```

## Known limitations

- **There is no sign-in.** The brief asked for a public app, so anyone with the page can edit
  or delete any event. Do not use it for real events before adding authentication and tying
  events to their organiser.
- **RSVPs are not verified.** Someone who knows another person's email address can change
  that person's RSVP. Email confirmation would fix this.
- Past dates are allowed and there is no rate limiting.
- Because the anon key is in the browser, anyone who has your `.env` values can write to your
  database in the same ways the app can. Use a throwaway Supabase project for demos.
