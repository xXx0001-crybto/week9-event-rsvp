/*
# Attach capacity trigger to rsvps

1. Triggers
- Adds BEFORE INSERT and BEFORE UPDATE triggers on `rsvps` that run
  `enforce_capacity()` (created in the previous migration), rejecting a
  yes RSVP when the event has reached capacity.
*/

DROP TRIGGER IF EXISTS rsvps_capacity_insert ON rsvps;
CREATE TRIGGER rsvps_capacity_insert
BEFORE INSERT ON rsvps
FOR EACH ROW EXECUTE FUNCTION enforce_capacity();

DROP TRIGGER IF EXISTS rsvps_capacity_update ON rsvps;
CREATE TRIGGER rsvps_capacity_update
BEFORE UPDATE ON rsvps
FOR EACH ROW EXECUTE FUNCTION enforce_capacity();
