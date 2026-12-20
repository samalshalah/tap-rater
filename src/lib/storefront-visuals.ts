import customThumbnails from "@/data/custom-product-thumbnails.json";
import type { CatalogCategory, CatalogCategorySlug, MigratedProduct } from "@/data/migrated-products";
import { multiLinkDemoImage } from "@/lib/marketing-images";

export type StorefrontVisual = {
  src: string;
  alt: string;
};

const businessUseImagePositions: Record<string, string> = {
  "/uploads/use-cases/restaurants-cafes.webp": "right center",
  "/uploads/use-cases/hotels-hospitality.webp": "85% center"
};

export function getBusinessUseImagePosition(src: string) {
  return businessUseImagePositions[src];
}

export type BusinessUseCase = {
  title: string;
  description: string;
  href: string;
  image: StorefrontVisual;
};

export type CustomerActionCard = {
  title: string;
  description: string;
  href: string;
  image: StorefrontVisual;
};

export const productImageFallback: StorefrontVisual = {
  src: "/uploads/products/taprater-text-stands/rate-your-experience/rate-your-experience-custom-angled.png",
  alt: "Tap Rater tabletop stand"
};

const categoryVisuals: Record<CatalogCategorySlug, StorefrontVisual> = {
  reviews: {
    src: "/uploads/products/taprater-stands/yelp/yelp-custom-angled.png",
    alt: "Yelp Review Stand"
  },
  "social-media": {
    src: "/uploads/products/taprater-stands/social-media/social-media-custom-angled.png",
    alt: "Social Media Stand"
  },
  appointments: {
    src: "/uploads/products/taprater-text-stands/connect-with-us/connect-with-us-custom-angled.png",
    alt: "Book Your Next Visit Stand"
  },
  menu: {
    src: "/uploads/products/taprater-text-stands/menu-and-order/menu-and-order-custom-angled.png",
    alt: "View Menu Stand"
  },
  feedback: {
    src: "/uploads/products/taprater-text-stands/rate-your-experience/rate-your-experience-custom-angled.png",
    alt: "Rate Your Experience Stand"
  },
  "website-links": {
    src: "/uploads/products/taprater-text-stands/connect-with-us/connect-with-us-custom-angled.png",
    alt: "Website Link Stand"
  },
  "custom-stands": {
    src: "/uploads/products/taprater-stands/google/google-custom-angled.png",
    alt: "River Cafe custom stand example with logo and QR code"
  }
};

export const businessUseCases: BusinessUseCase[] = [
  {
    title: "Restaurants & Cafes",
    description: "Reviews, menus, reservations, ordering, and feedback.",
    href: "/category/menu",
    image: { src: "/uploads/use-cases/restaurants-cafes.webp", alt: "Restaurant table with menu stand" }
  },
  {
    title: "Auto Dealerships",
    description: "Reviews, inventory, service, quotes, and contact actions.",
    href: "/category/reviews",
    image: { src: "/uploads/use-cases/auto-dealerships.webp", alt: "Auto service counter with customer" }
  },
  {
    title: "Healthcare & Dental",
    description: "Reviews, appointments, patient feedback, and directions.",
    href: "/category/appointments",
    image: { src: "/uploads/use-cases/healthcare-dental.webp", alt: "Dental office reception" }
  },
  {
    title: "Beauty & Wellness",
    description: "Bookings, reviews, services, social links, and offers.",
    href: "/category/appointments",
    image: { src: "/uploads/use-cases/beauty-wellness.webp", alt: "Spa and wellness reception" }
  },
  {
    title: "Hotels & Hospitality",
    description: "Travel reviews, guest info, local links, and feedback.",
    href: "/category/reviews",
    image: { src: "/uploads/use-cases/hotels-hospitality.webp", alt: "Hotel reception desk" }
  },
  {
    title: "Retail & Grocery",
    description: "Reviews, social follows, offers, websites, and apps.",
    href: "/category/social-media",
    image: { src: "/uploads/use-cases/retail-grocery.webp", alt: "Retail packaging station" }
  },
  {
    title: "Home Services",
    description: "Reviews, quotes, appointment links, and service requests.",
    href: "/category/reviews",
    image: { src: "/uploads/use-cases/home-services.webp", alt: "Home service contractor with homeowner" }
  },
  {
    title: "Real Estate",
    description: "Reviews, listings, contact actions, galleries, and tours.",
    href: "/category/website-link-stands",
    image: { src: "/uploads/use-cases/real-estate.webp", alt: "Real estate open house table" }
  },
  {
    title: "Events & Pop-Ups",
    description: "Schedules, tickets, social links, maps, and vendor info.",
    href: "/category/website-link-stands",
    image: { src: "/uploads/use-cases/events-popups.webp", alt: "Event reception and networking" }
  }
];

