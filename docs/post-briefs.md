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
