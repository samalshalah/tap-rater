# Ecommerce SEO integrity audit — taprater.com

Audit date: 4 December 2026. Branch `nextjs-commerce`. Production at the start: commit `76fcc497`, Worker version `653ac9cd`.
Evidence was gathered from the live site (feed, sitemap, product HTML fetched as Googlebot, every primary image fetched as Googlebot-Image), the repository history, and a live Google search on 4 December 2026.
Sections 1–7 were written before Google account access was available. Section 8 records what was deployed and checked in Merchant Center and Search Console later the same day.

## 1. Executive summary

### Health score

| Area | Weight | Live before | After this change (once deployed and the Yelp SQL is applied) |
|---|---|---|---|
| Product image integrity (artwork, URLs, all channels agree) | 25 | 25 | 25 |
| Merchant feed integrity (IDs, links, prices, products listed) | 20 | 15 | 20 |
| Structured data accuracy | 15 | 13 | 13 |
| Canonicals, redirects, indexing safety | 15 | 9 | 15 |
| Keyword relevance of product names | 15 | 12 | 15 |
| Regression protection (tests and live audit) | 10 | 4 | 9 |
| **Total** | **100** | **78** | **97** |

**How the scores were set:**
- Each area starts at its full weight.
- Each confirmed defect costs points in proportion to how many products it affects and whether Google can act on it.
- Structured data stays at 13 because Google currently shows "30-day returns", but custom stands can't be returned (an external Merchant Center setting, section 5).
- Regression protection stays at 9 because the live audit reports after a deploy but does not block it.

### Confirmed issues

1. **The Merchant feed listed two retired products.** `book-appointment-stand` and `view-menu-stand` appeared in the feed:
   - their landing pages redirect (308) to other products;
   - they are missing from the sitemap;
   - their descriptions still mention the retired "Standard Direct" design.

   Fixed.
2. **Retired product URLs took two hops.** `book-appointment-stand` and `view-menu-stand` each redirected twice. `visit-website-stand` redirected to `visit-our-website-stand`, which returns 404. Fixed: each now takes one hop to a live page.
3. **A database outage could make a live product disappear from Google.**
   - A failed product lookup was treated as "not found", so the page returned 404.
   - A failed catalog read gave the sitemap a 200 response with no products.

   Fixed: both now return a server error, so Google retries and keeps its last copy.
4. **The Yelp stand was the only review stand without "Review Stand" in its name.**

   | Field | Current value |
   |---|---|
   | Title | Custom Yelp Stand with Your Logo & QR Code |
   | SEO title | Custom Yelp Stand with Logo, NFC & QR |
   | H1 | Custom Yelp Stand with NFC & QR |

   Every other review platform uses "Custom X Review Stand …". The fix is prepared as a guarded SQL change (section 4).
5. **Image selection was spread over three functions.**
   - The feed used `getGalleryImages()[0]`.
   - Metadata, WebPage and the sitemap used `getProductVisual()`.
   - JSON-LD combined both.

   Production happened to agree because every live product is database-managed. Static data did not: the Google fixture sent the old PNG to social tags while the hero showed the newer WebP. `getProductVisual()` also silently fell back to the Rate Your Experience photo for any product without one. Fixed: one function now decides the main image, and a product without its own photo is flagged, not given another stand's image.

### Not issues (checked and confirmed correct)

- **Every listed product's main image is its own artwork.** All 52 main images were viewed: each shows its own platform logo or text. All 7 Yelp gallery images show the Yelp logo, and the resized copies (`-w640`) match the originals.
- **The Yelp image agrees across all 6 channels.** The feed, JSON-LD, Open Graph, Twitter, WebPage and sitemap all use `/product-galleries/custom-v3/yelp-review-stand/01-white-background-angled.webp`. Its alt text and seven gallery images are all Yelp.
- **The Yelp image file has never changed.** It was added once, on 15 October 2026 (commit `7c2030a4`), and the historical version also shows Yelp artwork.
- **The feed is clean.**
  - Product IDs are unique.
  - MPNs are unique.
  - Feed prices match JSON-LD prices.
  - Availability agrees between the feed and the pages.
  - Every image returns HTTP 200 as Googlebot-Image, with `image/webp` and a size of at least 640 px.
- **Canonical tags self-reference.** Each one equals `https://taprater.com/product/{slug}`, including on `?design=branded` URLs.
- **There is one Product node per page** and no fabricated ratings. AggregateRating appears only from real product reviews.

### Suspected issues (hypotheses, not confirmed)

- **H1: Google merged near-identical images.** All 52 main images use the same stand photo and differ only in the platform logo (see the contact sheet in section 3). Google's image index groups near-duplicate images, so it may have attached the more-linked Google stand image to the Yelp result. This fits a correct feed and correct markup alongside a wrong thumbnail, but only Google's tools can confirm it.
- **H2: Google picked an image from elsewhere on the page.** Every page includes `/assets/custom-google.webp` in the shop menu, and the Yelp page's "More stands" row includes a Google stand card with a descriptive alt. Google normally prefers the Product JSON-LD image and the Merchant image, so this is less likely than H1. Confirmed by the 4 December mobile screenshot and fixed; see section 2.
- **H3: Merchant Center holds an older image or a second data source.** Not checkable without Merchant Center access. The `srsltid` parameter on the live Tap Rater result shows it is linked to Merchant Center.

