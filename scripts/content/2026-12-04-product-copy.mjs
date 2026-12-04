// Product description and FAQ rewrite, 4 December 2026 (owner-requested).
// Replaces only the two template paragraphs shared by every description and the template FAQ
// "Can I use several stands at one location?". Each product's own paragraphs and FAQs stay as stored.
// Run: node scripts/content/2026-12-04-product-copy.mjs  → writes the .sql file beside it.
import { writeFileSync } from "node:fs";

export const SPEC_PARAGRAPH = "The 6.5 × 4.25 inch acrylic stand displays your logo, business name, and printed QR code. Customers can tap a compatible phone or scan with their camera. Both open the destination you approve.";
export const SETUP_PARAGRAPH = "Send your logo and link during setup and review your artwork before payment. Your stand arrives ready to use, with free U.S. shipping and no subscription.";
export const TEMPLATE_FAQ = "Can I use several stands at one location?";
export const BACKUP_TABLE = "products_backup_20261204_copy";

const facts = "The 6.5 × 4.25 inch acrylic stand is printed in the USA with your logo, ships free in the U.S., and needs no subscription.";

/** close: a platform-specific sentence that ends the description. faq: replaces the template FAQ. */
export const productCopy = {
  "yelp-review-stand": {
    close: "Visitors who open your Yelp page see your photos, hours, menu or services and what other customers have shared, which helps them decide before they visit."
  },
  "facebook-review-stand": {
    close: "Visitors land on your Facebook Page, where they can read recommendations, check your posts and hours, and recommend you if they choose.",
    faq: { question: "Do customers need a Facebook account to recommend my business?", answer: "Yes. Recommending a Page requires a Facebook account, and recommendations are public. Customers without an account can still view your Page and its recommendations." }
  },
  "tripadvisor-review-stand": {
    close: "Visitors open your Tripadvisor listing, where travelers compare traveler reviews, photos and rankings before they book or visit.",
    faq: { question: "Is it allowed to invite every guest to review us on Tripadvisor?", answer: "Tripadvisor allows businesses to invite reviews from all guests. Do not offer incentives, write reviews for guests, or invite only guests you expect to be happy." }
  },
  "airbnb-review-stand": {
    close: "Guests open your Airbnb listing, where they can save it to a wishlist for a future trip or share it with friends planning a stay nearby.",
    faq: { question: "When can Airbnb guests leave a review?", answer: "Airbnb invites guests to review after checkout, and reviews must be written within 14 days. The stand reminds guests where your listing is. The review itself happens in Airbnb." }
  },
  "vrbo-review-stand": {
    close: "Guests open your Vrbo property page, so returning families can find the same home again and check its availability for next season.",
    faq: { question: "Can a stand help with repeat bookings on Vrbo?", answer: "It can make your property easy to find again. Guests who open the page can save it and check dates for a future trip. Bookings and reviews still happen through Vrbo." }
  },
  "agoda-review-stand": {
    close: "Guests open your property page on Agoda, which shows ratings broken down by things like cleanliness, location and staff.",
    faq: { question: "Which guests can review us on Agoda?", answer: "Agoda reviews come from guests who booked through Agoda and completed their stay. Guests who booked elsewhere can still view your page but are not invited to review there." }
  },
  "hotels-review-stand": {
    close: "Guests open your Hotels.com property page, where travelers see verified guest ratings, photos and amenities before booking.",
    faq: { question: "Why link to Hotels.com instead of our own website?", answer: "Choose Hotels.com if many guests book through it and its reviews matter to you. If most guests book direct, a stand linked to your own booking page may be more useful." }
  },
  "zillow-review-stand": {
    close: "Clients open your Zillow profile, where buyers and sellers see your reviews, recent sales and active listings in one place.",
    faq: { question: "Can a team use one Zillow stand?", answer: "Yes, if the team has a shared Zillow team profile. Individual agents who want reviews on their own profile should each use a stand linked to that agent's page." }
  },
  "realtor-review-stand": {
    close: "Clients open your Realtor.com agent profile with your ratings, recommendations, sales history and current listings.",
    faq: { question: "Is Realtor.com the same as being a REALTOR®?", answer: "No. Realtor.com is a listings website. The stand simply opens your agent profile there. It does not relate to membership in the National Association of REALTORS®." }
  },
  "homes-review-stand": {
    close: "Visitors open your Homes.com agent page, so buyers who met you at a showing can see your other listings and how to reach you.",
    faq: { question: "Can I use a Homes.com stand at open houses?", answer: "Yes. Place it beside the sign-in sheet so visitors can open your agent page and browse your other listings. Remove it when you leave so it is not left at the property." }
  },
  "apartments-review-stand": {
    close: "Residents and prospective renters open your community's Apartments.com page with floor plans, amenities and resident reviews.",
    faq: { question: "Can prospective renters use the stand during a tour?", answer: "Yes. On a tour, the stand lets visitors save your listing with floor plans and pricing to compare later. Current residents can use the same page to share their experience." }
  },
  "zocdoc-review-stand": {
    close: "Patients open your Zocdoc profile, where they can also book their next appointment and see verified patient reviews.",
    faq: { question: "Can patients book a follow-up from the stand?", answer: "Yes, if your Zocdoc profile accepts online booking. The same profile shows available times, so patients can book their next visit before they leave." }
  },
  "healthgrades-review-stand": {
    close: "Patients open the provider's Healthgrades profile, with background, specialties, insurance details and patient survey results.",
    faq: { question: "Should our front desk mention the stand to every patient?", answer: "If you mention it, use the same short line for everyone, such as 'you can find us on Healthgrades here'. Do not ask only patients who seem satisfied, and never discuss care details." }
  },
  "vitals-review-stand": {
    close: "Patients open the provider's Vitals profile, where others can compare ratings for wait time, bedside manner and staff.",
    faq: { question: "Can one stand serve a practice with several doctors on Vitals?", answer: "A direct stand opens one link. Use a stand per provider, or link to the practice page if Vitals lists one, so patients find the right doctor." }
  },
  "ratemds-review-stand": {
    close: "Patients open the RateMDs profile, where ratings cover staff, punctuality, helpfulness and knowledge.",
    faq: { question: "Is RateMDs used outside the U.S.?", answer: "Yes. RateMDs is widely used in Canada as well as the U.S. Stands ship free within the U.S., so contact us before ordering for a practice elsewhere." }
  },
  "opencare-review-stand": {
    close: "Patients open your practice's Opencare profile, where new patients compare dentists and request appointments.",
    faq: { question: "Is an Opencare stand useful if few patients come through Opencare?", answer: "It works best when a good share of new patients find you through Opencare. If most patients come from Google, a Google review stand may reach more people." }
  },
  "cars-review-stand": {
    close: "Customers open your Cars.com dealer page with your inventory and reviews, including reviews collected through DealerRater.",
    faq: { question: "Do we need both a Cars.com and a DealerRater stand?", answer: "Usually not. Cars.com owns DealerRater and shows DealerRater reviews on dealer pages. Pick the site your customers use most, or use one per department." }
  },
  "autotrader-review-stand": {
    close: "Customers open your Autotrader dealer page, where shoppers browse your inventory and read about your dealership.",
    faq: { question: "Can the service department use an Autotrader stand?", answer: "It can, but Autotrader is mostly used by car shoppers. For service customers, a Google or CARFAX stand at the service desk often fits better." }
  },
  "cargurus-review-stand": {
    close: "Customers open your CarGurus dealer page, where shoppers see your inventory, deal ratings and dealership reviews together.",
    faq: { question: "Do dealer reviews affect how shoppers see our cars on CarGurus?", answer: "Shoppers see your dealer rating next to each listing, so reviews shape their first impression. The stand only opens your page. It does not change any rating." }
  },
  "dealerrater-review-stand": {
    close: "Customers open your DealerRater page, where reviews can mention the employees who helped them by name.",
    faq: { question: "Can customers recognize a specific salesperson on DealerRater?", answer: "Yes. DealerRater reviews can name employees, and those mentions appear on employee profiles. Never pay staff or customers for reviews that name them." }
  },
  "edmunds-review-stand": {
    close: "Customers open your dealership's Edmunds page, where shoppers who research car reviews can also read about your sales and service.",
    faq: { question: "Should sales and service share one Edmunds stand?", answer: "They can share a link, but separate stands at the delivery area and the service desk reach customers at the moment each visit ends." }
  },
  "carfax-review-stand": {
    close: "Customers open your CARFAX dealer or service shop page, where drivers check reviews before choosing where to buy or service a car.",
    faq: { question: "Does a CARFAX stand suit independent repair shops?", answer: "Yes, if your shop has a CARFAX service shop page. Drivers looking for maintenance can find shops there, so reviews from service customers help." }
  },
  "angi-review-stand": {
    close: "Homeowners open your Angi business profile with your ratings, services and service area.",
    faq: { question: "How can a field team use an Angi stand?", answer: "Give each crew lead a stand to show at the end of the job, after the customer has checked the work. Keep it in the truck, not left at the customer's home." }
  },
  "thumbtack-review-stand": {
    close: "Clients open your Thumbtack profile, where future customers compare your reviews, prices and photos before requesting a quote.",
    faq: { question: "Can I collect Thumbtack reviews from clients I found elsewhere?", answer: "Thumbtack lets pros ask past clients for reviews from their profile tools. The stand opens your profile, so follow Thumbtack's rules on who can review." }
  },
  "houzz-review-stand": {
    close: "Clients open your Houzz profile with your project photos, reviews and awards, so friends they show it to see your work too.",
    faq: { question: "When should I show a Houzz stand to a client?", answer: "At the final walkthrough or project handover, when the work is finished and the client can judge it. Invite every client the same way." }
  },
  "porch-review-stand": {
    close: "Customers open your Porch profile, where homeowners look up pros for repairs and projects around a move.",
    faq: { question: "Should each crew carry a Porch stand?", answer: "If crews finish jobs on their own, a stand per crew lets them show it at the final check. Keep the link pointed at your business profile, not a single job." }
  },
  "fresha-review-stand": {
    close: "Clients open your Fresha page, where they can rebook, see your services and prices, and read verified reviews.",
    faq: { question: "Can clients rebook from a Fresha stand?", answer: "Yes. Your Fresha page shows your services and available times, so clients can book their next appointment before they leave the salon." }
  },
  "booksy-review-stand": {
    close: "Clients open your Booksy page to book their next cut, view your work and read reviews from other clients.",
    faq: { question: "Who can leave a review on Booksy?", answer: "Booksy reviews come from clients who booked through Booksy. Walk-in clients can still use the stand to find your page and book next time." }
  },
  "vagaro-review-stand": {
    close: "Clients open your Vagaro business page with your services, classes, staff and reviews, and can book again from there.",
    faq: { question: "Can a fitness studio use a Vagaro stand for class bookings?", answer: "Yes. If your classes are listed on Vagaro, members can open your page from the stand and book their next class." }
  },
  "styleseat-review-stand": {
    close: "Clients open your StyleSeat profile with your portfolio, prices and open times, so they can book their next appointment.",
    faq: { question: "Does a StyleSeat stand move with me if I change salons?", answer: "Yes. The stand opens your StyleSeat profile, not the salon's, so it keeps working when you move. Update your profile address if your location changes." }
  },
  "avvo-review-stand": {
    close: "Visitors open your Avvo profile with client reviews, practice areas and, where available, your Avvo rating.",
    faq: { question: "Are client reviews allowed for lawyers?", answer: "Generally yes, but rules on testimonials and soliciting reviews vary by state. Check your state bar's guidance before displaying the stand." }
  },
  "findlaw-review-stand": {
    close: "Visitors open your FindLaw profile, which lists your firm by practice area and location for people searching for a lawyer.",
    faq: { question: "Where should a law firm display a FindLaw stand?", answer: "In reception or the client lounge, away from confidential papers. Follow your state bar's rules on client testimonials and solicitation." }
  },
  "martindale-review-stand": {
    close: "Visitors open your Martindale-Hubbell profile with peer review ratings from other lawyers and client review ratings.",
    faq: { question: "Can clients leave a peer review rating?", answer: "No. Peer review ratings come from other lawyers through Martindale-Hubbell's own process. Clients can leave client reviews, and the stand opens your profile for that." }
  },
  "nextdoor-review-stand": {
    close: "Neighbors open your Nextdoor business page, where they can recommend you and see recommendations from people nearby.",
    faq: { question: "Can people outside our neighborhood recommend us on Nextdoor?", answer: "Nextdoor is built around verified neighbors. Customers from your area are most likely to be able to recommend you there." }
  },
  "bbb-review-stand": {
    close: "Customers open your BBB business profile with customer reviews, ratings and complaint history.",
    faq: { question: "Can we use a BBB stand if we are not BBB accredited?", answer: "Your BBB profile can exist without accreditation, and customers can review it. Do not use BBB logos or say you are accredited unless you are." }
  },
  "ubereats-review-stand": {
    close: "Customers open your Uber Eats store, where they can order delivery or pickup and see your menu and ratings.",
    faq: { question: "Can dine-in customers rate us on Uber Eats?", answer: "Uber Eats ratings come from customers who ordered through the app. The stand helps walk-in customers find your store so they can order delivery or pickup next time." }
  },
  "instagram-follow-stand": {
    close: "Visitors open your Instagram profile, where your latest posts, reels and highlights show what you do best.",
    faq: { question: "What should my Instagram profile show before I place the stand?", answer: "Your business name, a clear profile photo, recent posts and a link in your bio. People decide to follow in seconds, so recent work matters most." }
  },
  "facebook-follow-stand": {
    close: "Visitors open your Facebook Page to see upcoming events, specials and updates, and follow to keep seeing them.",
    faq: { question: "Should I post often before using a follow stand?", answer: "Yes. People follow for something: weekly specials, events or news. A Page with recent posts gives them a reason to follow." }
  },
  "tiktok-follow-stand": {
    close: "Visitors open your TikTok profile with your latest videos, so they can follow before they leave.",
    faq: { question: "Does the TikTok app need to be installed?", answer: "No. The link opens in the TikTok app if installed, or in the phone's browser otherwise. Following requires a TikTok account." }
  },
  "linkedin-follow-stand": {
    close: "Visitors open your LinkedIn company page or profile, where they can follow your updates and see open roles.",
    faq: { question: "Should the stand open my company page or my personal profile?", answer: "Use the company page for offices and booths staffed by a team. Use a personal profile for solo consultants or recruiters who meet people one to one." }
  },
  "youtube-follow-stand": {
    close: "Visitors open your YouTube channel with your videos and playlists, and can subscribe to see new uploads.",
    faq: { question: "Can I link to a specific playlist?", answer: "Yes. A playlist link suits a class or workshop that follows a series. For general use, the channel page lets visitors subscribe and browse everything." }
  },
  "x-follow-stand": {
    close: "Visitors open your X profile with your latest posts, so they can follow for updates as they happen.",
    faq: { question: "Does my X profile need to be public?", answer: "Yes. A protected account hides posts from people who do not follow you, so visitors would see little before deciding to follow." }
  },
  "pinterest-follow-stand": {
    close: "Visitors open your Pinterest profile with your boards, so they can save your ideas and follow for new pins.",
    faq: { question: "Should I make boards for specific customers?", answer: "Boards grouped by style, season or occasion help visitors find ideas quickly. Keep the stand linked to your profile so every board is one tap away." }
  },
  "snapchat-follow-stand": {
    close: "Visitors open your Snapchat profile and can add you in the app to see your Stories.",
    faq: { question: "Do visitors need the Snapchat app?", answer: "Yes. Adding a profile happens in the Snapchat app, so the stand suits places where most customers already use Snapchat." }
  },
  "rate-your-experience-stand": {
    close: "Visitors open the feedback form, survey or review page you choose, and you can change that link later if your feedback tool changes.",
    faq: { question: "Can I use the stand with my own survey tool?", answer: "Yes. Any public link works, including Google Forms, Typeform or SurveyMonkey. Test the form on a phone before printing, since most people will answer on mobile." }
  },
  "follow-us-social-media-stand": {
    close: "Visitors open the social profile or links page you choose, so one stand can promote several networks.",
    faq: { question: "What kind of page works best for several social accounts?", answer: "A simple page with one button per network, such as a link-in-bio page or a page on your website. Put the network you post on most at the top." }
  },
  "menu-and-order-stand": {
    close: "Guests open your menu or ordering page on their phone, so they can browse at their own pace while they wait.",
    faq: { question: "What if my menu changes every season?", answer: "Link the stand to a menu page you can update, not to a PDF file name that changes. The stand then keeps working when the menu does." }
  },
  "connect-with-us-stand": {
    close: "Visitors open your contact page, so they can save your details or reach the right person after they leave.",
    faq: { question: "What should my contact page include?", answer: "Your phone number, email, address and hours, plus who to contact for what. A page with a downloadable contact card makes saving your details easier." }
  },
  "check-our-information-stand": {
    close: "Visitors open your information page for hours, policies or Wi-Fi details, so staff answer fewer repeated questions.",
    faq: { question: "Can I share Wi-Fi details through the stand?", answer: "Yes, on a page you control. Only share a guest network password, never the one for your business systems." }
  },
  "explore-our-services-stand": {
    close: "Visitors open your services page with what you offer and, if you choose, your prices and booking link.",
    faq: { question: "Should my services page show prices?", answer: "Showing prices or starting prices helps customers decide while they wait. If prices vary, a range or a link to request a quote works too." }
  },
  "patient-resources-stand": {
    close: "Patients open your resources page for forms, aftercare instructions or portal login, without asking at the front desk.",
    faq: { question: "Can the stand link to new patient forms?", answer: "Yes, if the forms are on a secure page or form service you already use. The stand only opens the link. It does not store or send patient information." }
  }
};

