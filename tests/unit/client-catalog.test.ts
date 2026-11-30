import { describe, expect, it } from "vitest";
import { migratedProducts, catalogCategories } from "@/data/migrated-products";
import { lockedBusinessUses } from "@/lib/catalog-architecture";
import { clientCatalogFields } from "@/lib/client-catalog-shape";
import data from "@/data/client-catalog.json";

describe("compact browser catalog", () => {
  it("preserves every cart and analytics field from the authoritative fallback catalog", () => {
    expect(data.products).toEqual(JSON.parse(JSON.stringify(migratedProducts.map(product => Object.fromEntries(clientCatalogFields.filter(key => product[key] !== undefined).map(key => [key,product[key]]))))));
    expect(data.categories).toEqual(catalogCategories);
    expect(data.businessPages).toEqual(lockedBusinessUses.filter(b => b.isActive).map(({slug,title}) => ({slug,title})));
  });
});
