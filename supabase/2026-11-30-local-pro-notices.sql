BEGIN;
-- Local Pro "done for you" emails (holiday-hours reminders, monthly reports): one row per notice sent,
-- so the daily job never sends the same reminder or report twice.
CREATE TABLE IF NOT EXISTS local_pro_notices (
 customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('holiday','monthly_report')),
 key text NOT NULL CHECK (length(key) BETWEEN 1 AND 200),
 sent_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (customer_id, kind, key)
);
ALTER TABLE local_pro_notices ENABLE ROW LEVEL SECURITY;
COMMIT;
