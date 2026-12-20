# Tap Rater mobile app — plan (draft for approval)

Status (updated 2026-12-20): phases 1–6 are built and merged (PRs #15–#18). The app code lives in a separate local repo, `C:\Sites\Taprater-app`, not yet on GitHub or in the app stores. Written 2026-12-18. The goal, in the user's words: "making taprater more usefull, so i want full app."

---

## 1. Stack

**Recommendation: React Native with Expo (TypeScript), using Expo dev builds and EAS Build.**

Why:

- **TypeScript.** The website is already TypeScript, so the API types and zod schemas can be copied over, and one person can work on both.
- **One codebase for iPhone and Android.** The screens are lists, forms and approve buttons, which React Native handles well.
- **NFC.** `react-native-nfc-manager` reads, writes and locks NDEF tags on both platforms. It ships an Expo config plugin, so it works in a **dev build**. It does **not** work in Expo Go.
- **Push alerts.** `expo-notifications` and the Expo Push Service are free. One HTTP call from the Worker reaches both APNs and FCM, so there's no Firebase server code.
- **No Mac needed.** You're on Windows. EAS Build compiles the iOS app in the cloud and can submit it to TestFlight.
- **Updates.** `expo-updates` can push JS-only fixes without a store review. Native changes such as NFC or push config still need a new store build.

Rejected:

- Flutter: a new language (Dart) and no sharing with the website.
- Two native apps (Swift + Kotlin): twice the work.
- A PWA: no NFC writing on iPhone, and its push alerts are weaker. You already chose against it.

Main libraries: `expo-router` (screens), `expo-secure-store` (sign-in token), `expo-notifications`, `react-native-nfc-manager`, `@tanstack/react-query` (loading, caching, pull-to-refresh), `zod`. For the camera fallback when a phone has no NFC, scan the stand's QR code with `expo-camera`.

---

## 2. Where the code lives

**Recommendation: a separate repo next to the website, at `C:\Sites\Taprater-app`, as a private GitHub repo.**

Why not a folder inside `Taprater-new`:

- `tsconfig.json` includes `**/*.ts` and `**/*.tsx`. React Native files would be type-checked by `next build` and `check:unused`, and would fail.
- Vitest runs every `*.test.ts` it finds, apart from an exclude list. App tests use a different runner (jest-expo) and would break `npm test`.
- `package.json` uses npm workspaces. An app workspace would pull React Native and its own React version into the website's `node_modules`, and could change what OpenNext bundles for Cloudflare Workers.
- Each of these can be worked around with excludes, but one missed exclude breaks a production deploy. A separate repo can't break the website at all.

How the two stay in step:

- The website gets new routes under **`/api/mobile/v1/*`** (section 4). That code lives in `Taprater-new`, with Vitest tests, and ships through the normal branch, tests and "Deploy" flow.
- The app keeps a small `src/api/types.ts` that mirrors those routes. A contract test on the website side pins the response shapes, so an accidental change fails `npm test` before it can break phones in the field.

---

## 3. v1 scope (screens)

Everything here is **read and approve**. Setup-heavy work (AI settings, website scan, Google connection, billing) stays on the website, and the app links to it.

| # | Screen | What it does |
|---|---|---|
| 1 | **Sign in** | Email + password, the same account as the website. "Forgot password" opens the website's reset page. Stays signed in (token in the secure keychain). Has a Face ID / fingerprint unlock option. |
| 2 | **Needs you** (home tab) | The same list as the dashboard: posts waiting, review replies waiting, failed posts, AI profile fixes, unpublished profile changes. Covers all locations, with a location switcher. Approve, skip and "Approve all" work inline. Items that need the website (profile fixes, publishing profile changes) say so and open taprater.com. |
| 3 | **Reviews** | Live Google reviews per location, filterable (all, waiting, replied). On a review you can read it, see the AI draft, edit, regenerate, approve or post (whichever the location's reply mode allows), mark spam, and cancel a scheduled reply. **4–5★ only for AI drafts**, matching the current policy: 1–3★ drafts stay off unless the client turned them on. |
| 4 | **Posts** | AI post drafts waiting: read, edit the text, approve (keeps its planned time) or skip. Also lists scheduled and recently posted items. "Write a post about…" calls the existing `writePost` action. |
| 5 | **Alerts** (settings) | Push alert toggles, each **off by default**, matching the email opt-in rule. New review (choose star levels), review reply ready to approve, post ready to approve, post failed. |
| 6 | **Stands** | The account's stands, with label, location and recent taps. **Add a stand**: tap it (NFC) or scan its QR code. The app reads the device code and, if the stand is unactivated, asks for the activation code from the card in the box, then activates it on the signed-in account. **Check a stand**: tap it to see which code and location it is. |
| 7 | **Stand encoder** (owner-only, hidden for clients) | For programming the Amazon batch. Pick the next unencoded device from `/admin/devices`, tap a blank tag, write `https://taprater.com/r/{CODE}`, read it back to verify, then **lock** it. Locking can't be undone, so the app confirms first. Mark the stand as encoded. |

The NFC design rule: **a tag only ever holds `https://taprater.com/r/{CODE}`.** Where a tap goes is changed on the server, never on the tag. That makes locking safe, because nobody ever needs to rewrite a stand, and a locked tag can't be hijacked by a stranger's phone.

Amazon buyers **never need the app**. Tapping a new stand already opens `/r/{CODE}`, which shows the activation page on the website. That flow is unchanged.

**Later versions** (not in v1): heat map, results and work-done report, AI visibility, competitor alerts, home-screen widget (waiting count), editing business info, and multiple team members.

### Things v1 deliberately leaves out

- **Universal links / App Links for `/r/*`.** If the app claimed those links, an owner tapping their own stand would open the app instead of Google, and so would any staff with the app installed. Only `/account/*` links would open the app, if at all.
- **Selling anything.** No subscription sign-up, upgrade or price screens (see Apple rules in section 5).
- **Creating new accounts** in the app. Accounts are created by checkout or by stand activation, as today. "Add a stand" while signed in attaches the stand to the current account.

---

## 4. API

### 4a. How the website's API works today (and why the app can't call it as-is)

- Sign-in sets an **httpOnly cookie** (`taprater_customer`), a token signed with `CUSTOMER_SESSION_SECRET`. It lasts 30 days, and `customers.sessions_invalid_before` can revoke it (`src/lib/customer-auth.ts`).
- Every customer route calls `requireCustomerApi()`, which **reads only the cookie**.
- Most POST routes reject any request whose `Origin` header isn't taprater.com. This is a CSRF guard, used in `post-agent`, `live-http.ts`, `profile-http.ts`, `review-ai-http.ts`, `stands/[id]/assignment` and `googleSameOrigin`. A native app sends no browser `Origin`, so **every write from the app would get a 403**.

### 4b. The fix: a bearer-token path, plus thin `/api/mobile/v1/*` routes

1. **Mobile token.** This is a new token kind, `customer-mobile`, signed with the same secret by the existing `createSessionToken` helper. The app stores it in `expo-secure-store` and sends `Authorization: Bearer …`.
   - It is checked with the **same** `isActiveCustomerSession` rule, so a password reset or a disabled account signs the phone out too.
   - It lasts 90 days and refreshes silently while the app is used.
   - **No DB change.**
2. **Mobile routes check the token themselves** (`requireMobileCustomer` in `src/lib/mobile-api.ts`). The website's `requireCustomerApi()`, its Origin checks and its routes are **not changed**. A bearer request is not open to CSRF, because browsers never attach it automatically, so mobile routes don't need the Origin check. Each mobile route repeats the website's feature gate (Reviews package, Google posts release or feature preview). *(Built in phase 1. This replaced the first idea of adding a bearer branch to `requireCustomerApi` and moving Origin checks, so the website itself carries no risk.)*
3. **Versioned mobile routes.** Phones keep old app versions for months, so the app calls `/api/mobile/v1/...`, not the website's internal routes. Each route is thin and calls the **same lib functions** the website uses, so there's no duplicated business logic. If the website's own routes change shape later, the app doesn't break.
4. **`GET /api/mobile/v1/config`** returns `{ minAppVersion }`. This lets you force an update if a future change needs one.

### 4c. Screen → endpoint map

| Screen | Mobile route (new, thin) | Calls existing code | Website route it mirrors |
|---|---|---|---|
| Sign in | `POST /api/mobile/v1/session` (email, password → token) | `getCustomerPasswordLoginRecord`, `verifyCustomerPassword`, `checkLoginRateLimit` (same rate limit and status checks as the website) | `POST /api/account/login/request` |
| Sign out | `DELETE /api/mobile/v1/session` | removes this phone's push token | `/api/account/logout` |
| Who am I | `GET /api/mobile/v1/me` | `getCustomerExperience` (name, locations, service, stands) | `GET /api/account/session` |
| Needs you (all) | `GET /api/mobile/v1/needs` | `needsYouAll` | `GET /api/account/post-agent?view=inbox` |
| Needs you (one location) | `GET /api/mobile/v1/needs?businessId=` | `needsYou` | `…/post-agent?businessId=&view=needs` |
| Replies waiting | `GET /api/mobile/v1/replies?businessId=` | `waitingReplies` (4–5★ only) | `…/post-agent?view=replies` |
| Reviews list | `GET /api/mobile/v1/reviews?businessId=&offset=&view=` | `liveReviewPage`, `listLiveWorkspaces` | `GET /api/account/reviews/live` |
| Review actions | `POST /api/mobile/v1/reviews` with `save` / `generate` / `approve` / `publish` / `spam` / `cancelScheduled` | the live-review functions directly, behind a narrower schema: connection, settings and AI-knowledge actions aren't accepted | `POST /api/account/reviews/live` |
| Posts list | `GET /api/mobile/v1/posts?businessId=` | profile-posts reader | `GET /api/account/local/google` |
| Post actions | `POST /api/mobile/v1/posts` with `approvePost` / `skipPost` / `savePost` (text only) / `writePost` | `profile-posts.ts` mutation | `POST /api/account/local/google` |
| Post agent on/off | `GET`/`POST /api/mobile/v1/post-agent` | `getPostAgent`, `savePostAgent` | `/api/account/post-agent` |
| Stands list | `GET /api/mobile/v1/stands` | `customerStandRegistry` + tap counts | account stands panel |
| Stand label/location | `POST /api/mobile/v1/stands/{id}` | `saveStandAssignment` | `POST /api/account/stands/[id]/assignment` |
| Check a stand | `GET /api/mobile/v1/stands/lookup?code=` | `getDeviceByCode`, returning **only** status and whether it's yours (never another client's details) | — |
| Add a stand | `POST /api/mobile/v1/stands/activate` | `activateDevice` with the signed-in account's email and name filled in; same rate limit | `POST /api/activate` |
| Alerts | `PUT /api/mobile/v1/push` (token, platform, toggles) / `DELETE` | new (DB step 1) | — |
| Stand encoder (owner) | `GET /api/mobile/v1/admin/devices?status=unencoded`, `POST …/admin/devices/{id}/encoded` | `getAdminDevices`, `updateAdminDevice` | `/admin/devices` |

Notes:

- **Phase 1 status (2026-12-18):** built on branch `mobile-api-v1`: token, sign-in, refresh, sign-out, config, me, needs, replies, reviews, posts, post-agent, stands, stand label/location, stand lookup and stand activation. Push (needs DB 1–2) comes in phase 4, and the owner encoder (needs DB 3 and the owner token) in phase 5.
- **Phase 4 status (2026-12-18):** built on branch `mobile-push`: `GET/PUT/DELETE /api/mobile/v1/push`, sign-out forgets the phone, and a `mobile-push` cron step (`/api/internal/mobile-push`). DB 1–2 (`supabase/2026-12-18-mobile-push.sql`) were run on the live database on 2026-12-18.
- **Phase 5 status (2026-12-18):** built on branch `mobile-stands`: owner sign-in (`POST /api/mobile/v1/admin/session`, an `admin-mobile` token that a new admin password cancels), the encoder list and `…/encoded`. DB 3 is written in `supabase/2026-12-18-stand-nfc.sql` (two columns plus a unique index on the tag serial). It was run on the live database on 2026-12-18 with the owner's OK. Push (DB 1–2) is live in the database since PR #16.
- **Owner sign-in for the encoder.** The website's admin login is the `ADMIN_EMAIL` / `ADMIN_PASSWORD` pair. The app would get an `admin-mobile` token signed with `ADMIN_SESSION_SECRET`, used **only** by the two encoder routes. Client accounts never see the encoder.

### 4d. What push needs

- **Sending.** The Worker's existing cron (every 10–15 min, `custom-worker.ts`) already builds `review_email_queue` jobs for new reviews. A sibling step sends push for the same events, plus "reply ready" and "post ready", by calling `https://exp.host/--/api/v2/push/send`. It then reads receipts and turns off dead tokens.
- **Content.** Push text holds **no review text and no reviewer name**, for example "New 5★ review for Joe's Auto". It passes through Apple, Google and Expo, so it stays minimal. The full review opens in the app.
- **Opt-in.** Every alert type is off until the client turns it on, matching your rule for client emails.

### 4e. DB changes (each one separate, narrow and reversible; I'll ask before each, and you run it in the Neon SQL editor)

| Step | Change | Undo |
|---|---|---|
| **DB 1** (needed for push) | `create table customer_push_devices (id uuid pk, customer_id uuid references customers on delete cascade, expo_token text unique not null, platform text check (ios/android), app_version text, alerts jsonb not null default '{}', created_at, last_seen_at, disabled_at)` | `drop table customer_push_devices;` |
| **DB 2** (needed for push) | `create table push_deliveries (event_key text, device_id uuid references customer_push_devices on delete cascade, sent_at, receipt_id, status, primary key (event_key, device_id))`, which stops the same alert being sent twice | `drop table push_deliveries;` |
| **DB 3** (needed for the encoder) | `alter table devices add column nfc_tag_uid text, add column nfc_locked_at timestamptz;` both nullable and ignored by the website | `alter table devices drop column nfc_tag_uid, drop column nfc_locked_at;` |

Sign-in, Needs you, Reviews, Posts and Stands need **no DB change**.

### 4f. One existing gap the app makes more visible

There is **no account-deletion flow** today. Apple requires apps that let people create accounts to offer deletion (guideline 5.1.1(v)). Activating a stand in the app can create an account, so the app needs a "Delete my account" entry. The smallest version is a request (a form, plus an email to you) rather than an instant delete, which Apple accepts if the steps are clear. I'd add it to the website and the app link to it.

---

## 5. What you need to do yourself

These involve your money, your legal identity and your accounts, so I won't do them for you.

**Accounts and money**

- **Apple Developer Program: $99/year.** I recommend enrolling as an **organization**, so the App Store shows "Tap Rater" as the seller rather than your personal name. That needs a free **D-U-N-S number**, which can take 1–2 weeks, so start it first.
- **Google Play Console: $25 once.** Also as an **organization**, using the same D-U-N-S. This matters: **new personal Play accounts must run a closed test with at least 12 testers for 14 days** before they can publish. Organization accounts skip that.
- **Expo account: free.** The free EAS plan's monthly build allowance is enough for this. A paid plan ($19/month) is optional, only for faster builds, and I'd ask first.
- **A private GitHub repo** for `Taprater-app`: free.

**Store listing**

- App name (check "Tap Rater" is free in both stores), subtitle and short description.
- Icon, 1024×1024 with no transparency. I can make a draft from the logo for you to approve.
- Screenshots. I can generate these from the test build.
- Support URL and marketing URL (taprater.com pages).
- Privacy policy: update `/privacy-policy` to cover the app (push tokens, NFC, what's stored on the phone). I can draft it; you approve it, and it deploys only on "Deploy".
- Apple App Privacy answers and Google Play Data safety form. I'll prepare the answers; you submit them.
- **A demo account for App Review**, with a sample location **that can't publish to a real Google profile**. I'll set it up (it needs your OK, and a small DB seed you run).

**Apple rules that apply**

- **Sign in with Apple is only required if the app offers Google (or other social) sign-in.** The website has no Google sign-in today; it's email + password. v1 uses the same, so Sign in with Apple is **not** needed. If you later want "Sign in with Google", Sign in with Apple must be added alongside it.
- **Don't sell the subscription in the app.** The app makes no purchase, upgrade, pricing or "buy on our website" buttons. It's a companion for accounts bought on the website (Apple's multiplatform-services rule). Physical stands are outside Apple's in-app purchase rule, but v1 still leaves the shop out to keep review simple.
- **"Just a website" apps get rejected (guideline 4.2).** v1 is native screens, plus NFC, push and Face ID, with no web views for core features. That clears it.
- **Account deletion** (see 4f).
- **NFC entitlement.** "NFC Tag Reading" is turned on for the App ID and needs a usage text. NFC needs an iPhone 7 or later to read, and an **iPhone XS or later to write and lock**.

---

## 6. Phases and rough timeline

The times are working time for me, plus waiting time that's out of our hands.

| Phase | What | Rough time |
|---|---|---|
| **0. Accounts** (you, in parallel) | D-U-N-S, then Apple and Google organization accounts, then an Expo account. Buy a pack of blank **NTAG215** stickers or cards (a few dollars) for NFC testing. | 1–3 weeks of waiting; start now |
| **1. Website API** | Mobile token, bearer branch in `requireCustomerApi`, Origin-check refactor, `/api/mobile/v1` read routes and actions, contract tests. Branch + PR in `Taprater-new`; ships only on "Deploy". | ~1 week |
| **2. App shell** | `Taprater-app` repo, Expo dev build, sign in, location switcher, Needs you, Reviews (read, edit, approve, post). | ~1.5–2 weeks |
| **3. Posts** | Posts list, approve, skip, edit text, write a post. | ~3–4 days |
| **4. Push** | DB 1 + DB 2 (with your OK), push sending in the cron, Alerts screen, deep link from an alert to the right review or post. | ~1 week |
| **5. Stands + NFC** | Stands list, check a stand, add a stand, then DB 3 (with your OK) and the owner encoder (write, verify, lock). Tested on real iPhone and Android with real tags. | ~1 week |
| **6. Store prep** | Account deletion, privacy policy update, demo account, icon, screenshots, privacy forms, then submission. | ~1 week, plus 1–3 days of Apple review |

**Total: about 6–8 weeks** to the stores. A TestFlight build you can use yourself comes at the end of phase 2, about 3 weeks in.

### Testing on real phones

- **Android.** EAS builds an APK dev build. You install it from a link on your phone; no store or account needed beyond Expo.
- **iPhone, during development.** EAS "internal distribution" dev build. You register your iPhone once from a link, and it installs directly. This needs the Apple Developer account.
- **iPhone, for you and staff.** **TestFlight**: EAS submits the build, and you invite testers by email (up to 100 internal testers). Internal testers don't wait for Apple review.
- **Android, for you and staff.** **Play Console internal testing**: up to 100 testers by email, with installs in minutes.
- **NFC** can't be tested in a simulator. It needs a real iPhone XS+ and a real Android phone with NFC, plus blank NTAG215 tags. Locking is tested on **spare tags only**, because it's permanent.
- **Automated tests.** Website: Vitest for the token, routes and contract shapes (they run in `npm test` as now). App: jest-expo for the API client and screens.

---

## 7. Decisions I need from you

1. **Approve the stack**: Expo / React Native.
2. **Approve the separate repo** at `C:\Sites\Taprater-app` (and a private GitHub repo you create, or OK me creating it with your `gh` login).
3. **Approve the v1 screen list** (section 3), including whether the **owner stand encoder** is in v1 or later.
4. **Organization or personal** developer accounts. Organization is recommended, and needs a D-U-N-S.
5. OK to start **phase 1** (website API on a branch, no deploy, no DB change).

Nothing is built, committed, migrated or signed up for until you say so.
