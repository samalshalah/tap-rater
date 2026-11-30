BEGIN;
-- Policy (2026-11-30): drafts for 1–3★ reviews are off unless the client asks for them.
-- New Google review connections start with low-star drafts off. Existing locations are not changed here.
ALTER TABLE google_review_links ALTER COLUMN draft_low_stars SET DEFAULT false;
COMMIT;
