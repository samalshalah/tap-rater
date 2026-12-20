# Branches and recovery

## Current workflow

- Canonical and default GitHub branch: `nextjs-commerce`.
- Base new work on the latest `origin/nextjs-commerce`.
- Use short-lived feature branches when needed, merge into the canonical branch, then delete them. GitHub automatic deletion of merged PR branches is enabled.
- Do not mirror pushes to `multilink-licence-cards` or recreate old feature branches from stale local checkouts.
- CI runs for branch pushes and pull requests. Archive tags do not need new CI runs.
- CI and manual Cloudflare validation are enabled. The obsolete `One-time deploy Multi-Link refactor` workflow is disabled.
- Production deployment remains the explicit Wrangler process in `deployment.md`. This cleanup makes no application or deployment changes.

## Cleanup on 2026-11-29

Reduced 41 GitHub branches to one. Every former branch tip is recorded in `branch-archive-2026-11-29.json`. Before deletion, 40 recovery tags were pushed and verified against their original commit IDs. Deletions were atomic and guarded by the expected branch commit IDs.

The tested application baseline is tagged `release/2026-11-29-cleanup-baseline` at `832ee4062b3bc9f5e435c46bba67e94b50cb1d34`. Both CI runs passed for that baseline.

Most retired work was already included in the canonical branch. `automotive-landing-page` and `fix/order-artwork-and-email-row` had patch-equivalent changes included under other commit IDs.

`feat/location-ai-allowance-override` contained two non-equivalent commits: `509a9c07` (review recovery) and `19558be2` (consent timestamps). Their logic has since diverged from the canonical implementation. They were archived, not merged or discarded. Any reuse needs a separate review of the current recovery and consent behavior. Its full history remains under `archive/2026-11-29/feat/location-ai-allowance-override`.

Local branches, worktrees and uncommitted changes were preserved. They are not evidence of additional active GitHub branches.

## Local cleanup on 2026-12-20

GitHub already had only `nextjs-commerce`. On the main local checkout, 47 local branches were deleted: their work was already in `nextjs-commerce` (`pirate-ship-export` and `fix/order-artwork-and-email-row` as patch-equivalent commits), except `pricing-39-shipping-3plus`, whose shipping-wording change was redone on the current code. Seven finished worktrees were removed. `claude/busy-kirch-259345` was kept: it holds `supabase/2026-12-15-heatmap-release-rejected-points.sql`, not yet applied.

## Recover an archived branch

Use the exact recovery tag in the JSON inventory:

```sh
git fetch origin --tags
git switch -c recovery/describe-the-work archive/2026-11-29/BRANCH-NAME
```

Review and port only the desired changes onto the latest canonical branch. Do not replace current production code wholesale with an old archive.
