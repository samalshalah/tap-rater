// Second product FAQ rewrite, 4 December 2026 (owner-requested).
// Replaces the template FAQ "What does the <platform> review stand do?" on 34 products. Its answer was the
// same on every product with only the name changed. The new FAQ keeps the same position in the list.
// Run: node scripts/content/2026-12-04-product-faq-rewrite.mjs  → writes the .sql file beside it.
import { writeFileSync } from "node:fs";

export const BACKUP_TABLE = "products_backup_20261204_faq";
export const TEMPLATE_ANSWER_START = "It opens one ";

/** name: the platform name used in the old question "What does the <name> review stand do?". */
export const faqRewrite = {
  "thumbtack-review-stand": { name: "Thumbtack", question: "Can people who see the stand contact us through Thumbtack?", answer: "Yes. The stand opens your Thumbtack profile, where visitors can see your services and reviews and message you or request a quote through Thumbtack. Opening the page does not send a request by itself." },
  "apartments-review-stand": { name: "Apartments.com", question: "Does the Apartments.com stand show current availability?", answer: "It opens your Apartments.com listing, which shows floor plans and available units as you keep them updated there. The stand itself carries no availability, so nothing needs reprinting when units change." },
  "martindale-review-stand": { name: "Martindale", question: "Which Martindale-Hubbell page should the stand open?", answer: "Choose the profile page your clients are most likely to recognize, usually your Martindale.com attorney or firm page. Test it on a phone before ordering, since that is how clients will see it." },
  "tripadvisor-review-stand": { name: "Tripadvisor", question: "What should we check on our Tripadvisor listing before ordering?", answer: "Make sure the name, address, hours and photos are current, and that the link opens the public listing rather than the Tripadvisor management center. Guests see that page first when they tap or scan." },
  "zocdoc-review-stand": { name: "Zocdoc", question: "Does the Zocdoc stand replace our patient check-in?", answer: "No. It opens your Zocdoc profile only. Patients still check in the way your office normally handles it, and the stand holds no patient information." },
  "ubereats-review-stand": { name: "Uber Eats", question: "Can customers order pickup from the Uber Eats page the stand opens?", answer: "If your store offers pickup on Uber Eats, yes. Customers waiting at the counter can browse your Uber Eats menu and choose delivery or pickup for their next order." },
  "vitals-review-stand": { name: "Vitals", question: "Does the Vitals stand show a doctor's credentials?", answer: "The stand shows your logo and business name only. Education, specialties and ratings appear on the Vitals profile it opens, exactly as Vitals displays them." },
  "porch-review-stand": { name: "Porch", question: "What will homeowners see on our Porch profile?", answer: "Your services, service area, photos and reviews, as Porch shows them. Update the profile on Porch whenever your services change, and the stand will open the updated page." },
  "vrbo-review-stand": { name: "Vrbo", question: "Do guests need the Vrbo app to open the stand's link?", answer: "No. The link opens in the Vrbo app if it is installed, or in the phone's browser otherwise. Guests can view your property page either way." },
  "findlaw-review-stand": { name: "FindLaw", question: "Will a FindLaw stand bring in new clients by itself?", answer: "No stand can promise that. It makes your FindLaw profile easy to open for people already in your office, who may pass it on to someone who needs a lawyer." },
  "opencare-review-stand": { name: "Opencare", question: "Can patients see our dentists' profiles through the Opencare stand?", answer: "Yes. The stand opens your practice's Opencare page, which lists your dentists, services and reviews as Opencare shows them. Keep that page current in Opencare." },
  "booksy-review-stand": { name: "Booksy", question: "Does the Booksy stand need changing when our prices change?", answer: "No. Prices and services live on your Booksy page, not on the stand. Change them in Booksy and the stand keeps opening the updated page." },
  "dealerrater-review-stand": { name: "DealerRater", question: "Where do DealerRater reviews appear?", answer: "On your DealerRater page, and on your dealer page on Cars.com, which owns DealerRater. One stand linked to DealerRater supports both." },
  "vagaro-review-stand": { name: "Vagaro", question: "Can clients buy packages or gift cards through the Vagaro page?", answer: "If you sell them on Vagaro, clients can find them on your business page after they tap or scan. The stand only opens the page, and payments happen in Vagaro." },
  "cargurus-review-stand": { name: "CarGurus", question: "Can the CarGurus stand open our inventory as well as reviews?", answer: "Yes. Your CarGurus dealer page includes your listings and your dealership reviews, so one link covers both. Choose the dealership page, not a single car that will sell." },
  "fresha-review-stand": { name: "Fresha", question: "Does the Fresha stand suit a mobile or home-based business?", answer: "Yes. It opens your Fresha page wherever the stand is, so you can bring it to client homes or events. Keep it with your kit rather than leaving it behind." },
  "avvo-review-stand": { name: "Avvo", question: "Does an Avvo stand display my Avvo rating?", answer: "Not on the acrylic. The stand shows your logo and business name, and your rating, where Avvo shows one, appears on the profile it opens, so it stays current." },
  "carfax-review-stand": { name: "CARFAX", question: "What do drivers see on our CARFAX page?", answer: "Your dealership or service shop details and reviews, as CARFAX shows them. The stand does not show any vehicle records or history reports." },
  "realtor-review-stand": { name: "Realtor.com", question: "Can a Realtor.com stand go on a yard sign?", answer: "No. It is a tabletop stand for indoor desks and tables. Use it at your office, on an open house sign-in table, or at a closing." },
  "hotels-review-stand": { name: "Hotels.com", question: "Can guests book their next stay from the Hotels.com page?", answer: "Yes. The stand opens your property page on Hotels.com, where guests can check dates and book. Guests who prefer to book direct can still ask your front desk." },
  "zillow-review-stand": { name: "Zillow", question: "Can buyers save my Zillow listings from the stand?", answer: "Yes. The stand opens your Zillow profile, where buyers can browse your active listings and save homes to their Zillow account." },
  "styleseat-review-stand": { name: "StyleSeat", question: "Does the StyleSeat stand handle deposits or payments?", answer: "No. The stand only opens your StyleSeat profile. Deposits, cancellation rules and payments are set and handled in StyleSeat." },
  "edmunds-review-stand": { name: "Edmunds", question: "What do customers see on our Edmunds dealer page?", answer: "Your dealership details, inventory and reviews, as Edmunds shows them. Check that page on a phone after any change to your dealership's name or address." },
  "bbb-review-stand": { name: "BBB", question: "Should we answer reviews on our BBB profile?", answer: "Yes. Customers who open your BBB profile from the stand can read your replies to reviews and complaints. Short, factual replies show how you handle problems." },
  "agoda-review-stand": { name: "Agoda", question: "Does the Agoda stand work for guests from other countries?", answer: "Yes. Agoda is used by travelers in many countries and shows pages in many languages. The stand opens the same link for every guest." },
  "angi-review-stand": { name: "Angi", question: "Can the Angi stand link to one service we offer?", answer: "It opens one link. Your Angi business profile covers all your services, so it is usually the best choice. A single service page suits a stand used only for that service." },
  "houzz-review-stand": { name: "Houzz", question: "Can visitors save our Houzz project photos?", answer: "Yes. Houzz lets people save photos to their own ideabooks with a Houzz account. That helps clients share your work with family before they decide." },
  "nextdoor-review-stand": { name: "Nextdoor", question: "Can neighbors follow our updates on Nextdoor?", answer: "Nextdoor business pages can share posts with nearby neighbors. The stand helps customers in your shop find the page so they see those posts later." },
  "homes-review-stand": { name: "Homes.com", question: "Does the Homes.com stand need replacing if I change brokerages?", answer: "Only if your Homes.com profile link changes. If the link stays the same, the stand keeps opening your current profile. Check the link after any move." },
  "healthgrades-review-stand": { name: "Healthgrades", question: "Does the Healthgrades stand hold any patient information?", answer: "No. It holds only a link to the provider's public Healthgrades profile. Nothing about the patient is stored on the stand." },
  "autotrader-review-stand": { name: "Autotrader", question: "Does the Autotrader stand show our current inventory?", answer: "It opens your Autotrader dealer page, which shows the cars you list there. Inventory changes on Autotrader appear on that page without any change to the stand." },
  "cars-review-stand": { name: "Cars.com", question: "Can the Cars.com stand go in the service lane?", answer: "Yes. Service customers can open your Cars.com page from the waiting area and read about your dealership, including service reviews where Cars.com shows them." },
  "airbnb-review-stand": { name: "Airbnb", question: "Can the Airbnb stand show our house rules or check-in steps?", answer: "No. It opens your public Airbnb listing. Guests find house rules and check-in details in their Airbnb trip, or you can link a separate stand to your own guest guide." },
  "ratemds-review-stand": { name: "RateMDs", question: "Do patients need a RateMDs account to read ratings?", answer: "No. RateMDs ratings are public, so patients can read them without signing in. Writing a rating follows RateMDs' own rules." }
};

