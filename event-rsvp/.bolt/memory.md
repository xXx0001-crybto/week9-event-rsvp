# Project memory

## Product intent & audience

- Event RSVP web app: organizers create/manage events (CRUD); visitors RSVP yes/no with name + email.
- Core flows: event list, event detail with RSVP form, create/edit event form.
- Capacity enforcement is a headline feature: block "yes" RSVPs when full, show "Event full", live count of yes RSVPs vs. capacity.
- Re-RSVP with the same email updates the existing response rather than duplicating it.
- Guests list with yes/no status shown on each event page.

## Brand personality & voice

- Clean, friendly, practical; helpful tone in validation and error messages.

## Visual design & UX direction

- Home page: grid of upcoming event cards sorted by date; each card shows date, location, progress bar of yes RSVPs vs. capacity, and a badge ("5 spots left" / "Full").
- Event detail: full event info, live attendance count with progress bar, RSVP form (name, email, yes/no), guest list below.
- Create/edit share one modal form (pre-filled for edit); delete uses a confirmation dialog.
- Validation with friendly inline error messages for required fields and email format.
- Built with JSX + Tailwind classes, React hooks, Lucide React icons (per template defaults).

## Decisions, constraints & rationale

- Vite + React framework; Supabase chosen for persistent storage (events + rsvps tables).
- Capacity enforced twice: blocked in UI and rejected at the database level (defense against bypassing the UI).
- Database migration applied with RLS enabled and grants verified; build and typecheck pass.
- Local run: `npm install` then `npm run dev`; Supabase connection pre-configured in the environment.

## Open questions & assumptions

- Assume single-tenant use without auth; anyone can create/edit/delete events (no admin roles).
- No email verification — attendees self-identify by email; duplicate emails overwrite prior RSVPs per event.
- "Upcoming" filtering by date assumed desirable on home page; past events behavior (hide vs. show) not specified.
- Notification emails (confirmations, waitlists) are out of scope unless requested.