BEGIN;
-- Location groups: a client's locations that share posts (for example one practice with two offices).
-- New tables only; nothing existing changes. Read by src/lib/location-groups.ts and Google Posts.

CREATE TABLE IF NOT EXISTS location_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS location_groups_customer_name ON location_groups (customer_id, (lower(name)));

-- A location is in at most one group. The app only adds a location to a group of the same customer.
CREATE TABLE IF NOT EXISTS location_group_members (
  business_id uuid PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES location_groups(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS location_group_members_group ON location_group_members (group_id);

COMMIT;

-- Undo (removes all groups; posts and locations are not affected):
-- DROP TABLE IF EXISTS location_group_members, location_groups;