### Resolved in this change
All five confirmed issues are fixed and live: commit `a6b5c495`, Worker version `a5a60a7a`, with the Yelp SQL applied (section 8).

### Remaining external issues
- **Merchant Center return policy.** Google shows "30-day returns" for the Yelp stand. The refund policy and the JSON-LD (`MerchantReturnNotPermitted`, `return_policy_label=custom-branded`) say custom stands can't be returned for a change of mind.
- **Yelp stand artwork.** The artwork reads "TAP OR SCAN TO REVIEW US ON YELP". Yelp's Content Guidelines say "Businesses should never ask customers to write reviews" (https://www.yelp.com/guidelines). Changing it needs new artwork and is the owner's decision. The page copy already avoids asking for reviews.
- **Etsy and eBay titles.** Etsy and eBay listings use the older title "Custom Yelp Review Stand with Your Logo -- NFC + QR". This is outside this codebase, so it was only noted.

### Ranking recovery recommendations
1. Deploy, apply the Yelp SQL, then request reindexing of `/product/yelp-review-stand` in Search Console.
2. In Merchant Center, check the processed image of item `TR-YELP-STAND_tr-yelp-stand-brd` and fix the return policy for the `custom-branded` label.
3. Compare Search Console data for "yelp review stand" before and after the rename (section 7). Do not attribute any change without that data.

## 2. Root cause analysis

**Why Google showed a Google stand for the Yelp product: confirmed (H2).**

A mobile Google result for "yelp review stand" (screenshot supplied on 4 December 2026) shows the organic Tap Rater Yelp result with a thumbnail that is exactly `/assets/custom-google.webp`: the red "ADD YOUR LOGO / YOUR COMPANY NAME" placeholders, the Google G and "TAP OR SCAN TO REVIEW US ON GOOGLE". That image is the shop menu's feature photo. The menu is in the header of every page, so in the server HTML it was the first stand image on the Yelp page, before the Yelp hero photo. Google chose the organic thumbnail from the page's images and took the first stand it found. The Product JSON-LD, og:image and Merchant feed were correct; they did not control this thumbnail.

**Fix:** the shop menu renders its photo only after a visitor opens the menu (`src/components/prismatic/shop-menu.tsx`), so the server HTML of a product page now shows its own photo first. `npm run audit:seo:production` now fails any product page whose HTML shows another platform's stand before its own main photo. Google updates the thumbnail after it recrawls the page; requesting indexing for `/product/yelp-review-stand` in Search Console speeds that up.

The analysis below was written before the screenshot and is kept for the record.

**Ruled out (confirmed facts):**
- **The application:** every Yelp image signal it publishes is correct and agrees across channels.
- **The database row** (seen through its public outputs): correct.
- **The feed:** correct.
- **The image files:** correct by visual inspection.
- **History:** the Yelp image URL has only ever held Yelp artwork.

**Remaining causes:** Google-side image selection or merging (H1, H2) and Merchant Center processing (H3). On 4 December 2026, the desktop result for "yelp review stand" showed the Tap Rater Yelp page at organic position 2, as "Custom Yelp Stand with Logo, NFC & QR · $49.00 · In stock" with no thumbnail. The reported Google-stand thumbnail could not be reproduced in that view.

**Ranking decline: not attributable to a verified regression.** Without Search Console data there is no measured decline to compare against deploy dates. The commits named in the brief were reviewed:

| Commit | What it did | Effect on ranking |
|---|---|---|
| `7ba359de` (28 Oct) | Introduced the shared title patterns | Did not remove "Review" from Yelp; the Yelp wording sits in the database record |
| `ec6878b9` (28 Oct) | Added full galleries to the feed | Correct |
| `45db7310` (24 Nov) | Google stand and category copy | Did not touch Yelp |
| `edb0b290` (28 Nov) | Retirements and redirects | Introduced the two-hop chains fixed here; most likely limited to the retired URLs |
| `646584bd` (30 Nov) | Edge caching | No SEO output change found |

The Yelp-specific keyword gap is a plausible contributor for Yelp queries only. It is not established.

## 3. Product-by-product audit

This table shows the live data as of 4 December 2026, before deployment. "Image consistency" compares JSON-LD image[0] with og:image, twitter:image, WebPage primaryImageOfPage, the feed `image_link` and the sitemap image. Image content was verified visually for all 52 listed products (contact sheet built from each feed `image_link`).

