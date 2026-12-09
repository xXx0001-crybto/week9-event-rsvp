# Week 9: The Software Factory: Generate & Critique

**Student:** Riza Arslan
**Repository:** https://github.com/xXx0001-crybto/week9-event-rsvp (app in [`event-rsvp/`](event-rsvp/))
**Generator:** bolt.new → React + Vite + TypeScript + Tailwind, with Supabase (PostgreSQL)
**Fixes by:** me, with Claude Code. I did **not** re-prompt Bolt for any of them (see Part 3).

---

## 1. Prompt and iterations

**One prompt, one iteration, no follow-ups.** I pasted the course's starter prompt into Bolt
unchanged and exported the first result:

```text
Build a small Event RSVP web app.

Entities
- Event: title, description, date/time, location, capacity (integer).
- RSVP: attendee name, email, status (yes / no), linked to an event.

Features
- Create, view, edit, and delete events (CRUD).
- On an event page, a visitor can RSVP yes or no with their name and email.
- Enforce capacity: block new yes RSVPs once the event is full; show "Event full".
- Show a live count of yes RSVPs vs. capacity on each event.
- Basic validation (required fields, valid email) and friendly error messages.

Tech
- Any modern full-stack default the generator prefers.
- Persistent storage (a database or file store).
- A clean, simple UI that surfaces: list of events, event detail + RSVP form, and a "create event" form.

Deliverable
- A running app with clear instructions to run it locally.
```

The first commit in the repository (`843559c`) is that export, untouched. I left out Bolt's
`.env` (it holds the Supabase URL and key of the database Bolt created for me).

**How I evaluated it.** I read all of the generated code (about 1,100 lines), then tested it in
three ways:
1. `npm run typecheck`, `lint` and `build`.
2. The Supabase schema on a **real PostgreSQL 16** (all of Bolt's rules live in SQL
   migrations): [`supabase/tests/db_checks.py`](event-rsvp/supabase/tests/db_checks.py), including a
   test where two visitors take the last seat at the same moment.
3. The UI in a headless browser against a mocked Supabase API
   ([`docs/evidence/ui_smoke.py`](docs/evidence/ui_smoke.py)).

**What I did not do:** run the finished app against a real hosted Supabase project, because
my build environment can't reach one. So the queries were checked against a real PostgreSQL
and a mocked API, not against Supabase's own API layer.

## 2. What Bolt got right

- It covers the whole brief: event CRUD, RSVP yes/no, "Event full", live count with a progress
  bar, validation with friendly messages, a delete confirmation, loading and empty states.
- Capacity was enforced **in the database** with a trigger, not only in the browser. That
  is the right place, and it held for a single visitor (check 1 below passes on the
  original).
- It added a unique constraint on (event, email) so the same address can't RSVP twice.
- Clean, readable component structure and a design that looks finished.

## 3. Issues found and fixed

All fixes are mine, written in the code or SQL, one commit each. I did not re-prompt Bolt:
the problems are about what the generator never tests (concurrency, letter case, who can read
what), and a re-prompt would have needed me to describe each one precisely anyway, so
fixing the code directly was the faster and more reliable route.

### Issue 1: `npm run typecheck` fails (4 errors), hidden because the build passes
Fix commit `b39458f` · `src/lib/types.ts`, `App.tsx`, `EventDetail.tsx`
- **Found by:** running the project's own `typecheck` script. Vite doesn't type-check, so
  `npm run build` and Bolt's preview showed nothing.
- **Cause:** the row types were declared as `interface`s, which don't satisfy the Supabase
  client's generic constraints. Every `insert` and `update` argument therefore resolved to `never`.
- **Fix:** row types as type aliases, the `Relationships`, `Views`, `Functions` fields the client
  expects, and explicit result types on the two joined queries.
- **Verified:** `typecheck` exit code 2 → 0, lint and build still pass. CI now runs the type check.

### Issue 2: Two people can take the last seat (overbooking race)
Fix commit `c073366` · `supabase/migrations/20261209040000_harden_rsvps.sql`
- **Found by:** reading the capacity trigger: it counts existing "yes" rows without locking, so
  two RSVPs that arrive together both see "one seat left". **Reproduced:** two simultaneous
  transactions for a capacity-1 event ended with **2 yes RSVPs**.
- **Fix:** the trigger first locks the event row (`SELECT … FOR NO KEY UPDATE`), so a second RSVP
  for the same event waits until the first has committed and then sees it.
