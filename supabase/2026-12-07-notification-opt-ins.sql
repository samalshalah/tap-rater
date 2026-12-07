BEGIN;
-- Every customer email is opt-in (only invoices and order emails send without asking).
-- 1) Three more per-location email choices, all off: ranking drops (heat map), holiday-hours reminders and the
--    monthly Google results report. Existing rows get false, so nobody starts receiving anything new.
ALTER TABLE review_email_preferences
  ADD COLUMN IF NOT EXISTS rank_drop boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS holiday_hours boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS google_results boolean NOT NULL DEFAULT false;
-- 2) Ranking-drop emails record one row per location and scan in local_pro_notices, so the same drop is never
--    emailed twice. The job claims the row before sending.
ALTER TABLE local_pro_notices DROP CONSTRAINT IF EXISTS local_pro_notices_kind_check;
ALTER TABLE local_pro_notices ADD CONSTRAINT local_pro_notices_kind_check CHECK (kind IN ('holiday','monthly_report','rank_drop'));
COMMIT;

-- Undo (deploy the previous app version first; it doesn't read these columns):
-- BEGIN;
-- DELETE FROM local_pro_notices WHERE kind='rank_drop';
-- ALTER TABLE local_pro_notices DROP CONSTRAINT IF EXISTS local_pro_notices_kind_check;
-- ALTER TABLE local_pro_notices ADD CONSTRAINT local_pro_notices_kind_check CHECK (kind IN ('holiday','monthly_report'));
-- ALTER TABLE review_email_preferences DROP COLUMN IF EXISTS rank_drop, DROP COLUMN IF EXISTS holiday_hours, DROP COLUMN IF EXISTS google_results;
-- COMMIT;