| Slug | SKU / MPN | Primary keyword | SEO title | H1 | Canonical | Primary image (feed = JSON-LD = OG = Twitter = WebPage = sitemap) | Image consistency | Issues found | Corrective action | Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| google-review-stand | TR-GOOGLE-REV-ST-BRD | google review stand | Custom Google Review Stand | Printed in USA | Custom Google Review Stand with NFC & QR | /product/google-review-stand | …/google-custom/tap-rater-custom-google-review-stand-01-white-background-angled.webp | Matches | none ("Printed in USA" SEO title differs from catalog pattern, kept) | — | Pass (live, Dec 4) |
| yelp-review-stand | TR-YELP-STAND-BRD | yelp review stand | Custom Yelp Stand with Logo, NFC & QR | Custom Yelp Stand with NFC & QR | /product/yelp-review-stand | …/custom-v3/yelp-review-stand/01-white-background-angled.webp | Matches | Title, SEO title and H1 omit "Yelp Review Stand"; meta description 174 chars; stand artwork asks for Yelp reviews | SQL: title, SEO title, description, main alt (pending apply) | Images pass; naming pending SQL |
| facebook-review-stand | TR-FACEBOOK-STAND-BRD | facebook review stand | Custom Facebook Review Stand with Logo, NFC & QR | Custom Facebook Review Stand with NFC & QR | /product/facebook-review-stand | …/custom-v3/facebook-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| rate-your-experience-stand | TR-EXPERIENCE-STAND-BRD | rate your experience stand | Rate Your Experience Review Stand with Logo, NFC & QR | Custom Rate Your Experience Review Stand with NFC & QR | /product/rate-your-experience-stand | …/custom-v3/rate-your-experience-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| follow-us-social-media-stand | TR-SOCIAL-STAND-BRD | follow us social media stand | Custom Social Media Follow Stand with Logo, NFC & QR | Custom Social Media Follow Stand with NFC & QR | /product/follow-us-social-media-stand | …/custom-v3/follow-us-social-media-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| instagram-follow-stand | TR-INSTAGRAM-FOLLOW-STAND-BRD | instagram follow stand | Custom Instagram Follow Stand with Logo, NFC & QR | Custom Instagram Follow Stand with NFC & QR | /product/instagram-follow-stand | …/custom-v3/instagram-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| facebook-follow-stand | TR-FACEBOOK-FOLLOW-STAND-BRD | facebook follow stand | Custom Facebook Follow Stand with Logo, NFC & QR | Custom Facebook Follow Stand with NFC & QR | /product/facebook-follow-stand | …/custom-v3/facebook-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| tiktok-follow-stand | TR-TIKTOK-FOLLOW-STAND-BRD | tiktok follow stand | Custom TikTok Follow Stand with Logo, NFC & QR | Custom TikTok Follow Stand with NFC & QR | /product/tiktok-follow-stand | …/custom-v3/tiktok-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| menu-and-order-stand | TR-MENU-ORDER-STAND-BRD | menu and order stand | Custom Menu and Order Stand with Logo, NFC & QR | Custom Menu and Order Stand with NFC & QR | /product/menu-and-order-stand | …/custom-v3/menu-and-order-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| connect-with-us-stand | TR-CONNECT-WITH-US-STAND-BRD | connect with us stand | Custom Business Contact Stand with Logo, NFC & QR | Custom Business Contact Stand with NFC & QR | /product/connect-with-us-stand | …/custom-v3/connect-with-us-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| check-our-information-stand | TR-CHECK-INFORMATION-STAND-BRD | check our information stand | Custom Business Information Stand with Logo, NFC & QR | Custom Business Information Stand with NFC & QR | /product/check-our-information-stand | …/custom-v3/check-our-information-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| explore-our-services-stand | TR-EXPLORE-SERVICES-STAND-BRD | explore our services stand | Custom Business Services Stand with Logo, NFC & QR | Custom Business Services Stand with NFC & QR | /product/explore-our-services-stand | …/custom-v3/explore-our-services-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| patient-resources-stand | TR-PATIENT-RESOURCES-STAND-BRD | patient resources stand | Custom Patient Resources Stand with Logo, NFC & QR | Custom Patient Resources Stand with NFC & QR | /product/patient-resources-stand | …/custom-v3/patient-resources-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| tripadvisor-review-stand | TR-TRIPADVISOR-STAND-BRD | tripadvisor review stand | Custom TripAdvisor Review Stand with Logo, NFC & QR | Custom TripAdvisor Review Stand with NFC & QR | /product/tripadvisor-review-stand | …/custom-v3/tripadvisor-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| airbnb-review-stand | TR-AIRBNB-STAND-BRD | airbnb review stand | Custom Airbnb Review Stand with Logo, NFC & QR | Custom Airbnb Review Stand with NFC & QR | /product/airbnb-review-stand | …/custom-v3/airbnb-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| vrbo-review-stand | TR-VRBO-STAND-BRD | vrbo review stand | Custom Vrbo Review Stand with Logo, NFC & QR | Custom Vrbo Review Stand with NFC & QR | /product/vrbo-review-stand | …/custom-v3/vrbo-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| agoda-review-stand | TR-AGODA-STAND-BRD | agoda review stand | Custom Agoda Review Stand with Logo, NFC & QR | Custom Agoda Review Stand with NFC & QR | /product/agoda-review-stand | …/custom-v3/agoda-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| hotels-review-stand | TR-HOTELS-STAND-BRD | hotels review stand | Custom Hotels.com Review Stand with Logo, NFC & QR | Custom Hotels.com Review Stand with NFC & QR | /product/hotels-review-stand | …/custom-v3/hotels-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| zillow-review-stand | TR-ZILLOW-STAND-BRD | zillow review stand | Custom Zillow Review Stand with Logo, NFC & QR | Custom Zillow Review Stand with NFC & QR | /product/zillow-review-stand | …/custom-v3/zillow-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| realtor-review-stand | TR-REALTOR-STAND-BRD | realtor review stand | Custom Realtor.com Review Stand with Logo, NFC & QR | Custom Realtor.com Review Stand with NFC & QR | /product/realtor-review-stand | …/custom-v3/realtor-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| homes-review-stand | TR-HOMES-STAND-BRD | homes review stand | Custom Homes.com Review Stand with Logo, NFC & QR | Custom Homes.com Review Stand with NFC & QR | /product/homes-review-stand | …/custom-v3/homes-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| apartments-review-stand | TR-APARTMENTS-STAND-BRD | apartments review stand | Custom Apartments.com Review Stand with Logo, NFC & QR | Custom Apartments.com Review Stand with NFC & QR | /product/apartments-review-stand | …/custom-v3/apartments-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| zocdoc-review-stand | TR-ZOCDOC-REVIEW-STAND-BRD | zocdoc review stand | Custom Zocdoc Review Stand with Logo, NFC & QR | Custom Zocdoc Review Stand with NFC & QR | /product/zocdoc-review-stand | …/custom-v3/zocdoc-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| healthgrades-review-stand | TR-HEALTHGRADES-STAND-BRD | healthgrades review stand | Custom Healthgrades Review Stand with Logo, NFC & QR | Custom Healthgrades Review Stand with NFC & QR | /product/healthgrades-review-stand | …/custom-v3/healthgrades-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| vitals-review-stand | TR-VITALS-STAND-BRD | vitals review stand | Custom Vitals Review Stand with Logo, NFC & QR | Custom Vitals Review Stand with NFC & QR | /product/vitals-review-stand | …/custom-v3/vitals-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| ratemds-review-stand | TR-RATEMDS-STAND-BRD | ratemds review stand | Custom RateMDs Review Stand with Logo, NFC & QR | Custom RateMDs Review Stand with NFC & QR | /product/ratemds-review-stand | …/custom-v3/ratemds-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| opencare-review-stand | TR-OPENCARE-STAND-BRD | opencare review stand | Custom Opencare Review Stand with Logo, NFC & QR | Custom Opencare Review Stand with NFC & QR | /product/opencare-review-stand | …/custom-v3/opencare-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| cars-review-stand | TR-CARS-STAND-BRD | cars review stand | Custom Cars.com Review Stand with Logo, NFC & QR | Custom Cars.com Review Stand with NFC & QR | /product/cars-review-stand | …/custom-v3/cars-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| autotrader-review-stand | TR-AUTOTRADER-STAND-BRD | autotrader review stand | Custom Autotrader Review Stand with Logo, NFC & QR | Custom Autotrader Review Stand with NFC & QR | /product/autotrader-review-stand | …/custom-v3/autotrader-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| cargurus-review-stand | TR-CARGURUS-STAND-BRD | cargurus review stand | Custom CarGurus Review Stand with Logo, NFC & QR | Custom CarGurus Review Stand with NFC & QR | /product/cargurus-review-stand | …/custom-v3/cargurus-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| dealerrater-review-stand | TR-DEALERRATER-STAND-BRD | dealerrater review stand | Custom DealerRater Review Stand with Logo, NFC & QR | Custom DealerRater Review Stand with NFC & QR | /product/dealerrater-review-stand | …/custom-v3/dealerrater-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| edmunds-review-stand | TR-EDMUNDS-STAND-BRD | edmunds review stand | Custom Edmunds Review Stand with Logo, NFC & QR | Custom Edmunds Review Stand with NFC & QR | /product/edmunds-review-stand | …/custom-v3/edmunds-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| carfax-review-stand | TR-CARFAX-STAND-BRD | carfax review stand | Custom CARFAX Review Stand with Logo, NFC & QR | Custom CARFAX Review Stand with NFC & QR | /product/carfax-review-stand | …/custom-v3/carfax-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| angi-review-stand | TR-ANGI-STAND-BRD | angi review stand | Custom Angi Review Stand with Logo, NFC & QR | Custom Angi Review Stand with NFC & QR | /product/angi-review-stand | …/custom-v3/angi-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| thumbtack-review-stand | TR-THUMBTACK-STAND-BRD | thumbtack review stand | Custom Thumbtack Review Stand with Logo, NFC & QR | Custom Thumbtack Review Stand with NFC & QR | /product/thumbtack-review-stand | …/custom-v3/thumbtack-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| houzz-review-stand | TR-HOUZZ-STAND-BRD | houzz review stand | Custom Houzz Review Stand with Logo, NFC & QR | Custom Houzz Review Stand with NFC & QR | /product/houzz-review-stand | …/custom-v3/houzz-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| porch-review-stand | TR-PORCH-STAND-BRD | porch review stand | Custom Porch Review Stand with Logo, NFC & QR | Custom Porch Review Stand with NFC & QR | /product/porch-review-stand | …/custom-v3/porch-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| fresha-review-stand | TR-FRESHA-REVIEW-STAND-BRD | fresha review stand | Custom Fresha Review Stand with Logo, NFC & QR | Custom Fresha Review Stand with NFC & QR | /product/fresha-review-stand | …/custom-v3/fresha-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| booksy-review-stand | TR-BOOKSY-REVIEW-STAND-BRD | booksy review stand | Custom Booksy Review Stand with Logo, NFC & QR | Custom Booksy Review Stand with NFC & QR | /product/booksy-review-stand | …/custom-v3/booksy-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| vagaro-review-stand | TR-VAGARO-REVIEW-STAND-BRD | vagaro review stand | Custom Vagaro Review Stand with Logo, NFC & QR | Custom Vagaro Review Stand with NFC & QR | /product/vagaro-review-stand | …/custom-v3/vagaro-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| styleseat-review-stand | TR-STYLESEAT-STAND-BRD | styleseat review stand | Custom StyleSeat Review Stand with Logo, NFC & QR | Custom StyleSeat Review Stand with NFC & QR | /product/styleseat-review-stand | …/custom-v3/styleseat-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| avvo-review-stand | TR-AVVO-STAND-BRD | avvo review stand | Custom Avvo Review Stand with Logo, NFC & QR | Custom Avvo Review Stand with NFC & QR | /product/avvo-review-stand | …/custom-v3/avvo-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| findlaw-review-stand | TR-FINDLAW-STAND-BRD | findlaw review stand | Custom FindLaw Review Stand with Logo, NFC & QR | Custom FindLaw Review Stand with NFC & QR | /product/findlaw-review-stand | …/custom-v3/findlaw-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| martindale-review-stand | TR-MARTINDALE-STAND-BRD | martindale review stand | Custom Martindale Review Stand with Logo, NFC & QR | Custom Martindale Review Stand with NFC & QR | /product/martindale-review-stand | …/custom-v3/martindale-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| linkedin-follow-stand | TR-LINKEDIN-FOLLOW-STAND-BRD | linkedin follow stand | Custom LinkedIn Follow Stand with Logo, NFC & QR | Custom LinkedIn Follow Stand with NFC & QR | /product/linkedin-follow-stand | …/custom-v3/linkedin-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| youtube-follow-stand | TR-YOUTUBE-FOLLOW-STAND-BRD | youtube follow stand | Custom YouTube Follow Stand with Logo, NFC & QR | Custom YouTube Follow Stand with NFC & QR | /product/youtube-follow-stand | …/custom-v3/youtube-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| x-follow-stand | TR-X-FOLLOW-STAND-BRD | x follow stand | Custom X Follow Stand with Logo, NFC & QR | Custom X Follow Stand with NFC & QR | /product/x-follow-stand | …/custom-v3/x-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| pinterest-follow-stand | TR-PINTEREST-FOLLOW-STAND-BRD | pinterest follow stand | Custom Pinterest Follow Stand with Logo, NFC & QR | Custom Pinterest Follow Stand with NFC & QR | /product/pinterest-follow-stand | …/custom-v3/pinterest-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| snapchat-follow-stand | TR-SNAPCHAT-FOLLOW-STAND-BRD | snapchat follow stand | Custom Snapchat Follow Stand with Logo, NFC & QR | Custom Snapchat Follow Stand with NFC & QR | /product/snapchat-follow-stand | …/custom-v3/snapchat-follow-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| bbb-review-stand | TR-BBB-STAND-BRD | bbb review stand | Custom BBB Review Stand with Logo, NFC & QR | Custom BBB Review Stand with NFC & QR | /product/bbb-review-stand | …/custom-v3/bbb-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| nextdoor-review-stand | TR-NEXTDOOR-STAND-BRD | nextdoor review stand | Custom Nextdoor Review Stand with Logo, NFC & QR | Custom Nextdoor Review Stand with NFC & QR | /product/nextdoor-review-stand | …/custom-v3/nextdoor-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| ubereats-review-stand | TR-UBEREATS-STAND-BRD | ubereats review stand | Custom Uber Eats Ordering Stand with Logo, NFC & QR | Custom Uber Eats Ordering Stand with NFC & QR | /product/ubereats-review-stand | …/custom-v3/ubereats-review-stand/01-white-background-angled.webp | Matches | none | — | Pass (live, Dec 4) |
| book-appointment-stand | BAS-BRD | book appointment stand | — | — | 308 → https://taprater.com/product/book-your-next-visit-stand | — | — | product page returned 308 to https://taprater.com/product/book-your-next-visit-stand | Removed from feed; one-hop redirect | Fixed in code (pending deploy) |
| view-menu-stand | VMS-BRD | view menu stand | — | — | 308 → https://taprater.com/product/view-our-menu-stand | — | — | product page returned 308 to https://taprater.com/product/view-our-menu-stand | Removed from feed; one-hop redirect | Fixed in code (pending deploy) |

