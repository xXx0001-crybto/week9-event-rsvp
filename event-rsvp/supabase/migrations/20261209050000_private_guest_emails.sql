/*
# Private guest emails

Guest emails were readable by every visitor (anon could SELECT all of `rsvps`, and the
guest list showed them). The `rsvps` table is now closed to anon and authenticated users.

- Names and yes/no status are read through the `public_rsvps` view (no email column).
- Attendance counts are read through the `event_attendance` view.
- RSVPs are written through the `submit_rsvp()` function, which normalises the email,
  updates an existing RSVP from the same person, and still goes through the capacity trigger.
*/

DROP POLICY IF EXISTS "public_select_rsvps" ON rsvps;
DROP POLICY IF EXISTS "public_insert_rsvps" ON rsvps;
DROP POLICY IF EXISTS "public_update_rsvps" ON rsvps;
DROP POLICY IF EXISTS "public_delete_rsvps" ON rsvps;
REVOKE ALL ON rsvps FROM anon, authenticated;

-- Views run with their owner's rights, so they can read rsvps although anon cannot.
CREATE OR REPLACE VIEW public_rsvps AS
  SELECT id, event_id, name, status, created_at FROM rsvps;

CREATE OR REPLACE VIEW event_attendance AS
  SELECT event_id,
         COUNT(*) FILTER (WHERE status = 'yes')::int AS yes_count,
         COUNT(*) FILTER (WHERE status = 'no')::int AS no_count
  FROM rsvps
  GROUP BY event_id;

GRANT SELECT ON public_rsvps, event_attendance TO anon, authenticated;

-- One RSVP per person per event; an existing RSVP (same email, any case) is updated.
CREATE OR REPLACE FUNCTION submit_rsvp(
  p_event_id uuid,
  p_name text,
  p_email text,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
  v_id uuid;
BEGIN
  PERFORM 1 FROM events WHERE id = p_event_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  SELECT id INTO v_id FROM rsvps WHERE event_id = p_event_id AND lower(email) = v_email;

  IF v_id IS NULL THEN
    INSERT INTO rsvps (event_id, name, email, status)
    VALUES (p_event_id, btrim(p_name), v_email, p_status);
  ELSE
    UPDATE rsvps SET name = btrim(p_name), status = p_status, updated_at = now()
    WHERE id = v_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION submit_rsvp(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) TO anon, authenticated;
