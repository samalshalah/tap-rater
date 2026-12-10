# Facebook Pages connection

Clients connect their Facebook Page from **Listings → Facebook → Connect Facebook**. Every 15 minutes Tap Rater
compares the Page's **phone, website and regular hours** with the location's Google details and sends only the
fields that differ (`POST /{page-id}`; Facebook changes only the fields sent). If someone edits those fields on
Facebook after Tap Rater's last send, the edit is kept until the Google details change.

Instagram is not synced: Meta's API has no way for apps to change an Instagram profile's website, phone or hours.
The Listings page tells clients to keep those current in the Instagram app.

Code: `src/lib/facebook-pages/*`, `src/app/api/account/facebook/*`, `src/app/api/internal/facebook-pages`,
Workers & Health → **Facebook Pages**. Graph API `v27.0`.

## Setup

1. **Meta app** (developers.facebook.com, signed in as Tap Rater's admin): Create App → type **Business**,
   connected to Tap Rater's business portfolio. Add **Facebook Login for Business**.
   - Valid OAuth Redirect URI: `https://taprater.com/api/account/facebook/callback`
   - Configurations → Create configuration: **User access token**, permissions `pages_show_list`,
     `pages_read_engagement`, `pages_manage_metadata`. Note the **Configuration ID**.
2. **Database**: run `supabase/2026-12-10-facebook-pages.sql` in Neon (branch `tap-rater-production-20261104`).
   The file ends with the undo statements.
3. **Worker settings** (the person who owns the Meta app types the secret; never paste it in chat or a file):
   ```
   npx wrangler secret put FACEBOOK_APP_SECRET -c wrangler.cloudflare-git.jsonc
   ```
   Add `FACEBOOK_APP_ID` and `FACEBOOK_LOGIN_CONFIG_ID` as vars (public values). Leave
   `FACEBOOK_WRITES_ENABLED` unset at first: Tap Rater then only lists what it would change.
   Page tokens are encrypted with the existing `GOOGLE_BUSINESS_TOKEN_KEY`.
4. **Test before review**: until Meta approves the app, only people with a role on the app can connect.
   Connect Tap Rater's own Page, check Workers & Health shows "Ready to send", then set
   `FACEBOOK_WRITES_ENABLED=true` and confirm the Page updates.
5. **Meta review**: complete Business Verification (App Dashboard → Settings → Basic → Verification), then request
   Advanced Access for the three permissions with a screen recording of: Connect Facebook → choose the Page →
   the phone/hours change appearing on the Page.

## Statuses

| Status | Meaning |
|---|---|
| Connected, first check pending | Just connected; the next 15-minute run reads the Page |
| Matches Google | Nothing to send |
| Ready to send (updates off) | Differs from Google; `FACEBOOK_WRITES_ENABLED` is off |
| Changed on Facebook | Edited on Facebook after Tap Rater's last send; left alone until Google changes |
| Reconnect Facebook | Facebook error 190: token expired or access removed; the client reconnects |
| Error | Any other Graph API error (shown in Workers & Health) |

Admins can pause or resume sending per Page in Workers & Health. Connecting and disconnecting stay with the client;
disconnecting deletes the saved Page token and leaves the Page unchanged.