## 4. Implementation summary

### Files changed
- **`src/lib/product-gallery.ts`:**
  - Added `getPrimaryProductImage()`, the one main image for the hero, feed, JSON-LD, Open Graph, Twitter, WebPage and sitemap.
  - Added `getProductPhotoUrls()`.
- **`src/lib/storefront-visuals.ts`:** added `getOwnProductVisual()`, which never falls back to another stand's photo. Shop cards keep their neutral placeholder.
- **`src/lib/merchant-feed.ts`:**
  - Lists only products with their own page.
  - Gets its images from `getProductPhotoUrls()`.
  - Leaves out a product with no photo and logs a warning, instead of publishing a placeholder.
  - Keeps the empty-feed guard.
- **`src/lib/seo.tsx`:** the Product JSON-LD image comes from the same list, and the image key is omitted when there is no photo.
- **`src/app/product/[slug]/page.tsx`:** metadata and WebPage `primaryImageOfPage` use `getPrimaryProductImage()`.
- **`src/app/sitemap.ts`:**
  - Uses the shared `isListedProductSlug()`.
  - Takes its image from `getPrimaryProductImage()`.
  - Reads the catalog through `getStorefrontProductsForCrawlers()`, which fails instead of returning an empty list.
- **`src/lib/storefront-redirects.ts`:**
  - Added `isListedProductSlug()`.
  - Retired `visit-our-website-stand` to `/category/website-link-stands`, its former category.
