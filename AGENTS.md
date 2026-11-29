<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Repository branch policy

`nextjs-commerce` is the sole canonical GitHub branch. Fetch and base new work on `origin/nextjs-commerce`. Do not recreate retired branches or mirror pushes to `multilink-licence-cards`. Existing local checkouts may be stale: preserve uncommitted work and reconcile it with the canonical branch before publishing.

Use short-lived feature branches and merge reviewed changes into `nextjs-commerce`; merged PR branches are deleted automatically. Recovery tags and the branch inventory are documented in `docs/branching.md`. Follow `docs/deployment.md` for production deployment; pushing code alone does not deploy the site.
