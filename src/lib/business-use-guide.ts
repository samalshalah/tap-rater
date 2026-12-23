import { hostedPageButtonLimit } from "@/lib/hosted-page-editor-shared";
import { z } from "zod";
import type { MigratedProduct } from "@/data/migrated-products";
import { industryBusinessGuides } from "@/lib/business-use-industry-guides";

export const businessUseGuideSchema = z.object({
  headline: z.string().trim().max(160).default(""),
  introduction: z.string().trim().max(600).default(""),
  seoTitle: z.string().trim().max(180).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  keywords: z.array(z.string().trim().min(2).max(80)).max(10).optional(),
  heroBody: z.string().trim().max(400).optional(),
  bundle: z.object({
    eyebrow: z.string().trim().max(80).default(""),
    title: z.string().trim().min(2).max(160),
    body: z.string().trim().max(400).default(""),
    ctaLabel: z.string().trim().max(60).default(""),
    note: z.string().trim().max(400).default(""),
    items: z.array(z.object({
      productSlug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
      label: z.string().trim().max(60).default(""),
      title: z.string().trim().min(2).max(100),
      body: z.string().trim().min(2).max(300),
      ctaLabel: z.string().trim().max(60).default(""),
      linkTypes: z.array(z.string().trim().min(1).max(40)).min(1).max(hostedPageButtonLimit)
    })).min(1).max(3)
  }).optional(),
  audiencesTitle: z.string().trim().max(160).optional(),
  audiences: z.array(z.object({
    title: z.string().trim().min(2).max(100),
    body: z.string().trim().min(2).max(400),
    productSlug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional()
  })).max(8).optional(),
  challengesEyebrow: z.string().trim().max(80).optional(),
  challengesTitle: z.string().trim().max(160).optional(),
  challengesIntro: z.string().trim().max(400).optional(),
  challenges: z.array(z.object({
    title: z.string().trim().min(2).max(100),
    body: z.string().trim().min(2).max(600)
  })).max(6).optional(),
  productGroupsTitle: z.string().trim().max(160).optional(),
  productGroups: z.array(z.object({
    title: z.string().trim().min(2).max(100),
    body: z.string().trim().max(400).default(""),
    productSlugs: z.array(z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/)).min(1).max(12)
  })).max(5).optional(),
  recommendationsTitle: z.string().trim().max(160).optional(),
  recommendationsBody: z.string().trim().max(300).optional(),
  placementTitle: z.string().trim().max(160).optional(),
  placements: z.array(z.object({
    title: z.string().trim().min(2).max(100),
    body: z.string().trim().min(2).max(800),
    productSlug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional()
  })).max(6).optional(),
  howItWorksTitle: z.string().trim().max(160).optional(),
  steps: z.array(z.object({ title: z.string().trim().min(2).max(100), body: z.string().trim().min(2).max(800) })).max(5).optional(),
  faqTitle: z.string().trim().max(160).optional(),
  recommendations: z.array(z.object({
    productSlug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
    goal: z.string().trim().min(2).max(100),
    reason: z.string().trim().min(2).max(400),
    placement: z.string().trim().min(2).max(200)
  })).max(3).default([]),
  faqs: z.array(z.object({
    question: z.string().trim().min(2).max(200),
    answer: z.string().trim().min(2).max(1000)
  })).max(8).default([])
}).superRefine((guide, ctx) => {
  if (new Set(guide.recommendations.map((item) => item.productSlug)).size !== guide.recommendations.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Choose each recommended product only once.", path: ["recommendations"] });
  }
});

export type BusinessUseGuide = z.infer<typeof businessUseGuideSchema>;