- **`src/lib/canonical-request.ts`:** an old alias that points to a retired product now redirects straight to the final page.
- **`src/lib/product-repository.ts`:**
  - Added `getStorefrontProductsForCrawlers()`.
  - A database error during a product lookup is now a server error, not "not found".
- **`scripts/audit-seo.mjs`:** new read-only production audit.
- **`scripts/deploy-live.mjs`:** runs the audit after a successful deploy. It reports only and never undoes the deploy.
- **`package.json`:** added `audit:seo` (local tests) and `audit:seo:production` (live audit).

### Database record (not yet applied)
The change is in `scripts/content/2026-12-04-yelp-review-stand-keyword.sql`, for the row with slug `yelp-review-stand` only:

| Field | Before | After |
|---|---|---|
| title | Custom Yelp Stand with Your Logo & QR Code | Custom Yelp Review Stand with Your Logo & QR Code |
| seo_title | Custom Yelp Stand with Logo, NFC & QR | Custom Yelp Review Stand – NFC & QR Code |
| seo_description | Give customers a shortcut to your location’s Yelp page … (174 chars) | Custom Yelp review stand with your logo, NFC tap and QR code. Large acrylic countertop display, printed in the USA with free U.S. shipping. (139 chars) |
| images[0].alt | Yelp Stand at an angle on a white background, showing the custom front and QR area | Custom Yelp Review Stand with business logo, NFC and QR code |
| H1 (derived from title) | Custom Yelp Stand with NFC & QR | Custom Yelp Review Stand with NFC & QR |

