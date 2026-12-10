# Apple Business (Apple Maps) connection

Tap Rater updates its clients' Apple Maps locations through the Apple Business Partner API
(reference: https://business.apple.com/docs/api/v1/introduction). The code is in `src/lib/apple-business/`.
It does nothing until the keys below are set.

## What it does
Every 15 minutes (cron at :00, :15, :30, :45), `runAppleBusinessSync`:
1. **Finds shared locations.** Lists the client organizations that shared access with Tap Rater
   (`GET /api/v1/orgs/{partnerOrgId}/delegated-access`) and their locations (`GET /api/v1/orgs/{orgId}/locations`).
2. **Sends Google details to linked locations.** For each Apple location an admin linked to a Tap Rater location
   and turned **Start sync** on, it compares three fields with the Listings profile (saved Tap Rater values first,
   then Google): **phone**, **website** and **weekly hours**. Only differing fields are sent. Everything else on
   the Apple location is sent back unchanged, because Apple's update replaces the whole location.
   - The update uses `If-Match` with the version just read. If someone changes the location at the same moment,
     Apple answers 412 and nothing is overwritten ("Changed on Apple").
   - If the Apple location was edited after Tap Rater's last send and Google hasn't changed since, Tap Rater leaves
     Apple's version alone ("Changed on Apple") until the Google details change again.
   - Nothing is sent while Apple is still processing the previous update.
   - Hours aren't sent for days open 24 hours, because Apple's docs don't say how; those are set in Apple Business by hand.
3. **Reads Apple's results.** Polls notifications for each client and records PUBLISHED, or REJECTED with Apple's feedback.

Every Apple call is logged in `apple_business_requests` for 7 days. **Admin → Workers & Health → Apple Business**
shows the connection, the last sign-in, 4xx errors in the last hour (Apple asks for fewer than 1 an hour) and every
shared location with Link, Start/Stop sync and Unlink.

## Setting it up (after Apple approves Tap Rater)
1. **Database.** Run `supabase/2026-12-10-apple-business.sql` in the Neon console on the live branch
   (new tables only; the undo is at the end of the file).
2. **Service account.** In Apple Business, Settings → Integrations → API → Add Service Account, with Read + Write.
   One per environment. Apple shows the secret only once.
3. **Worker settings.** Set these on the `tap-rater-app-git` Worker. Type the secrets yourself; don't paste them in chat.
   ```
   npx wrangler secret put APPLE_BUSINESS_CLIENT_ID -c wrangler.cloudflare-git.jsonc
   npx wrangler secret put APPLE_BUSINESS_CLIENT_SECRET -c wrangler.cloudflare-git.jsonc
   ```
   And add vars to `wrangler.cloudflare-git.jsonc`:
   - `APPLE_BUSINESS_API_URL`: `https://aie.partner-api-business.apple.com` (test), then
     `https://dqe.partner-api-business.apple.com` (data check), then `https://api-business.apple.com` (production).
     Only these three are accepted.
   - `APPLE_BUSINESS_PARTNER_ORG_ID`: Tap Rater's Organization ID (Apple Business → Settings → Organization).
   - `APPLE_BUSINESS_WRITES_ENABLED`: leave unset at first. The sync then only reads and shows "Ready to send".
     Set it to `"true"` once the readings look right.
4. **Clients share access.** Each client signs in to Apple Business → Settings → Integrations → Partner Access →
   Share Access, enters Tap Rater's Organization ID and shares **Locations**.
5. **Link and start.** In Workers & Health → Apple Business, link each shared Apple location to its Tap Rater
   location, check the "Differs" column, then press **Start sync**.

## Not built yet
- Creating new Apple locations (clients claim theirs in Apple Business first).
- Photos, categories, descriptions, special hours, and showing the Apple status on the client's Listings page.
