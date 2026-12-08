BEGIN;
-- Product review invitations are opt-in. Checkout has an unticked box ("Ask me how my stand is working");
-- a buyer who ticks it gets one row here. The admin invite only sends to an email with a row here and a
-- paid order, unless the admin confirms the customer agreed another way (in person, by phone or email).
-- New table only: nothing existing changes, so there is nothing to back up.
CREATE TABLE IF NOT EXISTS product_review_optins (
  email text PRIMARY KEY CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 254),
  stripe_checkout_session_id text NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE product_review_optins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON product_review_optins FROM PUBLIC;
COMMIT;

-- Undo (deploy the previous app version first; it doesn't read this table):
-- DROP TABLE IF EXISTS product_review_optins;
