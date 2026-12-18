-- Phone app stand encoder (docs/mobile-app-plan.md, DB step 3).
-- Adds two empty, nullable columns to devices and one index. No existing row or value changes;
-- the website never reads these columns. Run in the Neon SQL editor on the live branch only after the owner approves it.
--
-- nfc_tag_uid:   the serial number (UID) of the NFC tag the owner programmed for this stand.
-- nfc_locked_at: when that tag was locked read-only. Once set, the app won't record a different tag for this stand.
-- The unique index stops one tag being recorded on two stands.
--
-- Backup: no existing data is changed, so there's nothing to copy first. Neon's point-in-time restore
-- covers the branch if anything unexpected happens. To be extra careful, create a Neon branch first
-- (Branches > New branch, from the live branch) as a snapshot.
--
-- Undo (removes the columns and any recorded tag serials; tags already written and locked stay as they are,
-- and still open https://taprater.com/r/{CODE}):
--   BEGIN;
--   DROP INDEX IF EXISTS devices_nfc_tag_uid_unique;
--   ALTER TABLE devices DROP COLUMN IF EXISTS nfc_locked_at, DROP COLUMN IF EXISTS nfc_tag_uid;
--   COMMIT;

BEGIN;

ALTER TABLE devices
  ADD COLUMN nfc_tag_uid text CHECK (nfc_tag_uid IS NULL OR nfc_tag_uid ~ '^[0-9A-F]{8,20}$'),
  ADD COLUMN nfc_locked_at timestamptz;

CREATE UNIQUE INDEX devices_nfc_tag_uid_unique ON devices (nfc_tag_uid) WHERE nfc_tag_uid IS NOT NULL;

COMMIT;
