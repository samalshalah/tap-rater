BEGIN;
-- Listing scanner: finds a location's directory listings in Google search results and compares name and phone.
CREATE TABLE IF NOT EXISTS local_listing_scans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 found int NOT NULL DEFAULT 0 CHECK (found >= 0),
 needs_update int NOT NULL DEFAULT 0 CHECK (needs_update >= 0),
 not_found int NOT NULL DEFAULT 0 CHECK (not_found >= 0),
 cost_microusd int NOT NULL DEFAULT 0 CHECK (cost_microusd >= 0),
 results jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(results) = 'array')
);
CREATE INDEX IF NOT EXISTS local_listing_scans_latest ON local_listing_scans (business_id, created_at DESC);
ALTER TABLE local_listing_scans ENABLE ROW LEVEL SECURITY;
-- Rows filled by a scan can be refreshed by later scans; a manual save clears this so manual checks are never overwritten.
ALTER TABLE local_directory_listings ADD COLUMN IF NOT EXISTS found_by_scan_at timestamptz;
COMMIT;
