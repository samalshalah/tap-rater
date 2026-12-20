# Codebase cleanup audit — 2026-11-29

## Scope and evidence

Audited tracked application source, compiler unused-code diagnostics, static dependencies and file reachability with Knip 6.49.0, duplicate tracked source/public files by SHA-256, dependency versions from npm, production security advisories, build scripts, and GitHub Actions. This is a maintenance audit, not a penetration test or certification that every business flow is bug-free.

## Changes

- Removed unused imports across 18 application files, four unused private helpers, redundant local calculations and the unused production-warning-code array.
- Removed 56 unused values unpacked from objects/props and the unused marketing state setter. Public prop types remain compatible. Three positional parameters are explicitly named with an underscore to preserve existing call signatures.
- Added `npm run check:unused`, which generates Next.js types and checks application source with both `noUnusedLocals` and `noUnusedParameters`. `tsconfig.app.json` includes the existing Cloudflare environment declarations. CI runs this check before tests.
- Removed the duplicate image-generation invocation from `cf:build`; OpenNext invokes `npm run build`, which generates the variants once.
- Updated both GitHub workflows to verified, SHA-pinned official checkout v7.0.1 and setup-node v7.1.0 releases using the Node 24 action runtime. Application CI remains on Node 22.
- No schema, permissions, prices, commerce behavior, public component interfaces, wave assets or visual styles were intentionally changed.

## Findings retained after review

- **Production security audit:** npm reported zero known vulnerabilities. This is limited to npm's advisory database and installed production dependencies.
- **Dependencies:** 26 package names have newer registry versions. No automatic application dependency upgrades were applied. Framework, Stripe, deployment adapter and graphics upgrades need dedicated regression testing; a newer version alone is not proof that the installed release is unsafe. The exact inventory is below.
- **Duplicate files:** no byte-identical nonempty files in `src`; 99 duplicate image/file groups in tracked public assets, totaling 4,183,839 redundant bytes. Existing catalog/CMS/order URLs and deterministic resized variants can legitimately share bytes, so these were retained. No live database reference migration was attempted.
- **File reachability:** Knip identified 80 file candidates, outside `src`, including OpenNext configuration, manually invoked operational scripts, logo-converter workers, test fixtures and bundled agent skills. These are not safely deletable merely because application imports do not reach them. No application source file was flagged as wholly unused by this scan.
- **Dependency false positives:** `@imagemagick/magick-wasm`, `@jspawn/ghostscript-wasm` and `heic-to` are consumed by `scripts/prepare-logo-converters.mjs` through file paths. They are required for the browser logo converter and were retained.
- **Tests/fixtures:** the optional all-project unused-code scan also identifies test helpers and React imports in standalone QA fixtures. The new application-source check does not impose production rules on those fixture entrypoints. Tests were not deleted to improve metrics.
- **Local work:** existing worktrees, uncommitted generated metadata, archived branches and ignored QA evidence were preserved. No broad formatting or deletion of local Claude work was performed.

## Dependency inventory

Current/wanted/latest values are the registry results observed during this audit, not instructions to upgrade everything at once.

| Package | Installed | Within declared range | Latest |
| --- | --- | --- | --- |
| @cloudflare/workers-types | 5.20261106.1 | 5.20261129.1 | 5.20261129.1 |
| @imagemagick/magick-wasm | 0.0.45 | 0.0.45 | 0.0.46 |
| @neondatabase/serverless | 1.1.0 | 1.2.2 | 1.2.2 |
| @opennextjs/cloudflare | 1.20.16 | 1.20.19 | 1.20.19 |
| @stripe/react-stripe-js | 6.9.0 | 6.12.0 | 7.1.0 |
| @stripe/stripe-js | 9.15.0 | 9.17.0 | 10.4.0 |
| @supabase/supabase-js | 2.110.2 | 2.119.2 | 2.119.2 |
| @types/node | 22.20.1 | 22.20.7 | 26.6.11 |
| @types/react | 19.2.17 | 19.3.3 | 19.3.3 |
| @types/react-dom | 19.2.3 | 19.3.0 | 19.3.0 |
| autoprefixer | 10.5.2 | 10.7.1 | 10.7.1 |
| lucide-react | 0.468.0 | 0.468.0 | 1.84.0 |
| next | 16.4.5 | 16.4.6 | 16.4.6 |
| opentype.js | 1.3.4 | 1.3.4 | 2.0.0 |
| postcss | 8.5.32 | 8.5.34 | 8.5.34 |
| react | 19.2.7 | 19.3.1 | 19.3.1 |
| react-dom | 19.2.7 | 19.3.1 | 19.3.1 |
| resend | 6.17.2 | 6.41.0 | 6.41.0 |
| sharp | 0.35.5 | 0.35.6 | 0.35.6 |
| stripe | 22.6.1 | 22.6.2 | 23.2.0 |
| tailwindcss | 3.4.19 | 3.4.19 | 4.3.5 |
| three | 0.178.0 | 0.178.0 | 0.187.0 |
| tsx | 4.23.0 | 4.23.15 | 4.23.15 |
| typescript | 5.9.3 | 5.9.3 | 7.0.2 |
| vitest | 4.1.12 | 4.1.12 | 5.1.2 |
| wrangler | 4.158.0 | 4.169.1 | 4.169.1 |

## Verification

Validation evidence is recorded locally under `artifacts/code-cleanup-*`. Before release, require the strict application check, full tests, Cloudflare bundle build, image variant verification, and GitHub CI. The standard suite includes 39 intentionally skipped tests; these are not claimed as passing live integration checks. Production smoke checks must be read-only and must not create payments or post reviews.
