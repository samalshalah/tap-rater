-- Phone app push alerts (docs/mobile-app-plan.md, DB steps 1 and 2).
-- Adds two new tables. Changes no existing table, row, trigger or function.
-- Run in the Neon SQL editor on the live branch only after the owner approves it.
--
-- Backup: nothing existing is touched, so there's nothing to copy first. Neon's point-in-time restore
-- covers the branch if anything unexpected happens.
--
-- Undo (removes both tables and every saved phone and alert record; the website is unaffected):
--   BEGIN;
--   DROP TABLE IF EXISTS push_deliveries;
--   DROP TABLE IF EXISTS customer_push_devices;
--   COMMIT;

BEGIN;

-- One row per phone that signed in to the app and allowed notifications.
-- alerts: which alerts this phone wants. Every alert is off until the client turns it on.
-- alerts_since: alerts only cover events after this time, so turning one on doesn't send old news.
CREATE TABLE customer_push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  expo_token text NOT NULL UNIQUE CHECK (expo_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'),
  platform text NOT NULL CHECK (platform IN ('ios', 'android')),
  app_version text CHECK (app_version IS NULL OR length(app_version) <= 40),
  alerts jsonb NOT NULL DEFAULT '{}'::jsonb,
  alerts_since timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz,
  disabled_reason text
);
CREATE INDEX customer_push_devices_active ON customer_push_devices (customer_id) WHERE disabled_at IS NULL;

-- One row per alert sent to a phone, so the same alert is never sent twice.
-- ticket_id is Expo's receipt id; a later run reads the receipt and turns off phones that uninstalled the app.
CREATE TABLE push_deliveries (
  event_key text NOT NULL,
  device_id uuid NOT NULL REFERENCES customer_push_devices(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  ticket_id text,
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'ok', 'error')),
  error text,
  PRIMARY KEY (event_key, device_id)
);
CREATE INDEX push_deliveries_receipts ON push_deliveries (sent_at) WHERE status = 'sent' AND ticket_id IS NOT NULL;

ALTER TABLE customer_push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON customer_push_devices, push_deliveries FROM PUBLIC;

COMMIT;
