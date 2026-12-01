BEGIN;
-- Website check: the latest report per location (home page + robots.txt read directly, no paid API).
CREATE TABLE IF NOT EXISTS website_checks (
 business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
 report jsonb NOT NULL CHECK (jsonb_typeof(report) = 'object'),
 checked_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE website_checks ENABLE ROW LEVEL SECURITY;
COMMIT;
