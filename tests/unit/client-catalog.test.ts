import { describe, expect, it } from "vitest";
import { migratedProducts, catalogCategories } from "@/data/migrated-products";
import { lockedBusinessUses } from "@/lib/catalog-architecture";
import { clientCatalogFields } from "@/lib/client-catalog-shape";
import data from "@/data/client-catalog.json";
import galleries from "@/data/custom-product-galleries.json";
import thumbnails from "@/data/custom-product-thumbnails.json";

describe("compact browser catalog", () => {
  it("preserves the first photo of every product without shipping other products' galleries", () => {
    expect(thumbnails).toEqual(Object.fromEntries(Object.entries(galleries).filter(([, images]) => images[0]?.src).map(([slug, images]) => [slug, images[0].src])));
  });
  it("preserves every cart and analytics field from the authoritative fallback catalog", () => {
    expect(data.products).toEqual(JSON.parse(JSON.stringify(migratedProducts.map(product => Object.fromEntries(clientCatalogFields.filter(key => product[key] !== undefined).map(key => [key,product[key]]))))));
    expect(data.categories).toEqual(catalogCategories);
    expect(data.businessPages).toEqual(lockedBusinessUses.filter(b => b.isActive).map(({slug,title}) => ({slug,title})));
  });
});
