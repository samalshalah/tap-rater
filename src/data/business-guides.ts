export type GuideCategory = "Google reviews" | "Yelp" | "Facebook" | "Tripadvisor" | "Trustpilot" | "Instagram" | "Choosing a stand";

export type BusinessGuide = {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  category: GuideCategory;
  published: string;
  /** Set when the text changes after publishing. Shown on the page and sent to search engines. */
  updated?: string;
  image: string;
  imageAlt: string;
  productHref: string;
  productName: string;
  /** Button text after "Personalize my". */
  standLabel: string;
  /** Product slugs shown under "Related stands", most relevant first. */
  relatedStands: string[];
  /** Guide slugs shown under "Keep learning", closest topic first. */
  keepLearning: string[];
  /** Google guides also shown on phones in the Google review stand's setup links; the others show from tablet width up. */
  onStandPage?: boolean;
};

const standImage = (slug: string) => slug === "google-review-stand" ? googleImage : `/product-galleries/custom-v3/${slug}/01-white-background-angled.webp`;
export const guideStands: Record<string, string> = {
  "google-review-stand": "Google review stand",
  "yelp-review-stand": "Yelp stand",
  "facebook-review-stand": "Facebook review stand",
  "facebook-follow-stand": "Facebook follow stand",
  "tripadvisor-review-stand": "Tripadvisor review stand",
  "rate-your-experience-stand": "Rate Your Experience stand",
  "instagram-follow-stand": "Instagram follow stand",
  "follow-us-social-media-stand": "Follow Us social media stand",
  "airbnb-review-stand": "Airbnb review stand",
  "zocdoc-review-stand": "Zocdoc review stand",
  "healthgrades-review-stand": "Healthgrades review stand",
  "avvo-review-stand": "Avvo review stand",
  "angi-review-stand": "Angi review stand",
  "houzz-review-stand": "Houzz review stand",
  "dealerrater-review-stand": "DealerRater review stand",
  "zillow-review-stand": "Zillow review stand"
};

export function guideStand(slug: string) {
  const name = guideStands[slug];
  if (!name) throw new Error(`Unknown guide stand: ${slug}`);
  return { slug, name, href: `/product/${slug}`, image: standImage(slug) };
}

const googlePhoto = (name: string) => `/product-galleries/google-custom/tap-rater-custom-google-review-stand-${name}.webp`;
const googleImage = googlePhoto("01-white-background-angled");
const instagramImage = "/product-galleries/custom-v3/instagram-follow-stand/01-white-background-angled.webp";
const googleStand = { image: googleImage, productHref: "/product/google-review-stand", productName: "custom Google review stand", standLabel: "Google review stand" };

