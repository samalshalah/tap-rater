# Tap Rater Deployment

Tap Rater has one active Cloudflare Worker target:

- Worker name: `tap-rater-app-git`
- Production domains: `https://taprater.com` and `https://www.taprater.com`
- Repo: `samalshalah/tap-rater`
- Branch: `nextjs-commerce`
- Database: Neon project `tap-rater`, production branch
- Primary Wrangler config: `wrangler.cloudflare-git.jsonc`
- Default local Wrangler config: `wrangler.jsonc`

Both Wrangler configs must stay pointed at `tap-rater-app-git`. Do not reintroduce old Worker names or duplicate deployment targets.

## Deployment Path

Production uses the tested local Worker bundle and an explicitly authorized Wrangler deployment. Cloudflare automatic builds are disabled in Worker Settings > Builds (the `Disable builds` switch is on). Keep them disabled while using this release path.

On 2026-10-27, push-triggered Cloudflare builds finished out of order and replaced newer manually tested releases. The two running builds were cancelled before restoring the tested release. GitHub CI and the manual validation workflow only build and test; neither deploys. Do not enable a second publisher alongside the manual release path.

Deploy only when the owner asks. The release steps are:

```bash
npm run -s check:unused
npm test
npm run -s build
git push origin nextjs-commerce          # then wait for GitHub CI on that exact commit
npm run -s deploy:live -- --skip-tests   # --skip-tests only when CI passed for this exact commit
```

`npm run build` rewrites a few generated files (`next-env.d.ts`, `public/uploads-optimized/manifest.json`, `src/data/client-catalog.json`, `src/data/custom-product-thumbnails.json`, `src/data/upload-variant-widths.json`). Restore them with `git checkout -- <those files>` before `deploy:live`, which refuses to run on a folder with changes.

`scripts/deploy-live.mjs` refuses to deploy unless this copy is on `nextjs-commerce`, matches GitHub exactly, already includes the commit that is live now, and CI passed. It deploys with the label `nextjs-commerce <commit>` and confirms the live build matches. Roll back with `npx wrangler rollback <previous version id> -c wrangler.cloudflare-git.jsonc -y`; `npx wrangler deployments list -c wrangler.cloudflare-git.jsonc` shows the version ids.

Do not change routing or Stripe settings without explicit owner approval.

Feature switches: `src/lib/heatmap-feature.ts` is `false` (Heat Map was released on 2026-12-07 and switched off on 2026-12-21: clients do not see it, no weekly scans run, saved results are kept, and only `customers.feature_preview` accounts keep access). `src/lib/business-optimization-feature.ts` is `false`, so Listings and profile tools only show for `customers.feature_preview` accounts.

## Manual Validation Workflow

The repository includes:

```text
.github/workflows/deploy-cloudflare-worker.yml
```

That workflow is manual-only and validates the active Worker bundle by running tests and `npm run cf:build`. It does not deploy.

## Runtime Variable Inventory

### Public catalog document cache

The Worker caches anonymous HTML GETs for `/`, `/shop`, `/business`, and canonical `/product/{slug}` paths for five minutes at each edge location, with a shared private R2 copy in `NEXT_INC_CACHE_R2_BUCKET` so a new region can reuse the public document. Shared objects use the `public-documents/v1/` prefix, reject expired or different-release documents, and are overwritten rather than accumulating per release. Query strings, cookies, authorization, Next RSC/navigation headers, non-HTML requests, errors, and responses setting cookies bypass this cache. Browser responses remain private/no-store. `CF_VERSION_METADATA.id` isolates each deployment, so a new release cannot reuse old HTML or script references. Catalog edits can take an additional five minutes to appear in these anonymous documents; checkout and authenticated/admin reads remain live. Active cached pages refresh in the background after one minute; the five-minute hard expiry remains if refresh fails. Public product displays cache offers and shipping for 60 seconds with invalidation on admin saves; checkout uses fresh settings. `X-Public-Document-Cache` reports HIT/SHARED/MISS for eligible requests.

Required Worker variables and secrets:

| Variable | Type | Required for |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public variable | Absolute URLs, SEO metadata, checkout return URLs |
| `DATABASE_URL` | Secret | Neon persistence for products, requests, activations, orders |
| `ADMIN_EMAIL` | Secret | Admin login |
| `ADMIN_PASSWORD` | Secret | Admin login |
| `ADMIN_SESSION_SECRET` | Secret | Signed admin session cookie |
| `CUSTOMER_SESSION_SECRET` | Secret | Signed customer session and customer links |
| `RESEND_API_KEY` | Secret | Email sending through Resend |
| `RESEND_FROM_EMAIL` | Secret | Verified sender address |
| `RESEND_WEBHOOK_SECRET` | Secret | Signature verification for Resend delivery events |
| `ORDER_NOTIFICATION_EMAIL` | Secret | Order/request notification recipient |
| `STRIPE_MODE` | Variable | `test` or `live`; defaults to `test` if missing |
| `STRIPE_SECRET_KEY` | Secret | Stripe Checkout |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Public variable | Stripe Checkout |
| `STRIPE_WEBHOOK_SECRET` | Secret | Stripe webhook verification |

Optional variables:

| Variable | Type | Used for |
| --- | --- | --- |
| `ADMIN_NOTIFICATION_EMAIL` | Secret | Backend email test recipient |
| `NEON_DATABASE_URL` | Secret | Alternative alias for `DATABASE_URL` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Public variable | Google Places search in activation |
| `ADMIN_SESSION_TTL_HOURS` | Variable | Override admin session expiry |
| `CRON_SECRET` | Secret | Separate backend job service |

Secret values must not be committed, printed in logs, or pasted into issue comments.

## Local Verification

Run from the repo root:

```bash
npm ci
npx tsc --noEmit
npm test
npm run build
npm run cf:build
```

Smoke test production only when explicitly approved:

```bash
SMOKE_BASE_URL=https://taprater.com npm run smoke
```

## Cutover And Stripe Rules

- `NEXT_PUBLIC_SITE_URL` should be `https://taprater.com` for production.
- Keep Stripe in `test` mode until live sales are explicitly approved.
- Live Stripe requires `STRIPE_MODE=live`, an `sk_live_` secret key, a `pk_live_` publishable key, and the live webhook signing secret for `https://taprater.com/api/webhooks/stripe`.
- Never mix test keys with `STRIPE_MODE=live`, or live keys with `STRIPE_MODE=test`.

## Rollback

If production fails after a future deployment:

1. Do not delete any Worker, secret, database, route, or domain.
2. Identify the last known good `nextjs-commerce` commit.
3. Revert or redeploy only the approved last known good commit to `tap-rater-app-git`.
4. Verify `/`, `/shop`, `/cart`, `/admin/login`, checkout, webhook, and admin orders before resuming sales.
