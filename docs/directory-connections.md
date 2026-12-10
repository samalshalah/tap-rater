# Directory connections: all 73, one by one

Checked 2026-12-08 against each directory's own help pages where they exist, otherwise listing-company guides (Yext, Uberall, BrightLocal, Synup). "Provider" means Yext, Uberall or a similar listings company that has its own deal with the directory.

## Summary

| Group | Count | What Tap Rater can do |
|---|---|---|
| A. Already connected through Google | 3 | Nothing more needed |
| B. Direct connection we can build (after approval) | 5 | Build the connection once Meta / Apple approve access |
| C. Contracted partners only | 5 | Not reachable for us without a business deal |
| D. Free listing the owner claims by hand | 29 | Link straight to each claim page, give the steps, track the result |
| E. Only through a listings provider | 21 | Needs a provider (Yext, Uberall); no owner sign-up exists |
| F. Not a real listing for US local businesses | 10 | Remove from the checklist |

## One by one

| # | Directory | Group | How a business gets listed | API / connection |
|---|---|---|---|---|
| 1 | 8coupons | E | Deals aggregator fed by Yext | No public API |
| 2 | Amazon Alexa | E | No direct sign-up; Alexa uses Yext and Yelp data | No public API |
| 3 | American Express | D | Shop Small Map: opt in from the Amex merchant account (Amex-accepting merchants only) | No API |
| 4 | Apple Maps | B | Free: Apple Business (formerly Apple Business Connect) | Partner API, Apple approves access |
| 5 | AroundMe | E | Fed by Yext | No public API |
| 6 | BBB | D | Free profile form at bbb.org (BBB may call to verify) | Developer API is approval-only and not for creating listings |
| 7 | Bing Places | D | Free: Bing Places (can import a Google profile) | Partner API only for agencies managing 10,000+ listings (per Whitespark, checked 2026-12-10) |
| 8 | Brave | F | No business submission; Brave builds its own index | Read-only search API |
| 9 | Brownbook.net | D | Free add / claim on the site | No API |
| 10 | ChamberofCommerce.com | D | Free basic listing (paid upgrades) | No API |
| 11 | CitySquares | D | Free listing (steps not confirmed) | No API |
| 12 | Cylex | D | Free: search, then "Add company" on cylex.us.com | No API |
| 13 | DexKnows | D | Part of YP / Thryv: claim once on YP.com | No API |
| 14 | Dola | E | AI calendar assistant fed by Yext | No public API |
| 15 | DoorDash | C | Merchant sign-up with DoorDash | Store hours API for ordering-system partners |
| 16 | Dun & Bradstreet | D | Free: D-U-N-S Manager, owner or officer verification | No API for owners |
| 17 | eLocal | E | Fed by Yext (CityGrid) | No public API |
| 18 | EZlocal | D | Free claim on the site | No API |
| 19 | Facebook | B | Facebook Page | Pages API (`pages_manage_metadata`), Meta app review. Connection built (docs/facebook-pages.md); waits on Meta review |
| 20 | Find Open | E | Cylex-related site; no owner page found | No API |
| 21 | Firmania | E | Cylex-related site; no owner page found | No API |
| 22 | Foursquare | C | Owner claim needs Foursquare approval | Merchant API for approved managers; syndicator program for listing companies |
| 23 | Gemini | A | Uses Google data | Covered by the Google connection |
| 24 | GoLocal247 | D | Free: "Get Listed Today", moderated within about 24 hours (the site did not load in a 2026-12-08 check) | No API |
| 25 | Google Business Profile | A | Connected | Google Business Profile API (in use) |
| 26 | HERE | D | Free: HERE Map Creator or "Suggest an edit" in HERE WeGo | No owner API; providers send files |
| 27 | Hotfrog | D | Free claim (decline the paid upgrade) | No API |
| 28 | Hours.com | E | Fed by Yext | No public API |
| 29 | iBegin | D | Free add with phone verification (old source) | No API |
| 30 | iGlobal | E | Fed by Yext, Uberall, Synup | No public API |
| 31 | Instagram | B | Linked to the Facebook Page | Meta's docs show no API to change profile website, phone or hours (checked 2026-12-10); owner edits them in the Instagram app |
| 32 | Instacart | C | Retailer partners only | Store hours sync through Yext; partner API by review |
| 33 | Mapbox | D | Free: suggest a missing place in Mapbox's Contribute app; data mostly from Foursquare | No owner API |
| 34 | MapQuest | D | Free: "Own this business?" claim on the listing | No API |
| 35 | Mapstr | E | Fed by Yext | No public API |
| 36 | MerchantCircle | D | Free plan sign-up | No API |
| 37 | Meta Places Graph | B | Comes from the Facebook Page | Through Meta's API with Facebook |
| 38 | Money Mailer | E | Mail-coupon company; listings through Yext | No public API |
| 39 | My Local Services | D | Free add (UK-focused site) | No API |
| 40 | n49 | D | Free claim (Canada-focused site) | No API |
| 41 | Navmii | E | Navigation app fed by Yext | No public API |
| 42 | Nextdoor | D | Free business page claim (up to 10 per account) | No public API found |
| 43 | OpenAI | F | No submission; ChatGPT reads the web, Bing and Yelp | None |
| 44 | Opendi | D | Free add, moderated; no claiming of existing listings | No API |
| 45 | Pitney Bowes | F | Data company (Precisely POI data), no business sign-up | None |
| 46 | Postmates | C | Part of Uber Eats | Uber Eats partner API |
| 47 | Property Capsule | F | Commercial real estate software | None |
| 48 | SafeGraph | F | Data company, no business sign-up | None |
| 49 | ShowMeLocal | D | Free basic listing | No API |
| 50 | Siri | B | Uses Apple Maps | Covered by an Apple connection |
| 51 | Snapchat | D | Suggest a place in Snap Map; place data mostly from Foursquare | No owner API |
| 52 | Soleo | E | Fed by Yext | No public API |
| 53 | SpaLocal | E | Spa niche site; no owner page found | No API |
| 54 | Superpages | D | Part of YP / Thryv: claim once on YP.com | No API |
| 55 | tellows | F | Rates phone numbers (spam calls) | None |
| 56 | TikTok | E | Place data from Foursquare and listing providers | No owner API |
| 57 | TomTom | D | Free: TomTom MapShare report (slow review) | Providers send a file about every 30 days |
| 58 | TripAdvisor | D | Free owner account on TripAdvisor | API mainly for hotels and rentals |
| 59 | Tupalo | E | Fed by Yext | No public API |
| 60 | Uber | E | Fed by Yext | No public API |
| 61 | Uber Eats | C | Merchant sign-up with Uber Eats | Store and hours APIs need Uber's written approval |
| 62 | Uber Freight | F | Trucking freight, not a directory | None |
| 63 | USCity.net | E | Fed by Yext | No public API |
| 64 | Waze | A | Uses Google data (Waze Map Editor for edits) | Covered by the Google connection |
| 65 | Where To? | E | Navigation app fed by Yext | No public API |
| 66 | wogibtswas.de | F | German site | None |
| 67 | Yahoo! | D | Free basic listing; claim link has gone through Yext | No API |
| 68 | Yandex | F | Russian maps (Yandex Business) | Partner program for chains |
| 69 | Yango | F | Yandex brand | None |
| 70 | YellowPagesDirectory | E | No owner page found | No API |
| 71 | Yelp | D | Free claim at Yelp for Business | Data Ingestion API for contracted partners only |
| 72 | YP.com | D | Free claim through Thryv (expect sales calls) | No API |
| 73 | ZipLocalOnline | E | No owner page found | No API |