export function defaultBusinessUseGuide(slug: string): BusinessUseGuide {
  if (slug !== "restaurant-food") return industryBusinessGuides[slug] ?? { headline: "", introduction: "", recommendations: [], faqs: [] };
  return {
    headline: "Review & QR Code Menu Stands for Restaurants",
    seoTitle: "Restaurant Review & QR Code Menu Stands with NFC",
    seoDescription: "Make restaurant reviews easy and open your menu in one tap. Custom NFC and QR code stands for restaurants, cafés and takeout counters, $39 each.",
    keywords: ["restaurant review stand", "QR code menu stand", "NFC menu stand", "restaurant reviews", "menu QR code stand"],
    introduction: "Help guests reach your menu, Google review page, or social profile from the places they already pause. Tap Rater stands connect a physical table or counter to your existing online destination. Every stand includes your logo, NFC and a printed QR code for guests who prefer scanning. Start with the action that matters most at your restaurant, café, or takeout counter, then choose a design and the correct destination for your location.",
    recommendationsTitle: "Menu, Review & Social Stands for Your Restaurant",
    placementTitle: "Where to Place Your Restaurant Stands",
    placements: [
      { title: "Tables and ordering counters", productSlug: "menu-and-order-stand", body: "Let diners open your current menu before they order, whether they are seated at a table or waiting at a café counter. Use the public menu or ordering URL for that location. Your existing provider continues to handle menu updates, orders, and payments." },
      { title: "Checkout and the host desk", productSlug: "google-review-stand", body: "Make your restaurant’s Google review page easy to reach as guests finish their meal. Place the stand beside checkout or the host desk, with space away from the payment terminal. Invite honest feedback from all guests and check that the destination belongs to this restaurant location." },
      { title: "Pickup and waiting areas", productSlug: "instagram-follow-stand", body: "Give guests waiting for takeout orders a way to discover new dishes, daily specials, and upcoming events on your restaurant’s Instagram profile. Position the stand beside pickup signage where phones can reach it. Opening the profile leaves the decision to follow with the guest." }
    ],
    howItWorksTitle: "How Your Restaurant Stand Works",
    steps: [
      { title: "Choose the action and design", body: "Pick a stand for your menu, reviews or social profile and choose its design on the product page. Each stand is $39. Start with one stand at one counter before adding more." },
      { title: "Provide and check your link", body: "Supply the public destination for the correct restaurant location. Open it on a phone to check that it works for a guest who is not signed into your accounts. Review your business details and approve the design before payment." },
      { title: "Place it and invite guests to connect", body: "Position your stand where it is easy to see and reach. Guests tap with an NFC phone or scan the printed QR code. Test the finished setup yourself and show staff where the destination leads so they can answer questions." }
    ],
    faqTitle: "Restaurant Stand FAQs",
    recommendations: [
      { productSlug: "menu-and-order-stand", goal: "Open your menu & ordering page", reason: "Take guests straight to your existing mobile menu or ordering page. Orders and payments stay with your current provider.", placement: "On tables, at the ordering counter, or beside pickup." },
      { productSlug: "google-review-stand", goal: "Make your Google review page easy to find", reason: "Give guests a direct link to review the correct restaurant location after their visit. Guests choose whether to leave a review and what to write.", placement: "At checkout, where departing guests can reach it." },
      { productSlug: "instagram-follow-stand", goal: "Stay connected after the meal", reason: "Open your restaurant’s Instagram profile so guests can discover your latest dishes, updates, and upcoming events.", placement: "At the counter or pickup area, where guests pause." }
    ],
    faqs: [
      { question: "Which stand should my restaurant start with?", answer: "Choose the action guests ask about most. A menu stand helps guests find your menu or ordering page, while a Google Review stand opens your restaurant’s review destination. An Instagram stand suits sharing your latest dishes and updates. Match the first stand to the spot where you will place it." },
      { question: "Can I use the stand as a QR code menu?", answer: "Yes. Guests tap the stand or scan its QR code, and your online menu opens on their phone. You need a menu page or menu file with its own public link. Keep the same link when you update the menu, and the stand will always open the latest version." },
      { question: "Which review sites matter for a restaurant?", answer: "Start with Google, because its reviews show in search and on Google Maps. Many diners also read Yelp and Tripadvisor. Yelp asks businesses not to request reviews, so use a Yelp stand only to help guests find your page. The Rate Your Experience stand can list all your review pages in one place." },
      { question: "Can guests scan a QR code instead of tapping?", answer: "Yes. Every stand includes both NFC and a printed QR code, so guests can tap or scan with the camera." },
      { question: "Do restaurant stands need a monthly subscription?", answer: "No. A stand opens one page you choose, with no monthly fee. Each stand is $39. If you want several links on one page, add Multi-Link for $9.99 a month. Your menu, ordering or booking provider may charge its own fees." },
      { question: "Will it work with my existing menu or ordering website?", answer: "Use a public, mobile-friendly URL for your existing menu or ordering page. The stand opens that link; your provider continues to handle menu content, orders, payments, and reservations. Test the link as a guest before ordering and avoid temporary session links or pages that require your staff login." },
      { question: "Can different restaurant locations use different links?", answer: "Yes. Supply the correct destination for each stand when configuring your order. Check that each menu, ordering page, and Google review link belongs to the intended location. If you order for several tables or counters, note which link belongs to each stand." }
    ]
  };
}

// Group the business's stands into the editor-defined sections. Products already featured
// above are skipped, and anything left ungrouped is returned so it can still be listed.
export function groupBusinessUseProducts(guide: BusinessUseGuide, allProducts: MigratedProduct[], assignedProducts: MigratedProduct[], excludeSlugs: string[] = []) {
  const used = new Set(excludeSlugs);
  const groups = (guide.productGroups ?? []).map((group) => {
    const items = group.productSlugs.flatMap((slug) => {
      const product = allProducts.find((candidate) => candidate.slug === slug);
      if (!product || used.has(slug)) return [];
      used.add(slug);
      return [product];
    });
    return { title: group.title, body: group.body, products: items };
  }).filter((group) => group.products.length > 0);
  return { groups, ungrouped: assignedProducts.filter((product) => !used.has(product.slug)) };
}

