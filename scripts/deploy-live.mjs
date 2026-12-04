#!/usr/bin/env node
/**
 * Safe production deploy for taprater.com. `npm run deploy:live`
 *
 * Refuses to deploy unless:
 *  1. this copy is on nextjs-commerce, has no uncommitted changes to tracked files, and matches GitHub exactly;
 *  2. the commit that is live right now (read from the live version's label) is already included here,
 *     so a deploy can never undo work deployed from another computer or tool;
 *  3. GitHub's CI passed for this commit (when the GitHub CLI is available);
 *  4. type check, unused-code check and all tests pass.
 * Then it builds, deploys with the label "nextjs-commerce <commit>", and confirms the live build matches.
 *
 * Flags: --skip-tests (only when CI already passed for this exact commit), --allow-unlabeled-live (the live
 * version has no commit label; only after checking it by hand), --dry-run (all checks, no build or deploy).
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, renameSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const args = new Set(process.argv.slice(2));
const CONFIG = "wrangler.cloudflare-git.jsonc";
const BRANCH = "nextjs-commerce";
const SITE = "https://taprater.com";
const GENERATED = ["public/uploads-optimized/manifest.json", "src/data/upload-variant-widths.json", "next-env.d.ts", "src/data/client-catalog.json", "src/data/custom-product-thumbnails.json"];
const GH = ["C:/Program Files/GitHub CLI/gh.exe", "gh"].find((p) => p === "gh" || existsSync(p));

const run = (cmd, opts = {}) => execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
const ok = (cmd) => { try { execSync(cmd, { stdio: "ignore" }); return true; } catch { return false; } };
const step = (text) => console.log(`\n▶ ${text}`);
function stop(reason) { console.error(`\n✖ Deploy stopped: ${reason}`); process.exit(1); }

// 1. This copy matches GitHub.
step("Checking this copy against GitHub");
run("git fetch -q origin");
const branch = run("git branch --show-current");
if (branch !== BRANCH) stop(`this copy is on "${branch}". Deploy only from ${BRANCH}.`);
const dirty = run("git status --porcelain --untracked-files=no");
if (dirty) stop(`there are uncommitted changes:\n${dirty}`);
const head = run("git rev-parse HEAD"), remote = run(`git rev-parse origin/${BRANCH}`);
if (head !== remote) {
  if (ok(`git merge-base --is-ancestor ${head} origin/${BRANCH}`)) stop(`GitHub has newer commits. Run "git pull" first.`);
  if (ok(`git merge-base --is-ancestor origin/${BRANCH} ${head}`)) stop(`this copy has commits not on GitHub. Push first.`);
  stop("this copy and GitHub have diverged. Pull, merge, test and push first.");
}
const short = head.slice(0, 8);
console.log(`  ${BRANCH} at ${short}, same as GitHub.`);

// 2. The live commit is already included here.
step("Checking what is live");
const deployments = JSON.parse(run(`npx wrangler deployments list -c ${CONFIG} --json`));
const latest = deployments[deployments.length - 1];
const liveVersion = latest?.versions?.find((v) => v.percentage === 100)?.version_id;
if (!liveVersion) stop("could not read the live version from Cloudflare.");
const version = JSON.parse(run(`npx wrangler versions view ${liveVersion} -c ${CONFIG} --json`));
const label = version?.annotations?.["workers/message"] || latest?.annotations?.["workers/message"] || "";
const liveCommit = label.match(new RegExp(`^${BRANCH} ([0-9a-f]{7,40})$`))?.[1];
console.log(`  Live version ${liveVersion.slice(0, 8)}, label "${label || "none"}".`);
if (!liveCommit) {
  if (!args.has("--allow-unlabeled-live")) stop("the live version has no commit label, so it may contain work this copy doesn't have. Check it, then rerun with --allow-unlabeled-live.");
  console.log("  No label; continuing because --allow-unlabeled-live was given.");
} else if (!ok(`git merge-base --is-ancestor ${liveCommit} ${head}`)) {
  stop(`the live commit ${liveCommit} is not included in ${short}. Someone deployed newer work; pull and merge it first.`);
} else console.log(`  Live commit ${liveCommit} is included.`);

// 3. GitHub CI passed for this commit.
step("Checking GitHub's automatic checks");
let ciPassed = false;
if (GH) {
  try {
    const runs = JSON.parse(run(`"${GH}" run list --branch ${BRANCH} --commit ${head} --limit 1 --json status,conclusion`));
    if (!runs.length) console.log("  No CI run found for this commit yet.");
    else if (runs[0].status !== "completed") stop("GitHub's checks are still running for this commit. Try again when they finish.");
    else if (runs[0].conclusion !== "success") stop(`GitHub's checks ${runs[0].conclusion} for this commit.`);
    else { ciPassed = true; console.log("  Passed."); }
  } catch { console.log("  Could not read GitHub's checks (not signed in?). Local checks will run."); }
} else console.log("  GitHub CLI not installed. Local checks will run.");

// 4. Local checks.
if (args.has("--skip-tests")) {
  if (!ciPassed) stop("--skip-tests needs GitHub's checks to have passed for this exact commit.");
  step("Skipping local tests (GitHub's checks passed for this commit)");
} else {
  step("Type check, unused-code check and tests");
  for (const cmd of ["npx tsc --noEmit -p .", "npm run -s check:unused", "npx vitest run"]) {
    try { execSync(cmd, { stdio: "inherit" }); } catch { stop(`"${cmd}" failed.`); }
  }
}

if (args.has("--dry-run")) { console.log(`\n✔ All checks passed. Dry run: nothing was built or deployed.`); process.exit(0); }

// 5. Build (local .env moved aside so production values are used).
step("Building for production");
const envMoved = existsSync(".env");
if (envMoved) renameSync(".env", "../.env.deploy-aside");
try {
  execSync("npm run cf:build", { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, NEXT_PUBLIC_SITE_URL: SITE, NEXT_PUBLIC_ACCOUNT_APP_URL: SITE } });
} catch { stop("the build failed."); }
finally { if (envMoved && existsSync("../.env.deploy-aside")) renameSync("../.env.deploy-aside", ".env"); }
for (const file of GENERATED) ok(`git checkout -- "${file}"`);
const built = readFileSync(".next/BUILD_ID", "utf8").trim();

step("Public cache safety check");
const cache = (() => { try { return run("node --import tsx scripts/test-public-cache.ts"); } catch (e) { return String(e.stdout || ""); } })();
if (!/passed: true/.test(cache)) stop("the public cache check failed.");

// 6. Deploy, labelled with the commit.
step(`Deploying ${short}`);
try { execSync(`npx wrangler deploy -c ${CONFIG} --keep-vars --dry-run`, { stdio: "ignore" }); } catch { stop("wrangler's dry run failed."); }
const out = run(`npx wrangler deploy -c ${CONFIG} --keep-vars --message "${BRANCH} ${short}"`);
const newVersion = out.match(/Current Version ID: ([0-9a-f-]+)/)?.[1] || "unknown";
console.log(`  New version ${newVersion}.`);

// 7. Confirm the live build.
step("Confirming the live site");
for (let i = 0; i < 10; i++) {
  await sleep(6000);
  const live = (await (await fetch(`${SITE}/BUILD_ID?t=${Date.now()}`)).text()).trim();
  if (live === built) {
    console.log(`\n✔ Live: version ${newVersion}, build ${built}, commit ${short}.`);
    console.log(`  To undo: npx wrangler rollback ${liveVersion} -c ${CONFIG} -y`);
    // Read-only check that feed, pages, JSON-LD and sitemap agree. It reports; it does not undo the deploy.
    step("Checking product SEO on the live site");
    try { execSync(`node scripts/audit-seo.mjs ${SITE}`, { stdio: "inherit" }); }
    catch (error) { console.log(error.status === 2 ? "  The SEO check could not reach the site; run npm run audit:seo:production later." : "  ⚠ The SEO check found problems above. Fix them, or undo with the command above."); }
    process.exit(0);
  }
}
stop(`deployed version ${newVersion}, but the live build doesn't match ${built} yet. Check ${SITE}/BUILD_ID.`);
