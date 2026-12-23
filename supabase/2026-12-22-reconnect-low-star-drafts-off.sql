-- Policy (2026-11-30): drafts for 1-3 star reviews are off unless the client asks for them.
-- Reconnecting a removed Google location still switched them on. This changes only that one line of the live
-- function prepare_customer_location_reconnect(). No location's current setting is changed.
-- Undo: run the same block with 'true' and 'false' swapped in the two assignments.
BEGIN;
DO $migration$
DECLARE
  current_definition text := pg_get_functiondef('prepare_customer_location_reconnect()'::regprocedure);
BEGIN
  IF position('NEW.draft_low_stars := false;' IN current_definition) > 0 THEN RETURN; END IF;
  IF position('NEW.draft_low_stars := true;' IN current_definition) = 0 THEN
    RAISE EXCEPTION 'prepare_customer_location_reconnect() no longer sets draft_low_stars; nothing changed';
  END IF;
  EXECUTE replace(current_definition, 'NEW.draft_low_stars := true;', 'NEW.draft_low_stars := false;');
END
$migration$;
COMMIT;