## Order of work

1. Group D (29): put each directory's claim page and short steps in its Details, so the customer claims it and records the result. Free, no approvals.
2. Group F (10): remove from the checklist.
3. Group E (21): mark "Needs a listings provider" until a provider is chosen.
4. Group B: Apple Business partner access (application by the owner), then Facebook + Instagram through Meta app review. Bing moved to group D on 2026-12-10.
5. Group C: only through a provider or a business deal.

## Sources

- Meta Pages API: https://developers.facebook.com/docs/pages-api/manage-pages
- Apple Business partner API: https://support.apple.com/guide/business/abcb4226f877/web
- Bing Places overview: https://learn.microsoft.com/en-us/answers/questions/5672165/bing-places-for-business-overview
- Bing trusted partner threshold: https://whitespark.ca/guides/the-ultimate-guide-to-your-bing-places-listing/
- Yelp Data Ingestion API: https://yelp-developers.readme.io/docs/data-ingestion-api
- Foursquare terms (Merchant API): https://developer.foursquare.com/reference/additional-terms
- DoorDash store management: https://developer.doordash.com/docs/marketplace/retail/store_management/overview
- Uber Eats getting started: https://developer.uber.com/docs/eats/guides/getting-started
- Instacart store hours sync (Yext): https://www.yext.com/integrations/instacart-store-hours-sync
- HERE add or edit a business: https://help.here.com/en/support/solutions/articles/24000068345-i-would-like-to-add-or-edit-my-business-info-on-wego-maps-how-can-i-do-that-
- Uberall TomTom: https://uberall.com/en-us/directories/tomtom
- MapQuest report an error: https://help.mapquest.com/hc/en-us/articles/46733162376845-Report-an-Error-on-a-Business-Listing
- Mapbox data issues: https://docs.mapbox.com/help/dive-deeper/reporting-data-issues/
- BBB get listed: https://www.bbb.org/get-listed/business
- D-U-N-S Manager: https://www.dnb.com/duns/duns-manager.html
- Nextdoor business page: https://business.nextdoor.com/en-us/getting-started/business-page
- Amex Shop Small Map FAQ: https://www.americanexpress.com/us/merchant/map-faqs.html
- Yext Alexa: https://www.yext.com/integrations/publishers/amazon-alexa
- ChatGPT local sources (BrightLocal): https://www.brightlocal.com/learn/local-seo/uncovering-chatgpt-search-sources/
- Yandex chains: https://yandex.com/support/business-priority/en/branches/branches-xml
