# Post briefs and the AI post agent

What the AI post writer may say about each location. Google Profile > **Post brief**.

## How it's built
1. **Scan** (client button, or the monthly job): reads the location's website — robots.txt rules respected,
   the sitemap (one index level), then up to 30 public pages on the same site (home first, then service,
   product, about, FAQ and location pages; product pages capped at half). Code: `src/lib/post-brief/site-scan.ts`.
2. **Summary**: one AI call (counted as 1 AI unit of the location's monthly allowance) turns page titles,
   headings, text samples and schema.org markup (Product, Service, FAQ, areaServed), plus the Google profile
   and heat-map keywords, into services, products, cities, FAQs, tone, highlights and keyword phrases.
3. **Checks** (`verifyBrief`): links must be pages that were read, prices must be written on a page,
   cities must be on the site or in the address. Anything else is dropped.
4. **Client review**: untick items that shouldn't be in posts, add services/products, offers (with dates),
   a never-mention list and notes. Saved in `choices`; a rescan never overwrites them.

## Data
`location_post_briefs` (supabase/2026-12-11-location-post-briefs.sql): one row per location.
`site` = verified summary, `images` = photo candidates (phase 3 imports them only after approval),
`choices` = client edits. Rescans: every 30 days when ready, 7 days after a failure (job `post-briefs`,
2 locations per 15-minute run).

## Limits
- A client can rescan once per 10 minutes; one scan at a time per location.
- Only public pages; no logins, forms or checkout pages; nothing is changed on the site.

# AI post agent (phase 2)

Google Profile > **Posts**: the "AI post agent" bar (Set up / Settings / Write drafts now). Off until the client switches
it on for a location; it needs a ready Post brief. Each draft uses 1 AI unit of the location's monthly allowance.

## Settings (`location_post_agents`, supabase/2026-12-11-post-agent.sql)
- **How often**: once a week (Tue), 3 a week (Mon/Wed/Fri, default), every other day, every day.
- **Before a post goes live** (`approval`):
  - `approve` (default): drafts wait in the post list; Approve, Edit or Skip each one.
  - `auto_48h`: approved automatically 48 hours after it's written unless someone edits or skips it. Drafts are planned
    at least 49 hours ahead so the window always exists.
  - `auto`: scheduled straight away.
- Posting time (6 AM–8 PM) and US time zone, holiday posts on/off, button type (links get `utm_source=google`,
  `utm_medium=organic`, `utm_campaign=gbp_post`, `utm_content=<topic>`; tags already on the link are kept).
- Switching off deletes unapproved drafts. Changing the approval rule leaves waiting drafts for a person to approve.

## Planning (job `post-agent`, every 15 minutes, 3 locations per run; `src/lib/post-agent/`)
1. Approves `review` drafts whose `auto_approve_at` has passed; drafts whose post time passed unapproved become `skipped`.
2. For each location due (daily, or at once after a settings change or "Write drafts now", 10-minute cooldown):
   posting days for the next 14 days (`calendar.ts`), minus days that already have a planned or published post.
   US federal holidays replace any regular post within a day: "celebrate" holidays post 2 days before, remembrance
   days ("honor": MLK, Memorial, Juneteenth, Columbus/Indigenous Peoples', Veterans) post on the day with no sales
   wording and no button.
3. Topics (`topics.ts`) come only from the reviewed brief: running client offers (at most every 14 days), then services,
   products, FAQs (with answers) and highlights, the one used longest ago first, alternating kinds. Hidden items and
   anything matching "never mention" are left out. One search phrase per post, preferring one that names the topic.
4. The writer (`writeAgentPost`) gets only brief facts and is rejected (one retry without JSON mode) for: under 120
   characters, phone numbers, links or hashtags in the text, "near me", a price not in the brief, a discount outside an
   offer post, or a never-mention term.
5. At most 4 drafts per run, and no new drafts while 7 are waiting for approval. Publishing is the existing Google posts
   job, so agent posts follow the same rules as hand-written ones.

Post statuses added: `review` (waiting for approval) and `skipped` (hidden from the list; keeps the day and topic used).

# Website photos and photos in AI posts (phase 3)

## Import (Post brief > "Photos from your website")
- Shows the photos the last scan found (up to 80; logos, icons, SVGs and images under 250 px are skipped by the scan).
- The client ticks photos and confirms the business owns them or has permission, and anyone shown agreed.
- For each photo the browser loads it through `/api/account/post-brief/image` (`src/lib/post-brief/image-proxy.ts`):
  only URLs in that location's scan, only `https` on public host names, only JPEG/PNG/WebP/GIF up to 8 MB.
  The browser turns it into a JPEG (max 2400 px, at least 250 px on the short side; this also drops camera and
  location data) and saves it through the normal photo upload with `sourceUrl` and `confirmRights=yes`.
- The photo library row keeps `source_url`, `source_page` and `label` (the alt text)
  (supabase/2026-12-11-photo-sources.sql). A website photo can only be imported once per location.
- Nothing is added to Google here; the Photos tab still decides that.

## Photos in AI posts (`pickPhoto` in `src/lib/post-agent/topics.ts`)
Every agent draft gets a photo from the location's library (uploads and imports; saved, queued or on Google):
a photo from the topic's own page first, then one whose description or page path shares a word with the topic,
avoiding photos used in the last 3 posts while others exist. Remembrance-day posts get no photo. The client can swap
or remove the photo when editing a draft.

# Post types, special days, photo pacing and results (finishing the plan)

## Post types (`src/lib/post-agent/topics.ts`)
The agent rotates: services, products, FAQs, highlights, **tips** (a practical tip around each described service),
**real 5-star Google reviews** (quoted word for word, never the reviewer's name; machine translations and spam are
skipped), client **offers** and client **events** (Post brief > Events). An upcoming event is promoted at most every
7 days from 3 weeks before; a running offer at most every 14 days.

## Google Event and Offer posts
Event and offer drafts go to Google as Event / Offer posts (`post_type`, `post_event` on `google_profile_posts`,
supabase/2026-12-11-post-types.sql). Offers carry the coupon code, terms and redeem link and use Google's own
"View offer" button. Hand-written posts can pick Update / Event / Offer in the editor.

## Special days (`src/lib/post-agent/calendar.ts`)
- Federal holidays (on by default): posted 3 days ahead; remembrance days on the day, with no sales language.
- Awareness days for the location's industry (on by default): dental, medical, pet, auto, fitness, detected from the
  Google categories, name and website summary.
- Shopping days (off by default): Valentine's, Mother's and Father's Day, back to school, Small Business Saturday,
  New Year's Eve, posted 5 days ahead (2 for the last two). Black Friday and Cyber Monday are left out.
- No two special-day posts land within a day of each other (federal first, then industry, then shopping).
- Holiday drafts remind the client to set special hours in Business info.

## Extra checks before a draft is kept (`draftProblem`)
Competitor names (from the competitor ratings snapshot), "guarantee" unless the brief says it, health-care claims
(painless, cure, risk-free, 100%, best dentist/doctor) for dental and medical locations, and review quotes that are
not the customer's own words.

## Photos
Website photos under 720 px on the short side, or banner-shaped (wider than 2.5:1), can't be imported; resized copies of
the same photo are merged in the scan. The import can also queue photos for the Google profile. Google gets at most 3
new photos per location per 7 days (`photosPerWeek` in profile-photos.ts). No AI image check: the client approves
each photo.

## Results (Posts tab > "Results, last 30 days", `src/lib/post-agent/results.ts`)
Posts published (and by AI), calls, website clicks and direction requests versus the 30 days before (whole profile;
Google no longer reports views per post), and for each Post brief and heat map keyword: how many posts used it and the
heat map average rank change. Post button visits show in the client's own analytics under utm_campaign=gbp_post.