const q = (value) => `'${value.replace(/'/g, "''")}'`;

export function buildSql() {
  const slugs = Object.keys(productCopy);
  const lines = [
    "-- Owner-requested product description and FAQ rewrite for taprater.com, 2026-12-04.",
    "-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22).",
    "-- Content only: description and product_faqs. No prices, images, titles, SKUs or options.",
    "-- Each update only applies if the row still has the template text it replaces.",
    `-- Undo: UPDATE products p SET description = b.description, product_faqs = b.product_faqs, updated_at = now() FROM ${BACKUP_TABLE} b WHERE p.slug = b.slug;`,
    `CREATE TABLE IF NOT EXISTS ${BACKUP_TABLE} AS SELECT slug, description, product_faqs, updated_at FROM products WHERE slug IN (${slugs.map(q).join(", ")});`
  ];
  for (const [slug, copy] of Object.entries(productCopy)) {
    const closing = `${copy.close} ${facts}`;
    const description = `trim(both E'\\n ' from regexp_replace(replace(replace(description, ${q(SPEC_PARAGRAPH)}, ''), ${q(SETUP_PARAGRAPH)}, ${q(closing)}), E'\\n{3,}', E'\\n\\n', 'g'))`;
    const faqs = copy.faq
      ? `, product_faqs = coalesce((SELECT jsonb_agg(f) FROM jsonb_array_elements(product_faqs) f WHERE f->>'question' <> ${q(TEMPLATE_FAQ)}), '[]'::jsonb) || jsonb_build_array(jsonb_build_object('question', ${q(copy.faq.question)}, 'answer', ${q(copy.faq.answer)}))`
      : "";
    const faqGuard = copy.faq ? ` AND product_faqs @> ${q(JSON.stringify([{ question: TEMPLATE_FAQ }]))}::jsonb` : "";
    lines.push(`UPDATE products SET description = ${description}${faqs}, updated_at = now() WHERE slug = ${q(slug)} AND position(${q(SPEC_PARAGRAPH)} in description) > 0 AND position(${q(SETUP_PARAGRAPH)} in description) > 0${faqGuard};`);
  }
  lines.push(`SELECT count(*) FILTER (WHERE p.description <> b.description) AS descriptions_changed, count(*) FILTER (WHERE p.product_faqs <> b.product_faqs) AS faqs_changed, count(*) AS rows FROM products p JOIN ${BACKUP_TABLE} b USING (slug);`);
  return lines.join("\n") + "\n";
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("2026-12-04-product-copy.mjs")) {
  writeFileSync(new URL("./2026-12-04-product-copy.sql", import.meta.url), buildSql());
  console.log(`Wrote SQL for ${Object.keys(productCopy).length} products.`);
}
