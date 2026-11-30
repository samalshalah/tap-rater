import type { MigratedProduct } from "@/data/migrated-products";

// Fields used by saved-cart restoration and consented commerce analytics.
export const clientCatalogFields = [
  "slug", "title", "sku", "shortDescription", "categorySlug", "isActive",
  "allowsCustomDesign", "isSpecialSolution", "productKind", "purchaseOptions",
  "requiresLandingPage", "requiresSubscription", "assetSet", "sizeOptions", "colorOptions",
] as const satisfies readonly (keyof MigratedProduct)[];
export type ClientProduct = Pick<MigratedProduct, (typeof clientCatalogFields)[number]>;
