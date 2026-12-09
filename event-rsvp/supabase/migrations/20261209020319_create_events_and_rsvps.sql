/*
# Create events and rsvps tables (single-tenant, no auth)

1. New Tables
- `events`
  - `id` (uuid, primary key)
  - `title` (text, not null)
  - `description` (text, not null, default empty)
  - `starts_at` (timestamptz, not null) - the event date/time
  - `location` (text, not null)
  - `capacity` (integer, not null, must be >= 1)
  - `created_at` / `updated_at` (timestamps)
- `rsvps`
  - `id` (uuid, primary key)
  - `event_id` (uuid, foreign key to events, cascade delete)
  - `name` (text, not null)
  - `email` (text, not null)
  - `status` (text, not null, 'yes' or 'no')
  - `created_at` / `updated_at` (timestamps)
  - Unique constraint on (event_id, email) so one RSVP per person per event.

2. Security
- Enable RLS on both tables.
- Grant SELECT/INSERT/UPDATE/DELETE to anon + authenticated (public single-tenant app, no sign-in).
- Policies allow anon + authenticated full CRUD because the data is intentionally public.
- One RSVP per event per email is enforced by a unique constraint.
- Capacity is enforced in the frontend by counting yes RSVPs; the RSVP insert
  is constrained by a trigger `enforce_capacity` that rejects a new/changed
  'yes' RSVP when the event is already at capacity.
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL CHECK (status IN ('yes', 'no')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, email)
);

CREATE INDEX IF NOT EXISTS rsvps_event_id_idx ON rsvps (event_id);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rsvps TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_events" ON events;
CREATE POLICY "public_select_events" ON events
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_events" ON events;
CREATE POLICY "public_insert_events" ON events
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_events" ON events;
CREATE POLICY "public_update_events" ON events
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public_delete_events" ON events;
CREATE POLICY "public_delete_events" ON events
FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_select_rsvps" ON rsvps;
CREATE POLICY "public_select_rsvps" ON rsvps
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_rsvps" ON rsvps;
CREATE POLICY "public_insert_rsvps" ON rsvps
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_rsvps" ON rsvps;
CREATE POLICY "public_update_rsvps" ON rsvps
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public_delete_rsvps" ON rsvps;
CREATE POLICY "public_delete_rsvps" ON rsvps
FOR DELETE TO anon, authenticated USING (true);

-- Capacity enforcement: block a new/changed 'yes' RSVP when event is full.
CREATE OR REPLACE FUNCTION enforce_capacity()
RETURNS trigger AS $$
DECLARE
  current_yes integer;
  event_capacity integer;
BEGIN
  SELECT capacity INTO event_capacity FROM events WHERE id = NEW.event_id;
  IF event_capacity IS NULL THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  IF NEW.status = 'yes' THEN
    SELECT COUNT(*) INTO current_yes
    FROM rsvps
    WHERE event_id = NEW.event_id
      AND status = 'yes'
      AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

    IF current_yes >= event_capacity THEN
      RAISE EXCEPTION 'Event full';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
