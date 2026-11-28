BEGIN;

-- Heat Map grids up to 15 × 15 (225 points, indexes 0-224) and quotes up to 225 × $0.0006.
ALTER TABLE local_rank_points DROP CONSTRAINT IF EXISTS local_rank_points_point_index_check;
ALTER TABLE local_rank_points ADD CONSTRAINT local_rank_points_point_index_check CHECK (point_index >= 0 AND point_index <= 224);

ALTER TABLE local_rank_quotes DROP CONSTRAINT IF EXISTS local_rank_quotes_cost_microusd_check;
ALTER TABLE local_rank_quotes ADD CONSTRAINT local_rank_quotes_cost_microusd_check CHECK (cost_microusd >= 600 AND cost_microusd <= 135000);

-- Paid packages: up to 10 tracked keywords per location (slots 1-10; the table already allows slots 1-20).
CREATE OR REPLACE FUNCTION enforce_paid_keyword_limit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE paid boolean;
BEGIN
 SELECT source='paid' INTO paid FROM customer_marketing_access WHERE customer_id=NEW.customer_id FOR UPDATE;
 IF paid AND NEW.active AND NEW.slot>10 THEN RAISE EXCEPTION 'Your package includes ten keyword slots. Edit one of your existing keywords.' USING ERRCODE='P0001'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION enforce_paid_keyword_limit() FROM PUBLIC;

COMMIT;
