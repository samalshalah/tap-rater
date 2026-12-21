import { lockedBusinessUses } from "@/lib/catalog-architecture";

// Plain one-line summaries for the original catalog descriptions, used on the Shop by business cards
// and under each business page title. Text edited in Admin is shown as written.
const defaultDescriptions = new Map(lockedBusinessUses.map((useCase) => [useCase.slug, useCase.description]));
const cardCopy: Record<string, string> = {
  automotive: "Review, service and contact stands for dealerships and repair shops.",
  "restaurant-food": "Menu, ordering and review stands for restaurants, cafés and food trucks.",
  "hotel-travel": "Review and guest information stands for hotels, rentals and travel desks.",
  "healthcare-dental": "Review, booking and patient resource stands for medical and dental offices.",
  "home-services": "Review and contact stands for contractors and home service teams.",
  legal: "Review and contact stands for law firm reception desks.",
  "real-estate": "Review, listing and contact stands for agents, open houses and offices.",
  "beauty-salon-wellness": "Booking, review and social stands for salons, spas and wellness studios.",
  "retail-local-business": "Review, social and website stands for shops and local businesses."
};

export function businessUseSummary(useCase: { slug: string; shortDescription?: string; description?: string }) {
  const stored = useCase.shortDescription || useCase.description;
  const usesDefault = !stored || stored === defaultDescriptions.get(useCase.slug);
  return (usesDefault && cardCopy[useCase.slug]) || stored;
}

const heroAlts: Record<string, string> = {
  "auto-dealerships": "Customers collecting car keys at a dealership desk with a review stand",
  "restaurants-cafes": "Café counter with a Menu & Order NFC stand beside the card reader",
  "hotels-hospitality": "Guests checking in at a hotel front desk with a social media stand",
  "healthcare-dental": "Patient at a dental reception desk with a Google review stand",
  "home-services": "Contractor going over a clipboard with a homeowner in a kitchen",
  "legal-services": "Attorney at an office desk with a Google review stand",
  "real-estate": "Agent signing papers beside small model houses and house keys",
  "beauty-wellness": "Client at a wellness studio front desk with a Google review stand",
  "retail-grocery": "Shop owner packing orders at a laptop"
};

export function businessHeroAlt(imageUrl: string, title: string) {
  const name = imageUrl.split(/[?#]/u)[0].split("/").pop()?.replace(/(-w\d+)?\.(webp|png|jpe?g)$/iu, "") ?? "";
  return heroAlts[name] || `${title} stands`;
}