export const customerActionCards: CustomerActionCard[] = [
  {
    title: "Get Reviews",
    description: "Send customers to Google, Yelp, Tripadvisor, or another review page.",
    href: "/category/reviews",
    image: { src: "/uploads/products/taprater-stands/yelp/yelp-custom-angled.png", alt: "Yelp Review Stand" }
  },
  {
    title: "Book Appointments",
    description: "Open booking, scheduling, reservation, or service links.",
    href: "/category/appointments",
    image: { src: "/uploads/products/taprater-text-stands/connect-with-us/connect-with-us-custom-angled.png", alt: "Book appointment stand" }
  },
  {
    title: "View Menu",
    description: "Put menus, specials, services, or info one tap away.",
    href: "/category/menu",
    image: { src: "/uploads/products/taprater-text-stands/menu-and-order/menu-and-order-custom-angled.png", alt: "View Menu Stand" }
  },
  {
    title: "Follow Us",
    description: "Grow Instagram, Facebook, TikTok, LinkedIn, and social profiles.",
    href: "/category/social-media",
    image: { src: "/uploads/products/taprater-stands/social-media/social-media-custom-angled.png", alt: "Social Media Stand" }
  },
  {
    title: "Collect Feedback",
    description: "Open surveys, private feedback forms, and experience rating links.",
    href: "/category/feedback",
    image: { src: "/uploads/products/taprater-text-stands/rate-your-experience/rate-your-experience-custom-angled.png", alt: "Rate Your Experience Stand" }
  },
  {
    title: "Multi-Link Ready Stands",
    description: "Add a hosted page for reviews, social profiles, websites, booking, menus, and more.",
    href: "/category/website-link-stands",
    image: multiLinkDemoImage
  }
];

export function getCategoryVisual(category: Pick<CatalogCategory, "slug" | "title">): StorefrontVisual {
  return categoryVisuals[category.slug] ?? {
    ...productImageFallback,
    alt: `${category.title} stand`
  };
}

/** This product's own photo, or undefined. Never another stand's artwork. */
export function getOwnProductVisual(product: Pick<MigratedProduct, "slug" | "title" | "images" | "assetSet" | "catalogManaged">): StorefrontVisual | undefined {
  const visual = getProductVisual(product);
  return visual.src === productImageFallback.src && visual.alt === "Custom artwork preview pending" ? undefined : visual;
}

/** Shop cards and carts show a neutral placeholder when a product has no photo yet. */
export function getProductVisual(product: Pick<MigratedProduct, "slug" | "title" | "images" | "assetSet" | "catalogManaged">): StorefrontVisual {
  if (product.slug === "custom-direct-stand") {
    return {
      src: "/uploads/products/branded-demo-river-cafe-stand.png",
      alt: "River Cafe custom stand example with logo and QR code"
    };
  }

  if (product.catalogManaged && product.images[0]?.src) return product.images[0];
  const src = (customThumbnails as Record<string, string>)[product.slug] ?? product.assetSet?.brandedAngledImageUrl ?? product.assetSet?.brandedFrontTemplateUrl;
  return src ? { src, alt: `${product.title} custom design with logo and QR` } : { ...productImageFallback, alt: "Custom artwork preview pending" };
}
