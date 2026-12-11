# Post briefs (AI post writer, phase 1)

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
