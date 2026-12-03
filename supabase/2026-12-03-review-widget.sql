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

-- Two layouts (reviews only, or with the rating and "Write a review" button) and a transparent style
-- that takes the website's own colours, now the default.
ALTER TABLE review_tools ADD COLUMN IF NOT EXISTS widget_layout text NOT NULL DEFAULT 'full' CHECK (widget_layout IN ('full', 'reviews'));
ALTER TABLE review_tools DROP CONSTRAINT IF EXISTS review_tools_widget_theme_check;
ALTER TABLE review_tools ADD CONSTRAINT review_tools_widget_theme_check CHECK (widget_theme IN ('match', 'light', 'dark'));
ALTER TABLE review_tools ALTER COLUMN widget_theme SET DEFAULT 'match';
UPDATE review_tools SET widget_theme='match' WHERE NOT widget_enabled AND widget_theme='light';

-- Grid or carousel, and how many cards sit side by side (the most; narrow spaces and phones show fewer).
ALTER TABLE review_tools ADD COLUMN IF NOT EXISTS widget_display text NOT NULL DEFAULT 'grid' CHECK (widget_display IN ('grid', 'carousel'));
ALTER TABLE review_tools ADD COLUMN IF NOT EXISTS widget_per_row smallint NOT NULL DEFAULT 3 CHECK (widget_per_row BETWEEN 1 AND 4);

-- "Custom colours" style: background (or none), card, name, date and review text colours.
ALTER TABLE review_tools ADD COLUMN IF NOT EXISTS widget_colors jsonb;
ALTER TABLE review_tools DROP CONSTRAINT IF EXISTS review_tools_widget_theme_check;
ALTER TABLE review_tools ADD CONSTRAINT review_tools_widget_theme_check CHECK (widget_theme IN ('match', 'light', 'dark', 'custom'));