export const businessGuides: BusinessGuide[] = [
  {
    slug: "google-review-link-qr-code",
    title: "How to get your Google review link and create a QR code",
    seoTitle: "How to Get Your Google Review Link and QR Code",
    description: "Find your Google review link, save its QR code, and test the correct business location before sharing it online or on a custom review stand.",
    category: "Google reviews",
    published: "2026-11-27",
    updated: "2026-12-24",
    ...googleStand,
    image: googlePhoto("07-personalization-detail"),
    imageAlt: "Custom Google review stand showing where your logo, business name and review QR code go",
    relatedStands: ["rate-your-experience-stand", "facebook-review-stand"],
    keepLearning: ["how-to-ask-for-google-reviews", "get-more-google-reviews", "google-review-policy-for-businesses"],
    onStandPage: true
  },
  {
    slug: "how-to-ask-for-google-reviews",
    title: "How to ask customers for Google reviews: six useful templates",
    seoTitle: "How to Ask for Google Reviews: 6 Templates",
    description: "Use six Google review request templates for checkout, email, text, and service visits. Learn when to ask and how to share your review link.",
    category: "Google reviews",
    published: "2026-11-27",
    ...googleStand,
    image: googlePhoto("04-tap-or-scan"),
    imageAlt: "Custom Google review stand that customers can tap with their phone or scan with the camera",
    relatedStands: ["rate-your-experience-stand", "facebook-review-stand"],
    keepLearning: ["google-review-link-qr-code", "google-review-policy-for-businesses", "get-more-google-reviews"],
    onStandPage: true
  },
  {
    slug: "get-more-google-reviews",
    title: "How to get more Google reviews for your business",
    seoTitle: "How to Get More Google Reviews for Your Business",
    description: "Build a practical Google review routine: check your link, choose when to ask, place your custom stand, and measure results without pressuring customers.",
    category: "Google reviews",
    published: "2026-11-27",
    updated: "2026-12-24",
    ...googleStand,
    image: googlePhoto("05-countertop-scene"),
    imageAlt: "Custom Google review stand on a reception counter",
    relatedStands: ["rate-your-experience-stand", "facebook-review-stand"],
    keepLearning: ["how-to-ask-for-google-reviews", "how-to-respond-to-google-reviews", "which-review-sites-matter"],
    onStandPage: true
  },
  {
    slug: "how-to-respond-to-google-reviews",
    title: "How to respond to Google reviews, with example replies",
    seoTitle: "How to Respond to Google Reviews (With Examples)",
    description: "Reply to Google reviews from your Business Profile. Example replies for positive, mixed and negative reviews, and what to leave out of a public reply.",
    category: "Google reviews",
    published: "2026-12-04",
    updated: "2026-12-24",
    ...googleStand,
    image: googlePhoto("03-front-product"),
    imageAlt: "Front of a custom Google review stand with space for your logo and QR code",
    relatedStands: ["rate-your-experience-stand", "facebook-review-stand"],
    keepLearning: ["report-fake-google-reviews", "google-review-policy-for-businesses", "get-more-google-reviews"]
  },
  {
    slug: "google-review-policy-for-businesses",
    title: "Google review rules for businesses: what you can and can’t do",
    seoTitle: "Google Review Policy for Businesses: Dos and Don’ts",
    description: "What Google allows when you ask for reviews: no incentives, no review gating, no pressure at the counter. A plain-English checklist for your team.",
    category: "Google reviews",
    published: "2026-12-04",
    updated: "2026-12-24",
    ...googleStand,
    image: googlePhoto("02-customization-steps"),
    imageAlt: "Steps to personalize a Google review stand with your logo, business name and review link",
    relatedStands: ["rate-your-experience-stand", "yelp-review-stand"],
    keepLearning: ["how-to-ask-for-google-reviews", "report-fake-google-reviews", "yelp-reviews-without-asking"]
  },
  {
    slug: "report-fake-google-reviews",
    title: "How to report a fake or inappropriate Google review",
    seoTitle: "How to Report a Fake Google Review",
    description: "Flag a Google review that breaks policy, track it in the Reviews Management Tool, and appeal if needed. Learn which reviews Google will remove.",
    category: "Google reviews",
    published: "2026-12-04",
    updated: "2026-12-24",
    ...googleStand,
    imageAlt: "Custom Google review stand that opens a business’s Google review page",
    relatedStands: ["rate-your-experience-stand", "facebook-review-stand"],
    keepLearning: ["how-to-respond-to-google-reviews", "google-review-policy-for-businesses", "get-more-google-reviews"]
  },
  {
    slug: "yelp-reviews-without-asking",
    title: "How to get more Yelp reviews without asking for them",
    seoTitle: "How to Get More Yelp Reviews Without Asking",
    description: "Yelp asks businesses not to request reviews. What works instead: a complete Yelp page, thoughtful replies, and helping customers find you on Yelp.",
    category: "Yelp",
    published: "2026-12-04",
    updated: "2026-12-24",
    image: standImage("yelp-review-stand"),
    imageAlt: "Custom Yelp stand with a business logo and QR code that opens the business’s Yelp page",
    productHref: "/product/yelp-review-stand",
    productName: "custom Yelp stand",
    standLabel: "Yelp stand",
    relatedStands: ["yelp-review-stand", "google-review-stand", "rate-your-experience-stand"],
    keepLearning: ["claim-yelp-business-page", "which-review-sites-matter", "get-more-google-reviews"]
  },
  {
    slug: "claim-yelp-business-page",
    title: "How to claim and set up your Yelp business page",
    seoTitle: "How to Claim Your Yelp Business Page (Free)",
    description: "Claim your Yelp page for free, verify it by email, text or call, and fill in hours, photos and services before customers look you up.",
    category: "Yelp",
    published: "2026-12-04",
    updated: "2026-12-24",
    image: standImage("yelp-review-stand"),
    imageAlt: "Custom Yelp stand for a business counter with NFC tap and QR code",
    productHref: "/product/yelp-review-stand",
    productName: "custom Yelp stand",
    standLabel: "Yelp stand",
    relatedStands: ["yelp-review-stand", "google-review-stand", "rate-your-experience-stand"],
    keepLearning: ["yelp-reviews-without-asking", "which-review-sites-matter", "turn-on-facebook-reviews"]
  },
  {
    slug: "turn-on-facebook-reviews",
    title: "How to turn on Facebook reviews (Recommendations) for your Page",
    seoTitle: "How to Turn On Facebook Reviews for Your Page",
    description: "Turn on Recommendations so customers can review your Facebook Page, see how the rating is calculated, and share a link that opens your Page.",
    category: "Facebook",
    published: "2026-12-04",
    updated: "2026-12-24",
    image: standImage("facebook-review-stand"),
    imageAlt: "Custom Facebook review stand with a business logo and QR code",
    productHref: "/product/facebook-review-stand",
    productName: "custom Facebook review stand",
    standLabel: "Facebook review stand",
    relatedStands: ["facebook-review-stand", "facebook-follow-stand", "google-review-stand"],
    keepLearning: ["facebook-page-qr-code", "which-review-sites-matter", "get-more-google-reviews"]
  },
  {
    slug: "facebook-page-qr-code",
    title: "How to make a QR code for your Facebook Page",
    seoTitle: "Facebook Page QR Code: How to Make and Use One",
    description: "Copy your Facebook Page link, turn it into a QR code, and test it before printing. Where to put it so customers can find and follow your business.",
    category: "Facebook",
    published: "2026-12-04",
    image: standImage("facebook-follow-stand"),
    imageAlt: "Custom Facebook follow stand with a business logo and QR code",
    productHref: "/product/facebook-follow-stand",
    productName: "custom Facebook follow stand",
    standLabel: "Facebook follow stand",
    relatedStands: ["facebook-follow-stand", "facebook-review-stand", "follow-us-social-media-stand"],
    keepLearning: ["turn-on-facebook-reviews", "instagram-qr-code-for-business", "google-review-link-qr-code"]
  },
  {
    slug: "get-more-tripadvisor-reviews",
    title: "How to get more Tripadvisor reviews for your hotel or restaurant",
    seoTitle: "How to Get More Tripadvisor Reviews",
    description: "Tripadvisor lets you ask guests for reviews but bans incentives and asking only happy guests. Use its free tools and a stand at the right moment.",
    category: "Tripadvisor",
    published: "2026-12-04",
    updated: "2026-12-24",
    image: standImage("tripadvisor-review-stand"),
    imageAlt: "Custom Tripadvisor review stand with a business logo and QR code",
    productHref: "/product/tripadvisor-review-stand",
    productName: "custom Tripadvisor review stand",
    standLabel: "Tripadvisor review stand",
    relatedStands: ["tripadvisor-review-stand", "google-review-stand", "airbnb-review-stand"],
    keepLearning: ["which-review-sites-matter", "how-to-ask-for-google-reviews", "how-to-respond-to-google-reviews"]
  },
  {
    slug: "trustpilot-reviews-for-small-business",
    title: "How to collect Trustpilot reviews the right way",
    seoTitle: "How to Get Trustpilot Reviews for Your Small Business",
    description: "Claim your free Trustpilot profile, invite every customer the same way, and share your review page in emails, receipts and at your counter.",
    category: "Trustpilot",
    published: "2026-12-04",
    updated: "2026-12-24",
    image: standImage("rate-your-experience-stand"),
    imageAlt: "Custom Rate Your Experience stand that can open any review page, including Trustpilot",
    productHref: "/product/rate-your-experience-stand",
    productName: "custom Rate Your Experience stand",
    standLabel: "Rate Your Experience stand",
    relatedStands: ["rate-your-experience-stand", "google-review-stand", "facebook-review-stand"],
    keepLearning: ["which-review-sites-matter", "how-to-ask-for-google-reviews", "get-more-google-reviews"]
  },
  {
    slug: "which-review-sites-matter",
    title: "Which review sites matter for your business? A guide by industry",
    seoTitle: "Which Review Sites Matter Most for Your Business?",
    description: "Start with Google, then the site your customers already use: Tripadvisor for travel, Zocdoc for clinics, Avvo for lawyers, Angi and Houzz for home services.",
    category: "Choosing a stand",
    published: "2026-12-04",
    updated: "2026-12-24",
    image: standImage("rate-your-experience-stand"),
    imageAlt: "Custom Rate Your Experience stand that opens one or several review sites",
    productHref: "/product/rate-your-experience-stand",
    productName: "custom Rate Your Experience stand",
    standLabel: "Rate Your Experience stand",
    relatedStands: ["google-review-stand", "tripadvisor-review-stand", "zocdoc-review-stand", "avvo-review-stand", "angi-review-stand", "dealerrater-review-stand"],
    keepLearning: ["get-more-google-reviews", "get-more-tripadvisor-reviews", "trustpilot-reviews-for-small-business"]
  },
  {
    slug: "instagram-qr-code-for-business",
    title: "How to get your Instagram QR code and use it at your business",
    seoTitle: "How to Get Your Instagram QR Code for Your Business",
    description: "Find your Instagram profile QR code, test it, and give customers a reason to follow. See how to use it with a custom branded Instagram stand.",
    category: "Instagram",
    published: "2026-11-27",
    updated: "2026-12-24",
    image: instagramImage,
    imageAlt: "Custom Tap Rater Instagram follow stand with business logo, company name and QR code placeholders",
    productHref: "/product/instagram-follow-stand",
    productName: "custom Instagram follow stand",
    standLabel: "Instagram follow stand",
    relatedStands: ["instagram-follow-stand", "facebook-follow-stand", "follow-us-social-media-stand"],
    keepLearning: ["facebook-page-qr-code", "google-review-link-qr-code", "which-review-sites-matter"]
  }
];

export function getBusinessGuide(slug: string) {
  return businessGuides.find((guide) => guide.slug === slug);
}

/** Last change to the guide: the updated date, or the publish date. */
export function guideModified(guide: Pick<BusinessGuide, "published" | "updated">) {
  return guide.updated ?? guide.published;
}

export function businessGuideHref(guide: Pick<BusinessGuide, "slug">) {
  return `/guides/${guide.slug}`;
}

export function relatedBusinessGuides(guide: BusinessGuide) {
  return guide.keepLearning.flatMap((slug) => getBusinessGuide(slug) ?? []);
}

/** Guides that recommend a given stand, for links on that stand's product page. */
export function guidesForStand(slug: string) {
  return businessGuides.filter((guide) => guide.productHref === `/product/${slug}`);
}

export const guideCategoryOrder: GuideCategory[] = ["Google reviews", "Yelp", "Facebook", "Tripadvisor", "Trustpilot", "Instagram", "Choosing a stand"];

export function formatGuideDate(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}
