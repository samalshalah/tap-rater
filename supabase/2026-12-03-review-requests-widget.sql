-- Get More Reviews: email review requests and the website reviews widget.

-- One row per location: widget display choices and the review request message.
CREATE TABLE IF NOT EXISTS review_tools (
  business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  widget_key text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  widget_enabled boolean NOT NULL DEFAULT false,
  widget_min_stars smallint NOT NULL DEFAULT 4 CHECK (widget_min_stars BETWEEN 1 AND 5),
  widget_count smallint NOT NULL DEFAULT 6 CHECK (widget_count BETWEEN 3 AND 12),
  widget_theme text NOT NULL DEFAULT 'light' CHECK (widget_theme IN ('light', 'dark')),
  request_message text NOT NULL DEFAULT '' CHECK (length(request_message) <= 600),
  request_reminder boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row per email sent to a business's customer. The token is the private part of the
-- review link and the unsubscribe link in that email.
CREATE TABLE IF NOT EXISTS review_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_name text NOT NULL DEFAULT '' CHECK (length(customer_name) <= 120),
  email text NOT NULL CHECK (length(email) <= 254),
  token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed')),
  message text NOT NULL DEFAULT '' CHECK (length(message) <= 600),
  error text,
  created_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  clicked_at timestamptz,
  reminder_sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS review_requests_business ON review_requests (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS review_requests_recent_email ON review_requests (business_id, email, created_at DESC);
CREATE INDEX IF NOT EXISTS review_requests_queue ON review_requests (created_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS review_requests_reminders ON review_requests (sent_at)
  WHERE status = 'sent' AND reminder_sent_at IS NULL AND clicked_at IS NULL;

-- Customers who asked a business to stop sending them review requests.
CREATE TABLE IF NOT EXISTS review_request_optouts (
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, email)
);

ALTER TABLE review_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_request_optouts ENABLE ROW LEVEL SECURITY;
