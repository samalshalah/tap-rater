-- Website reviews widget: one row per location with its display choices and public key.
CREATE TABLE IF NOT EXISTS review_tools (
  business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  widget_key text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  widget_enabled boolean NOT NULL DEFAULT false,
  widget_min_stars smallint NOT NULL DEFAULT 4 CHECK (widget_min_stars BETWEEN 1 AND 5),
  widget_count smallint NOT NULL DEFAULT 6 CHECK (widget_count BETWEEN 3 AND 12),
  widget_theme text NOT NULL DEFAULT 'light' CHECK (widget_theme IN ('light', 'dark')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE review_tools ENABLE ROW LEVEL SECURITY;

-- Email review requests were removed before release (business POS systems already send them).
DROP TABLE IF EXISTS review_request_optouts;
DROP TABLE IF EXISTS review_requests;
ALTER TABLE review_tools DROP COLUMN IF EXISTS request_message, DROP COLUMN IF EXISTS request_reminder;
