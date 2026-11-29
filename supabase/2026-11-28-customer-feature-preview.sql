BEGIN;
-- Accounts that can see paused tools (Heat Map, Google Profile, Listings, Reports, Issues) as a preview.
-- Paid scans and anything that posts to Google stay off until the feature switches are turned on.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS feature_preview boolean NOT NULL DEFAULT false;
COMMIT;