**Not changed:**
- slug, SKU `TR-YELP-STAND`, Merchant ID `TR-YELP-STAND_tr-yelp-stand-brd`, price, images and orders;
- the long description, FAQs and setup text, which already follow Yelp's guidance.

**Safety:**
- The script copies the row to `products_backup_20261204` first.
- It applies only if the row still has the expected title and main image.
- It includes the undo statement.
- The claims used are the same ones already published for the Google stand: printed in the USA, free U.S. shipping, and a large 6.5 × 4.25 inch acrylic display.

### Tests
- **New:**
  - `tests/unit/seo-image-integrity.test.ts` (12 tests): database-shaped Yelp product, a cross-platform image guard over every listed product, the missing-photo flag, retired slugs left out of the feed, one-hop redirects, and the production audit's comparison rules.
  - `tests/unit/catalog-outage-seo.test.ts` (3 tests): an outage is not reported as "not found", and the sitemap refuses an empty catalog.
- **Updated:**
  - `merchant-feed.test.ts`: the count now comes from listed products, not a fixed 58.
  - `public-seo-metadata.test.ts`, `seo-phase-one.test.ts`: social tags and JSON-LD expect the hero photo.
  - `store-catalog-authority.test.ts`: an outage still never substitutes static prices; it now fails the request.

### Results

| Check | Result |
|---|---|
| Full suite | 3,016 passed, 39 skipped, 0 failed |
| `tsc` | Clean |
| `npm run check:unused` | Clean |
| `npm run audit:seo` | 73 passed |
| Production build | `npm run build` succeeded |

There is no lint script in this project.

### Live audit before deploy
`npm run audit:seo:production` finds 54 products and 54 feed items. It fails only on the two retired feed items (confirmed issue 1). Every other product passes all checks.

### Deployment
Not deployed. It follows the usual workflow: wait for the user to say "Deploy", wait for CI, apply the SQL, run `npm run deploy:live -- --skip-tests`, then check the live site (the deploy script now runs the SEO audit).

### Rollback
- **Code:** `npx wrangler rollback <previous version> -c wrangler.cloudflare-git.jsonc -y`. The deploy script prints the exact command.
- **Data:** run step 3 of the SQL file.

## 5. External Google action checklist

| Where | Action | Status |
|---|---|---|
| Merchant Center | Products → item `TR-YELP-STAND_tr-yelp-stand-brd`: check the processed image is the Yelp image and that the submitted `image_link` matches the feed | Needs account access |
| Merchant Center | Data sources: confirm only `https://taprater.com/merchant-feed.xml` (plus website crawl, if enabled) supplies items; check for attribute rules or supplemental sources that set `image_link` or `title` | Needs account access |
| Merchant Center | After deploy, confirm `TR-BOOK-APPOINTMENT…` and `TR-VIEW-MENU…` (the IDs from the old feed) expire, and nothing else drops | Needs account access, after deploy |
| Merchant Center | Return policies: give the `custom-branded` label "no returns" (matching the refund policy) so Google stops showing "30-day returns" | Needs account access |
| Merchant Center | Diagnostics: image warnings, duplicate listings, free listings eligibility | Needs account access |
| Search Console | URL Inspection on `/product/yelp-review-stand` → Request indexing (after deploy and SQL) | Needs account access |
| Search Console | Performance: compare "yelp review stand", "yelp nfc stand", "yelp qr code stand", "custom yelp stand", "google review stand", "nfc review stand", "custom nfc review stand" and "qr code review stand" over 7, 28 and 90 days, by device and country | Needs account access |
| Search Console | Resubmit `https://taprater.com/sitemap.xml` after deploy | Needs account access |
| Rich Results Test | Test `/product/yelp-review-stand` after deploy | Pending deploy |
| PageSpeed Insights | Test the Yelp and Google product pages on mobile | Done 4 Dec: 97–100 on mobile, see section 9 |

Do not record any of these as done, or Google's index as updated, until it has been checked in the account itself.

## 6. Definition of done