export const oldQuestion = (name) => `What does the ${name} review stand do?`;
const q = (value) => `'${value.replace(/'/g, "''")}'`;

export function buildSql() {
  const slugs = Object.keys(faqRewrite);
  const lines = [
    "-- Owner-requested product FAQ rewrite for taprater.com, 2026-12-04 (second pass).",
    "-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22).",
    "-- Content only: one FAQ per product in product_faqs, kept in the same position. Nothing else changes.",
    "-- Each update only applies if the row still has the template FAQ it replaces.",
    `-- Undo: UPDATE products p SET product_faqs = b.product_faqs, updated_at = now() FROM ${BACKUP_TABLE} b WHERE p.slug = b.slug`,
    `CREATE TABLE IF NOT EXISTS ${BACKUP_TABLE} AS SELECT slug, product_faqs, updated_at FROM products WHERE slug IN (${slugs.map(q).join(", ")});`
  ];
  for (const [slug, copy] of Object.entries(faqRewrite)) {
    const old = q(oldQuestion(copy.name));
    const next = `jsonb_build_object('question', ${q(copy.question)}, 'answer', ${q(copy.answer)})`;
    lines.push(`UPDATE products SET product_faqs = (SELECT jsonb_agg(CASE WHEN t.f->>'question' = ${old} THEN ${next} ELSE t.f END ORDER BY t.n) FROM jsonb_array_elements(product_faqs) WITH ORDINALITY AS t(f, n)), updated_at = now() WHERE slug = ${q(slug)} AND jsonb_typeof(product_faqs) = 'array' AND product_faqs @> ${q(JSON.stringify([{ question: oldQuestion(copy.name) }]))}::jsonb;`);
  }
  lines.push(`SELECT count(*) FILTER (WHERE p.product_faqs <> b.product_faqs) AS faqs_changed, count(*) FILTER (WHERE jsonb_array_length(p.product_faqs) = jsonb_array_length(b.product_faqs)) AS same_count, count(*) AS rows FROM products p JOIN ${BACKUP_TABLE} b USING (slug);`);
  return lines.join("\n") + "\n";
}

if (process.argv[1]?.endsWith("2026-12-04-product-faq-rewrite.mjs")) {
  writeFileSync(new URL("./2026-12-04-product-faq-rewrite.sql", import.meta.url), buildSql());
  console.log(`Wrote SQL for ${Object.keys(faqRewrite).length} products.`);
}
