# Rank51 split plan: copy first, delete later

Status: plan only, nothing started. Written 2026-12-15.

## The brand

Rank51: the name comes from Area 51. Why a competitor ranks higher feels like a secret; Rank51 uncovers it.
Keep the mystery in the brand (a dark, "classified" look and voice) and make the reports fully open
(heatmaps, every profile change, where the business moved). Use original artwork, no government seals.
Working name: rank51.com and the trademark are not checked yet.

## The rule

**Copy code into Rank51. Delete nothing from Tap Rater until Rank51 is finished, live and stable.**
Tap Rater keeps running for every client exactly as it does today the whole time Rank51 is being built.
Removing the features from Tap Rater is the last step, in its own PR, weeks after cutover.

## What goes where

| Stays in Tap Rater | Copied to Rank51 |
| --- | --- |
| Stands, shop, cart, checkout, orders, shipping | Heatmap (scans, reports, rank alerts, share links) |
| Tap links `/r/...`, devices, activation, stand registry | AI visibility, AI fix list |
| Google review link generator, review link on the stand | Competitors, competitor alerts, review gap |
| Multi-Link and hosted pages | Profile optimization: local issues, listing scans, website checks |
| Product reviews (reviews of the stands) | Profile AI: post briefs, post agent, posts, photos, profile changes |
| Admin for products, orders, production | Review management: import, AI reply drafts, policies, publishing, review emails |
| | Apple Business and Facebook Pages (after their approvals clear) |

Decide later: the review widget (`review_tools`), review invitations, and the marketing pages
`/google-reviews`, `/heatmap-report`, `/growth` and the Google business guides.

## Google: one account, no reconnects

Everything stays on your one Google account, the one you use for clients. No new Google account.

- Keep the same Google Cloud project and the same OAuth client (`GOOGLE_BUSINESS_CLIENT_ID` / `_SECRET`).
  Business Profile API access belongs to that project, so Rank51 needs no new API approval.
- Give Rank51 the same `GOOGLE_BUSINESS_TOKEN_KEY`. Client Google connections are stored encrypted with it;
  the same key means Rank51 can read them and **no client has to reconnect**.
- Add Rank51's callback URL to that OAuth client's authorized redirect URIs. Leave Tap Rater's in place.
- Leave the consent screen name as Tap Rater while building. Renaming it to Rank51 makes Google
  re-verify the brand, so do that once, at cutover.
- Pub/Sub (`GOOGLE_PUBSUB_*`) stays as is; only the push endpoint moves to Rank51 at cutover.
- Maps, Places, DataForSEO keys: Rank51 can use the same keys.

## The one danger while building: double work on live clients

Tap Rater runs these jobs every 10–15 minutes (`custom-worker.ts`):
`google-reviews`, `review-notifications`, `review-auto-drafts`, `heatmap-scans`, `apple-business`,
`facebook-pages`, `post-briefs`, `post-agent`, `client-failures`.

If Rank51 ran them too against live data, clients would get **replies posted twice, emails sent twice,
posts published twice, and DataForSEO charged twice**. So while building:

- Rank51 has **no cron triggers** in its `wrangler.jsonc`.
- Rank51 sets `GOOGLE_REVIEWS_PUBLISHING_ENABLED=false`.
- Rank51 works on a **Neon branch** (a copy of `tap-rater-production-20261104`), not the live database.
  Mistakes there can't touch client data.

## Phases

### 0. Before any code
- Confirm you own (or can buy) rank51.com, and check nobody holds a "Rank51" software trademark.
- Let the Apple Business, Bing and Meta applications finish under Tap Rater. Don't rename mid-review.

### 1. Set up the empty Rank51 app
- New GitHub repo `rank51`, same stack (Next.js on Cloudflare Workers via OpenNext, Neon).
- New Cloudflare Worker on `rank51.com` with no cron triggers.
- Neon branch from the live database for Rank51 to use.
- Resend: add and verify the rank51.com sending domain.