| Item | Status |
|---|---|
| Every active product audited | Done |
| Yelp keyword in title and H1 | Done (SQL applied 4 Dec) |
| Images checked by eye | Done |
| Image signals consistent | Done |
| Feed IDs unique | Done |
| Structured data checked | Done |
| Redirects one hop | Done |
| Database remains the source of truth | Done |
| Live audit command | Done |
| Tests and build pass | Done |
| Deployment | Done: `a5a60a7a` (commit `a6b5c495`) |
| Google account actions | Done except archiving 2 retired Merchant Center items (section 8) |

## 7. Commands

```
npm run audit:seo                      # local SEO regression tests
npm run audit:seo:production           # read-only live audit; exit 1 = site problem, exit 2 = site unreachable
node scripts/audit-seo.mjs <base> --json report.json
```

## 8. Follow-up, 4 December 2026 (after deploy)

### Deployed
- Worker version `a5a60a7a` (commit `a6b5c495`): every fix above plus the shop-menu thumbnail fix. The post-deploy audit passed on all 52 products.
- Yelp SQL applied on `tap-rater-production-20261104`. The original row is kept in `products_backup_20261204`. Live: title "Custom Yelp Review Stand – NFC & QR Code | Tap Rater", H1 "Custom Yelp Review Stand with NFC & QR".

### Merchant Center (account 5872950011)
- **Return policy:** the `custom-branded` exception (54 feed products) already accepted defective items only. The default "Standard for United States" policy allowed any return within 30 days; it is now "defective products only" with exchanges, matching the refund policy. That default covered 4 crawled products and can surface as the store's returns annotation, the likely source of "30-day returns".
- **Duplicate products:** Google's website crawl had added 4 products from retired URLs (`lawyers-review-stand`, `trulia-review-stand`, `homeadvisor-review-stand`, `caredash-review-stand`). All four redirect, none is linked from any page or the sitemap. "Hide all automatically found products" was applied; the feed remains the only source shown.
- **Feed fetched manually:** the Yelp item now shows the new title and the Yelp photo.
- **Not done:** `BAS_bas-brd` (Book Appointment Stand) and `VMS_vms-brd` (View Menu Stand) are no longer in the feed but Merchant Center still lists them (last updated 13 hours before the fetch). Archive both under Products, or wait for them to expire.

### Search Console (sc-domain:taprater.com)
- Indexing requested for `/product/yelp-review-stand`; sitemap resubmitted (95 URLs).
- Rich Results Test on the Yelp page: Product snippets, Merchant listings and Breadcrumbs all valid. The only notes are the optional `aggregateRating` and `review`, which stay empty until real reviews exist.
- **Ranking data (90 days):** "yelp review stand" had 32 impressions and 3 clicks. Average position was about 5 from late September through October and about 8 in November: a small slide on roughly one search a day, too little data to attribute to a cause. The Yelp page had 161 impressions in total. The larger opportunity is the Google stand page: "google review stand" sits at about position 35 (195 impressions, 3 clicks).

### Sitewide audit
A crawl of all 95 sitemap URLs (52 products, 6 categories, shop, 10 business pages, guides and policies) found no broken internal links, no duplicate titles or descriptions, one H1 per page, and self-referencing canonicals. Fixed in code:
- Shop, category and business index pages now carry `CollectionPage`/`ItemList` structured data listing what they show; shop and business index gained breadcrumbs.
- Business index H1 "Your business. Their next step." → "Shop NFC stands by business."; automotive H1 now matches its search title "NFC Review & Social Stands for Car Dealerships", which was also shortened from 69 to 58 characters with " | Tap Rater".
- Five meta descriptions over 160 characters shortened (automotive, healthcare-dental, legal, retail, Google review stand for salons).
- Product gallery thumbnails now carry each photo's alt text, so gallery photos 2–7 are described to Google Images.
- `npm run audit:seo:production` now also checks every non-product sitemap page (canonical, robots, title and description length, single H1, valid JSON-LD, breadcrumbs, ItemList on listing pages) and duplicate titles and descriptions across the site.

### Recommendations not done
- **Product page uniqueness:** done in section 9 (platform copy in code, then the database rewrite of descriptions and FAQs).
- **Thin pages:** done in section 9.
- **Admin save-time validation** (brief phase 8): done in section 9. The Etsy/eBay titles remain open.

## 9. Follow-up, 4 December 2026 (afternoon)

### Google Review Stand ranking (`c809124e`, Worker `cae02c37`)
- Search Console, 90 days: `/product/google-review-stand` averaged position 32.4 (628 impressions, 5 clicks); "google review stand" 34.7, "custom google review stand" 7.8. The top results are Amazon, Etsy and Shopify stores, most with star ratings; this page has no reviews yet.
- SEO title now leads with the searched phrase: "Google Review Stand with NFC & QR | Custom Logo" (was "Custom Google Review Stand | Printed in USA"), with a matching description. Applied by `scripts/content/2026-12-04-google-stand-title.sql`; the original row is in `products_backup_20261204_google`.
- Product page: a short "NFC tap and QR code" section for the NFC and QR code searches. Calls to action on the guides now say "Google review stand".
- New guides: `/google-review-stand-for/auto-repair-shops`, `/hotels`, `/retail-stores`, linked from the product page, guides index, matching business pages and sitemap. Indexing requested for these and the product page.
- Not in our control: real customer reviews (the stars appear automatically once approved reviews exist) and links from other sites.

