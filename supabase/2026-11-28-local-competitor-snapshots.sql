BEGIN;
-- Nearby competitor ratings from Google Places, one snapshot per refresh (kept for trends).
CREATE TABLE IF NOT EXISTS local_competitor_snapshots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 taken_at timestamptz NOT NULL DEFAULT now(),
 own jsonb NOT NULL,
 competitors jsonb NOT NULL CHECK (jsonb_typeof(competitors) = 'array' AND jsonb_array_length(competitors) <= 10)
);
CREATE INDEX IF NOT EXISTS local_competitor_snapshots_latest ON local_competitor_snapshots (business_id, taken_at DESC);
ALTER TABLE local_competitor_snapshots ENABLE ROW LEVEL SECURITY;
COMMIT;
