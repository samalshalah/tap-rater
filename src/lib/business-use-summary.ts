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