- **Verified:** the same test now ends with 1 yes; the other visitor gets "Event full".

### Issue 3: One person can take several seats, and capacity can be cut below attendance
Same commit `c073366`
- **Duplicate emails:** the unique constraint was case-sensitive, so `ann@x.com` and `ANN@x.com`
  were two guests. The app's own lookup lowercased the email, which hid it in the normal path
  (a second tab or a direct API call still got through). **Fix:** emails are stored lower-case
  and the unique index is on `lower(email)`; existing duplicates are merged by the migration
  (tested on sample messy data).
- **Capacity below attendance:** editing an event from capacity 5 to 1 with 3 people attending was
  accepted, leaving "3 of 1 attending". **Fix:** a trigger on `events` rejects it with
  "Capacity cannot be lower than the N guests already attending", and the edit form shows that message.

### Issue 4: Validation existed only in the browser
Same commit `c073366`
- The database accepted a blank title, a blank name, an invalid email and a 2,000,000-character
  title, as soon as the request skipped the form. **Fix:** CHECK constraints for title (1 to
  120), location (1 to 200), description (≤ 2,000), name (1 to 100), email format and length
  (≤ 254), and capacity (≤ 100,000). The browser limits (`src/lib/validation.ts`) match them and
  have unit tests.

### Issue 5: Every visitor could read every guest's email address
Fix commit `89828c0` · `supabase/migrations/20261209050000_private_guest_emails.sql`
- **Found by:** the policies. The `rsvps` table was readable by `anon` (`USING (true)`), and the
  guest list printed each email next to the name. Anyone could collect all addresses, even
  without opening the app, by calling the API directly.
- **Fix:** `rsvps` is closed to `anon`. The browser reads names and yes/no from a view
  (`public_rsvps`, no email column) and counts from `event_attendance`, and writes through one
  function, `submit_rsvp()`. It lower-cases the email, updates an earlier RSVP from the same
  person (including on a full event) and still goes through the capacity trigger. The guest list
  shows names only.
- **Verified:** `anon` reading `rsvps` → `permission denied`; the public view has no email
  column; in the browser test the page text contains no email address.

### Evidence

The same database checks, run against Bolt's original two migrations and then with my two
(full output in [`docs/evidence/`](docs/evidence/)):

| Check | Original | After fixes |
|---|---|---|
| Third "yes" on a capacity-2 event is rejected | pass | pass |
| A "no" is still accepted on a full event | pass | pass |
| One RSVP per person, whatever the email's letter case | **fail** (2 rows) | pass |
| Capacity can't be lowered below attendance | **fail** | pass |
| Two simultaneous RSVPs for the last seat | **fail** (2 yes, capacity 1) | pass |
| Blank title / 2M-character title rejected | **fail** / **fail** | pass / pass |
| Blank name / invalid email rejected | **fail** / **fail** | pass / pass |
| Anonymous visitors can't read guest emails | **fail** | pass |
| *New:* public view has no email column; re-submitting your own RSVP on a full event updates it | n/a | pass, pass, pass |
| **Total** | **2 of 10** | **13 of 13** |

Also passing: `typecheck`, `lint`, `build`, 7 validation unit tests, and the browser test. CI
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs all of these on every push.

### Not fixed (and why)
- **No sign-in:** anyone can still edit or delete any event. The brief asked for a public app;
  a real fix needs authentication and an owner per event, which is a design decision, not a bug fix.
- **RSVPs aren't verified:** someone who knows an email address can change that person's RSVP.
  Email confirmation would fix it.
- **Past dates and rate limiting:** not handled.
These are listed in the README too.

## 4. What I learned

Generating the app took one prompt and a few minutes, and it looked finished, but reviewing it
took far longer than the generation: every real problem was something the generator never
tests (two people at once, upper vs lower case, who can read the data), and none of them showed
up in the preview. Building by hand would have been slower, but I would have been forced to think
about those cases while writing the code; with generated code, they only appear if I go looking
for them, so the engineer's job really does become evaluating and integrating. If this app had to
improve itself with minimal human input, the **database rules and permissions would break first**:
each new feature is another chance to loosen a policy or skip a lock, and nothing in the browser
would show it. The guardrail I'd add is the one in this repository: a CI gate where the type check,
the tests and the database checks (concurrency, privacy, validation) must all pass before any
automatic change is merged, with a human review required whenever a migration or access policy changes.