### Admin save checks (brief phase 8, `f59e706e`, Worker `f36912a7`)
`src/lib/product-integrity.ts` runs before every admin product save and CSV import. It refuses another product's photo (by product slug or platform stand folder), a main photo already used by another product, invalid image URLs, duplicate SKUs (and so duplicate Merchant IDs), and a platform that does not match the slug. Public products also need alt text on every photo, an SEO title, and the platform name in the title and SEO title. Shared lifestyle photos pass. If the catalog cannot be read, the save is refused.

A read-only check of production before choosing the rules found every live product passes. One retired, hidden product fails: `book-appointment-stand` has the View Menu Stand's front template (`/api/media/product/products/view-menu-stand/branded_front_template/…`) in its gallery. Saving it will now show that error until the image is replaced.

### Thin pages
Contact, Bulk orders, How it works, Multi-Link many locations and Multi-Link demo each gained a short factual section with links to the next step. Copy uses only facts already stated elsewhere on the site.

### PageSpeed Insights (mobile, lab data)

| Page | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| `/` | 98 | 100 | 100 | 100 | 2.4 s | 10 ms | 0 |
| `/shop` | 97 | 100 | 100 | 100 | 2.6 s | 40 ms | 0 |
| `/category/reviews` | 98 | 100 | 100 | 100 | 2.0 s | 30 ms | 0 |
| `/product/google-review-stand` | 99 | 100 | 100 | 100 | 1.8 s | 50 ms | 0 |
| `/product/yelp-review-stand` | 100 | 100 | 100 | 100 | 1.7 s | 20 ms | 0 |
| `/business/restaurant-food` | 97 | 100 | 100 | 100 | 2.2 s | 0 ms | 0 |

Google has no real-user (field) data for the site yet, because traffic is below its threshold. The remaining suggestions are small: Next.js CSS files block rendering for about 0.4 s on a simulated slow phone, and image savings are 6–49 KiB per page. No code change was made for them; inlining CSS would change the build setup for little gain.

### Product description and FAQ rewrite (database, `483b4f70`)
- Every product page except the Google stand shared two description paragraphs (stand size and how it works; setup and shipping) and the FAQ "Can I use several stands at one location?".
- On 51 products, the two paragraphs are now one closing paragraph: a sentence about that platform's page, then one short line of facts (6.5 × 4.25 inch acrylic, printed in the USA, free U.S. shipping, no subscription). Each product's own paragraphs are unchanged.
- On 50 products, the shared FAQ is replaced by a platform-specific question. Yelp's FAQs are unchanged, and its new sentence does not ask for reviews.
- Applied in Neon on `tap-rater-production-20261104` by `scripts/content/2026-12-04-product-copy.sql`, generated by `2026-12-04-product-copy.mjs` and checked by `tests/unit/product-copy-rewrite.test.ts`. Each update ran only if the row still had the template text. The original 51 rows are in `products_backup_20261204_copy`; the undo statement is in the SQL file header. Prices, titles, images, SKUs and options were not touched.
- Checked in the database: 51 descriptions and 50 FAQ sets changed, FAQ counts unchanged, no template text left.
- Live (after the 60-second catalog cache refresh): all 51 pages show the new copy. The average share of a page's 5-word phrases also found on another product page fell from 43.2% to 19.9%.
- `npm run audit:seo:production` afterwards: 52 products, 46 other pages and 52 feed items pass.
- Second pass: "What does the X review stand do?" was on 34 products, with the same answer apart from the platform name. Each one is now a platform-specific question and answer in the same position. Applied by `scripts/content/2026-12-04-product-faq-rewrite.sql`, generated by `2026-12-04-product-faq-rewrite.mjs` and checked by `tests/unit/product-faq-rewrite.test.ts`. The original FAQs are in `products_backup_20261204_faq`, and the undo statement is in the SQL file header. Checked in the database: all 34 rows changed exactly one FAQ, and FAQ counts are unchanged. Live: no FAQ question now repeats across products, and the shared-phrase share fell further, to 12.0%.
- Third pass: 14 products each had two FAQs asking the same thing (for example CARFAX's two vehicle-history questions and BBB's two accreditation questions). The weaker one of each pair is removed. The FAQ that covers it stays, the other FAQs keep their order, and every product keeps at least three FAQs. Applied by `scripts/content/2026-12-04-product-faq-dedupe.sql`, generated by `2026-12-04-product-faq-dedupe.mjs` and checked by `tests/unit/product-faq-dedupe.test.ts`. The original FAQs are in `products_backup_20261204_faq_dedupe`, and the undo statement is in the SQL file header. Checked in the database and live: all 14 products lost exactly that one FAQ. Angi's "several service teams" FAQ was kept, because it adds advice its partner lacks (one link per branch).
- The Neon SQL editor splits statements on every semicolon, including inside quoted text. The test therefore checks that each statement contains only its final semicolon.

### Still open
- **Owner:** archive `BAS_bas-brd` and `VMS_vms-brd` in Merchant Center (or let them expire). Update the Etsy and eBay titles. Decide on the Yelp stand artwork ("TAP OR SCAN TO REVIEW US ON YELP").
- **Images:** all 52 main images are the same stand photo with only the logo changed (hypothesis H1). Only distinct photos per platform would remove that.
- **Off-site:** real customer reviews (stars appear once approved reviews exist) and links from other sites.
- **Measure:** compare Search Console data for "yelp review stand" and "google review stand" between 18 December 2026 and 1 January 2027.