### 2. Copy the shared foundation
Copied from Tap Rater, not moved. Trim what Rank51 doesn't need afterwards.
- Database and helpers: `db`, `neon-supabase-*`, `http-request`, `validators`, `server-timing`, `public-rate-limit`
- Customer login: `customer-auth`, `session-token`, `auth-rate-limit`, `customer-password-reset`, `customer-account`
- Email: `email`, `email-templates`, `email-template-config`, `email-deliveries`
- Health and alerts: `worker-observation`, `client-failures`, `client-failure-message`, `admin-worker-health`
- Admin login: `admin-auth`, `admin-navigation`
- UI: `src/components/ui`, `src/components/layout`, `src/components/prismatic`, the workspace CSS files
- Same `customers`, `businesses`, `locations` tables, so the same logins work on both sites.

### 3. Copy the features, one at a time, each tested before the next
1. **Google connection**: `google-business`, `google-places-client`, `api/account/google-business`,
   `api/google/business-notifications`, `google-connection-recovery`
2. **Heatmap and visibility**: `heatmap-*`, `dataforseo`, `ai-visibility*`, `ai-fix-list`, `competitor-*`,
   `review-gap*`, `api/account/local/*`, `api/internal/heatmap-scans`, `account/(workspace)/heatmap`,
   `heatmap-report`, `src/components/heatmap-report`, `src/components/account/heatmap-*`
3. **Profile optimization**: `local-issue*`, `local-issues`, `listing-scan`, `website-check*`, `local-management*`,
   `local-pro-automation`, `business-optimization-feature`, `customer-location-health`, `location-groups`
4. **Profile AI**: `profile-ai-agent`, `post-brief`, `post-agent`, `photo-prepare`, `api/internal/post-*`,
   `api/account/post-*`
5. **Review management**: `review-ai*`, `review-policy*`, `review-workspace*`, `review-knowledge*`,
   `review-email-*`, `review-worker-alerts`, `waiting-replies`, `needs-you`, `google-customer-reviews`,
   `api/internal/google-reviews`, `api/internal/review-*`, `account/(workspace)/reviews`
6. **Apple Business and Facebook Pages**: `apple-business`, `facebook-pages` and their routes, once approved.

Tables these use (already in the live database, so the Neon branch has them):
`google_business_connections`, heatmap tables, `ai_visibility_checks`, `local_competitor_snapshots`,
`local_listing_scans`, `website_checks`, `google_profile_changes`, `google_profile_posts`, `google_profile_photos`,
`google_profile_metrics_daily`, `location_post_briefs`, `location_post_agents`, review tables,
`apple_business_*`, `facebook_pages*`, `location_groups*`.

### 4. Billing
- Keep the same Stripe account at first: `marketing_subscriptions`, the `reviews_*` licence tables and
  `marketing-*` code. Existing subscriptions keep billing with no change for clients.
- Stripe can't move a subscription to a different Stripe account, so a separate Rank51 Stripe account
  would mean clients re-subscribing. Only do that later if you need to.

### 5. Test
- Your own location only, on the Neon branch, with publishing off.
- Check each feature against what Tap Rater shows for the same location.

### 6. Cutover (one evening)
1. Turn the jobs **off** in Tap Rater (remove those `invoke` lines or gate them with a setting). Deploy.
2. Point Rank51 at the live database, add its cron triggers, set publishing on. Deploy.
3. Move the Pub/Sub push endpoint to Rank51.
4. Rename the Google consent screen to Rank51 and submit for brand verification.
5. Tap Rater account pages for these features show "This moved to Rank51" with a link. The code stays.
6. 301 redirects for the moved marketing pages, then update Search Console and Bing.
7. Email clients that use these features.

Rollback: turn Rank51's jobs off and Tap Rater's back on. All Tap Rater code is still there.

### 7. Clean up Tap Rater (only when Rank51 has been stable for a few weeks)
Separate PR that removes the copied features from Tap Rater. Tables stay until both apps no longer need them.
