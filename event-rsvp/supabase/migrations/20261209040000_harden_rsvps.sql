/*
# Harden RSVPs: capacity race, duplicate emails, server-side validation

Fixes found while testing the generated schema against a real PostgreSQL:

1. Overbooking race: two RSVPs for the last seat, sent at the same moment, both passed
   the capacity trigger (it counted rows without locking). The trigger now locks the
   event row first, so concurrent RSVPs for one event are handled one at a time.
2. Capacity can no longer be edited below the number of guests already attending.
3. "One RSVP per email" was case-sensitive (ann@x.com and ANN@x.com were two people).
   Emails are now stored lower-case and the unique index is on lower(email).
4. The checks that existed only in the browser (blank title, bad email, huge text) are now
   also enforced by the database.
*/

-- 3. Normalise existing data, then make the uniqueness case-insensitive.
DELETE FROM rsvps a
USING rsvps b
WHERE a.event_id = b.event_id
  AND lower(btrim(a.email)) = lower(btrim(b.email))
  AND (a.created_at, a.id) > (b.created_at, b.id);

UPDATE rsvps SET email = lower(btrim(email)), name = btrim(name);

ALTER TABLE rsvps DROP CONSTRAINT IF EXISTS rsvps_event_id_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS rsvps_event_email_ci_key ON rsvps (event_id, lower(email));

-- 4. Server-side validation. NOT VALID: existing rows are left alone, new and
-- updated rows are checked.
ALTER TABLE events
  ADD CONSTRAINT events_title_len CHECK (char_length(btrim(title)) BETWEEN 1 AND 120) NOT VALID,
  ADD CONSTRAINT events_location_len CHECK (char_length(btrim(location)) BETWEEN 1 AND 200) NOT VALID,
  ADD CONSTRAINT events_description_len CHECK (char_length(description) <= 2000) NOT VALID,
  ADD CONSTRAINT events_capacity_max CHECK (capacity <= 100000) NOT VALID;

ALTER TABLE rsvps
  ADD CONSTRAINT rsvps_name_len CHECK (char_length(btrim(name)) BETWEEN 1 AND 100) NOT VALID,
  ADD CONSTRAINT rsvps_email_format CHECK (
    char_length(email) <= 254 AND email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  ) NOT VALID;

-- 1. Capacity trigger that serialises RSVPs per event.
CREATE OR REPLACE FUNCTION enforce_capacity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  current_yes integer;
  event_capacity integer;
BEGIN
  -- The lock makes a second RSVP for the same event wait until the first has committed,
  -- so the count below always includes it.
  SELECT capacity INTO event_capacity FROM events WHERE id = NEW.event_id FOR NO KEY UPDATE;
  IF event_capacity IS NULL THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  IF NEW.status = 'yes' THEN
    SELECT COUNT(*) INTO current_yes
    FROM rsvps
    WHERE event_id = NEW.event_id
      AND status = 'yes'
      AND id <> NEW.id;

    IF current_yes >= event_capacity THEN
      RAISE EXCEPTION 'Event full';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Capacity cannot drop below the guests already attending.
CREATE OR REPLACE FUNCTION enforce_capacity_not_below_attendance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  yes_count integer;
BEGIN
  SELECT COUNT(*) INTO yes_count FROM rsvps WHERE event_id = NEW.id AND status = 'yes';
  IF NEW.capacity < yes_count THEN
    RAISE EXCEPTION 'Capacity cannot be lower than the % guests already attending', yes_count;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS events_capacity_floor ON events;
CREATE TRIGGER events_capacity_floor
BEFORE UPDATE OF capacity ON events
FOR EACH ROW EXECUTE FUNCTION enforce_capacity_not_below_attendance();
