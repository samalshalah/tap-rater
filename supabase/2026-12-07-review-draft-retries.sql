BEGIN;
-- 4–5★ reviews whose AI reply fails every quality check are retried the next day (up to 3 times)
-- instead of being left with an empty draft. This counts those retries. New column only, default 0.
ALTER TABLE google_live_reviews ADD COLUMN IF NOT EXISTS auto_draft_retries smallint NOT NULL DEFAULT 0;
COMMIT;

-- Undo (deploy the previous app version first; it doesn't read this column):
-- ALTER TABLE google_live_reviews DROP COLUMN IF EXISTS auto_draft_retries;