export function orderBusinessUseProducts(products: MigratedProduct[], slug: string, assignedSlugs: string[]) {
  const assigned = new Map(assignedSlugs.map((value, index) => [value, index]));
  return products.filter((product) => assigned.has(product.slug) || (!product.catalogManaged && product.businessUseSlugs?.includes(slug)))
    .sort((a, b) => (assigned.get(a.slug) ?? Number.MAX_SAFE_INTEGER) - (assigned.get(b.slug) ?? Number.MAX_SAFE_INTEGER));
}

export function resolveRecommendations(guide: BusinessUseGuide, products: MigratedProduct[]) {
  return guide.recommendations.flatMap((item) => {
    const product = products.find((candidate) => candidate.slug === item.productSlug);
    return product ? [{ ...item, product }] : [];
  });
}

/**
 * Every business page leads with the two Multi-Link stands: Rate Your Experience (reviews) and
 * Follow Us (social). A business whose guide has its own bundle (e.g. dealerships) keeps it; the
 * links on each card always come from that business's lists in multilink-industries.
 */
/** Per business: what to call the bundle, where each stand goes, and what followers get. Same voice as the dealership page. */
const bundleCopy: Record<string, { name: string; title?: string; reviewsWhere: string; socialWhere: string; follow: string }> = {
  "restaurant-food": { name: "Restaurant", title: "More Restaurant Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at the register or on each table", socialWhere: "by the entrance where guests wait", follow: "new dishes, specials and events" },
  "beauty-salon-wellness": { name: "Salon and spa", title: "More Salon Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at checkout", socialWhere: "in the waiting area", follow: "new looks, openings and offers" },
  "healthcare-dental": { name: "Practice", title: "More Patient Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at checkout as patients leave", socialWhere: "in the waiting room", follow: "health tips, news and office updates" },
  "hotel-travel": { name: "Hotel", title: "More Guest Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at the front desk at checkout", socialWhere: "in the lobby", follow: "offers, events and local tips" },
  "home-services": { name: "Home services", title: "More Customer Reviews or More Followers? Pick Your Stand.", reviewsWhere: "on the counter where jobs are paid or handed over", socialWhere: "in your showroom", follow: "project photos, tips and offers" },
  legal: { name: "Law firm", title: "More Client Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at reception as clients leave", socialWhere: "in the waiting area", follow: "firm news, events and legal updates" },
  "real-estate": { name: "Real estate", title: "More Client Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at closings and open houses", socialWhere: "at your office reception", follow: "new listings and open houses" },
  "retail-local-business": { name: "Retail", title: "More Store Reviews or More Followers? Pick Your Stand.", reviewsWhere: "at the register", socialWhere: "by the entrance", follow: "new arrivals, sales and events" }
};

export function defaultMultiLinkBundle(businessTitle: string, businessSlug = ""): NonNullable<BusinessUseGuide["bundle"]> {
  const copy: (typeof bundleCopy)[string] = bundleCopy[businessSlug] ?? { name: businessTitle, reviewsWhere: "where the visit ends", socialWhere: "where customers wait", follow: "news, offers and events" };
  return {
    // Two separate stands to choose from, not a package: one for reviews, one for followers.
    eyebrow: `Choose your stand`,
    title: copy.title ?? "More Reviews or More Followers? Pick Your Stand.",
    body: `Want more reviews? Put the Rate Your Experience stand ${copy.reviewsWhere}. Want more followers? Put the Follow Us stand ${copy.socialWhere}. Choose one, or get both.`,
    ctaLabel: "Choose your stand",
    note: `Each stand is ordered on its own. Its Multi-Link page holds up to ${hostedPageButtonLimit} links and is billed monthly per page. Add, remove or reorder links from your account anytime without reprinting the stand. Stands make your pages easy to reach; they don’t guarantee reviews, ratings or sales.`,
    items: [
      { productSlug: "rate-your-experience-stand", label: "For more reviews", title: "Rate Your Experience stand", body: "Customers tap once and pick the review site they already use.", ctaLabel: "Get the reviews stand", linkTypes: ["google_review"] },
      { productSlug: "follow-us-social-media-stand", label: "For more followers", title: "Follow Us stand", body: `Turn visits into followers for ${copy.follow}.`, ctaLabel: "Get the social stand", linkTypes: ["instagram"] }
    ]
  };
}
