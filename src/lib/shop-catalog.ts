import type { MigratedProduct } from "@/data/migrated-products";
import { shortProductTitle } from "@/lib/branded-product-title";
import { productMatchesCategory } from "@/lib/category-products";
import { getCategoryBySlug } from "@/lib/products";
import { getLowestPurchasePriceCents, getProductPurchaseOptions } from "@/lib/purchase-options";
import { productSupportsMultiLink } from "@/lib/service-addons";
import { SHOP_PAGE_SIZE, type ShopQuery } from "@/lib/shop-query";

type ShopBusiness = { slug: string; title: string; productSlugs: string[] };

// Words buyers type that are not in a stand's own text. They follow the live business lists and stand types.
const businessSearchWords: Record<string, string> = {
  "restaurant-food": "restaurant food cafe coffee shop bar bakery pizza diner truck",
  "hotel-travel": "hotel motel inn resort vacation rental bnb travel",
  "healthcare-dental": "healthcare dental dentist doctor clinic medical physician chiropractor therapist pharmacy",
  "beauty-salon-wellness": "beauty salon hair barber barbershop spa nail lash massage wellness",
  automotive: "automotive auto repair car dealer dealership mechanic body shop tire",
  "home-services": "home services plumber plumbing contractor electrician hvac roofer cleaning cleaner landscaper handyman painter",
  legal: "legal lawyer attorney law firm",
  "real-estate": "real estate realtor agent broker property",
  "retail-local-business": "retail store shop boutique local business",
};
const categorySearchWords: Record<string, string> = {
  reviews: "review rating testimonial",
  "social-media": "social media follow follower",
  menu: "menu order ordering food",
  appointments: "booking book appointment reservation schedule",
  feedback: "feedback survey form",
};
const productSearchWords: Record<string, string> = {
  "check-our-information-stand": "wifi hours policies",
};
// Every stand is one of these, so they never narrow a search.
const ignoredSearchWords = new Set("a an and for in my of on or our the to with nfc qr code custom stand sign display plaque plate card tabletop".split(" "));

function splitWords(value: string) {
  return value.toLocaleLowerCase("en-US").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function singular(word: string) {
  if (word.length > 3 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

function getSearchTerms(search = "") {
  const joined = search.replace(/multi[\s-]?links?/gi, "multilink").replace(/wi-fi/gi, "wifi");
  return splitWords(joined).map(singular).filter((word) => !ignoredSearchWords.has(word));
}

export function productMatchesBusiness(product: MigratedProduct, business: Pick<ShopBusiness, "slug" | "productSlugs">) {
  return business.productSlugs.includes(product.slug) ||
    (!product.catalogManaged && Boolean(product.businessUseSlugs?.includes(business.slug)));
}

export function searchAndSortShopProducts(products: MigratedProduct[], query: ShopQuery, businesses: ShopBusiness[] = []) {
  const terms = getSearchTerms(query.q);
  const matches = products.filter((product) => {
    if (query.design === "branded" && (product.checkoutMode !== "buy_now" ||
      !getProductPurchaseOptions(product).some((option) => option.id === "branded_qr_direct"))) return false;
    if (!terms.length) return true;
    const text = [
      product.title, shortProductTitle(product.title), product.shortDescription, product.sku,
      getCategoryBySlug(product.categorySlug)?.title,
      product.primaryPlatformSlug, ...(product.searchKeywords ?? []),
      ...(product.supportedDestinations ?? []),
      ...businesses.filter((business) => productMatchesBusiness(product, business))
        .flatMap((business) => [business.title, businessSearchWords[business.slug]]),
      ...Object.keys(categorySearchWords).filter((slug) => productMatchesCategory(product, slug))
        .map((slug) => categorySearchWords[slug]),
      productSupportsMultiLink(product) ? "multilink linktree" : "",
      productSearchWords[product.slug],
    ].filter(Boolean).join(" ").toLocaleLowerCase("en-US");
    const words = splitWords(text);
    // Short words must start a word, so "spa" does not find "space" inside another word.
    return terms.every((term) => words.some((word) => word.startsWith(term)) || (term.length > 3 && text.includes(term)));
  });

  if (query.sort === "name-asc") {
    return matches.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base", numeric: true }));
  }
  if (query.sort === "price-asc" || query.sort === "price-desc") {
    const direction = query.sort === "price-asc" ? 1 : -1;
    return matches.sort((a, b) => {
      const aPrice = getSortablePrice(a, query.design);
      const bPrice = getSortablePrice(b, query.design);
      // Products without a displayed purchase price follow priced products in either direction.
      if (aPrice === null) return bPrice === null ? 0 : 1;
      if (bPrice === null) return -1;
      return direction * (aPrice - bPrice);
    });
  }
  return matches;
}

/** Sorting by price only helps when the stands on offer have different prices. */
export function hasDifferentPrices(products: MigratedProduct[], design?: ShopQuery["design"]) {
  return new Set(products.map((product) => getSortablePrice(product, design)).filter((price) => price !== null)).size > 1;
}

function getSortablePrice(product: MigratedProduct, design?: ShopQuery["design"]) {
  if (design === "branded") return getProductPurchaseOptions(product).find((option) => option.id === "branded_qr_direct")?.priceCents ?? null;
  return product.checkoutMode === "buy_now" && getProductPurchaseOptions(product).length
    ? getLowestPurchasePriceCents(product)
    : null;
}

export function getShopResultWindow(total: number, requestedPage = 1) {
  const lastPage = Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), lastPage);
  const visibleCount = Math.min(total, page * SHOP_PAGE_SIZE);
  return { visibleCount, nextPage: page < lastPage ? page + 1 : undefined };
}
