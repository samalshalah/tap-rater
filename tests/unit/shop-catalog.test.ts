import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductCard } from "@/components/product/product-card";
import { migratedProducts, type MigratedProduct } from "@/data/migrated-products";
import { getShopResultWindow, hasDifferentPrices, searchAndSortShopProducts } from "@/lib/shop-catalog";
import { staticStorefrontProducts } from "@/lib/product-repository";
import { productSupportsMultiLink } from "@/lib/service-addons";
import { buildShopHref, normalizeShopQuery } from "@/lib/shop-query";

const google = migratedProducts.find((product) => product.slug === "google-review-stand")!;
const yelp = migratedProducts.find((product) => product.slug === "yelp-review-stand")!;

describe("shop discovery", () => {
  it("filters Branded + QR by active sellable options and an attached production template", () => {
    const standardOnly = { ...google, slug: "standard-only", purchaseOptions: google.purchaseOptions!.filter(item => item.optionCode === "standard_direct") };
    const missingTemplate = { ...google, slug: "missing-template", assetSet: {} };
    const quote = { ...google, slug: "quote", checkoutMode: "request_quote" as const };
    expect(searchAndSortShopProducts([standardOnly, missingTemplate, quote, google], { design: "branded" }).map(item => item.slug)).toEqual([google.slug]);
  });

  it("offers price sorting only when stand prices differ", () => {
    const dearer = { ...google, slug: "dearer", purchaseOptions: google.purchaseOptions!.map(item => ({ ...item, priceCents: 9900 })) };
    expect(hasDifferentPrices([google, { ...google, slug: "same-price" }])).toBe(false);
    expect(hasDifferentPrices([google, dearer])).toBe(true);
    expect(hasDifferentPrices([google, { ...google, slug: "quote", checkoutMode: "request_quote" as const }])).toBe(false);
  });

  it("sorts branded results by the branded price, not the Standard price", () => {
    const first = { ...google, slug: "first", purchaseOptions: google.purchaseOptions!.map(item => ({ ...item, priceCents: item.optionCode === "standard_direct" ? 1000 : 8000 })) };
    const second = { ...google, slug: "second", purchaseOptions: google.purchaseOptions!.map(item => ({ ...item, priceCents: item.optionCode === "standard_direct" ? 5000 : 6000 })) };
    expect(searchAndSortShopProducts([first, second], { design: "branded", sort: "price-asc" }).map(item => item.slug)).toEqual(["second", "first"]);
  });

  it("preserves the branded filter through search, sorting and pagination, and rejects unknown designs", () => {
    const query = normalizeShopQuery({ design: ["branded"], q: "Google", sort: "price-desc", page: "2" });
    const url = new URL(buildShopHref(query), "https://taprater.com");
    expect(Object.fromEntries(url.searchParams)).toEqual({ design: "branded", q: "Google", sort: "price-desc", page: "2" });
    expect(normalizeShopQuery({ design: "a4" }).design).toBeUndefined();
    expect(buildShopHref({ ...query, design: undefined })).not.toContain("design=");
  });

  it("matches all search words across catalog fields without depending on case or word order", () => {
    const products = [google, { ...yelp, searchKeywords: ["restaurant feedback"] }];
    const query = normalizeShopQuery({ q: "  FEEDBACK   Yelp  " });
    expect(searchAndSortShopProducts(products, query).map((product) => product.slug)).toEqual([yelp.slug]);
    expect(searchAndSortShopProducts(products, { q: "no-such-product" })).toEqual([]);
  });

  describe("everyday search words", () => {
    // Live stands are managed in admin, where the business lists decide which stands match.
    const catalog = staticStorefrontProducts().map((product) => ({ ...product, catalogManaged: true }));
    const businesses = [
      { slug: "restaurant-food", title: "Restaurants & Food", productSlugs: ["google-review-stand", "menu-and-order-stand"] },
      { slug: "healthcare-dental", title: "Healthcare & Dental", productSlugs: ["google-review-stand", "patient-resources-stand"] },
    ];
    const search = (q: string) => searchAndSortShopProducts(catalog, { q }, businesses).map((product) => product.slug);

    it("finds plurals and ignores words every stand shares", () => {
      expect(search("reviews")).toEqual(search("review"));
      expect(search("google reviews stand")).toEqual(["google-review-stand"]);
      expect(search("menus")).toContain("menu-and-order-stand");
      expect(search("nfc stand")).toHaveLength(catalog.length);
    });

    it("finds the stands listed for a business", () => {
      for (const word of ["restaurant", "restaurants", "cafe"]) expect([...search(word)].sort()).toEqual(["google-review-stand", "menu-and-order-stand"]);
      expect([...search("dentist")].sort()).toEqual(["google-review-stand", "patient-resources-stand"]);
      expect(search("google reviews for restaurants")).toEqual(["google-review-stand"]);
    });

    it("finds every Multi-Link stand, however it is written", () => {
      const slugs = catalog.filter(productSupportsMultiLink).map((product) => product.slug);
      for (const word of ["multi-link", "multi link", "Multilink", "linktree"]) expect(search(word)).toEqual(slugs);
    });

    it("finds the information stand for Wi-Fi and nothing for things we do not sell", () => {
      expect(search("wifi")).toEqual(["check-our-information-stand"]);
      expect(search("Wi-Fi")).toEqual(["check-our-information-stand"]);
      expect(search("venmo")).toEqual([]);
    });

    it("says what opens on the card without the word URL", () => {
      for (const product of catalog) expect(renderToStaticMarkup(createElement(ProductCard, { product }))).not.toMatch(/ URL\./);
      expect(renderToStaticMarkup(createElement(ProductCard, { product: google, nameAs: "h3" }))).toContain("<h3");
    });
  });

  it("preserves merchant ordering for featured products and does not mutate the catalog", () => {
    const products = [yelp, google];
    expect(searchAndSortShopProducts(products, { sort: "featured" })).toEqual(products);
    expect(searchAndSortShopProducts(products, { sort: "name-asc" })).toEqual([google, yelp]);
    expect(products).toEqual([yelp, google]);
  });

  it("sorts by the sellable option price displayed on cards instead of the base price", () => {
    const expensive: MigratedProduct = {
      ...google, slug: "expensive", basePriceCents: 100,
      purchaseOptions: google.purchaseOptions!.map((option) => ({ ...option, priceCents: 7500 })),
    };
    const affordable: MigratedProduct = {
      ...google, slug: "affordable", basePriceCents: 10000,
      purchaseOptions: google.purchaseOptions!.map((option) => ({ ...option, priceCents: 2500 })),
    };
    const quote: MigratedProduct = { ...google, slug: "quote", checkoutMode: "request_quote" };
    const unavailable: MigratedProduct = { ...google, slug: "unavailable", purchaseOptions: [] };
    const products = [quote, expensive, affordable, unavailable];
    expect(searchAndSortShopProducts(products, { sort: "price-asc" }).map((product) => product.slug)).toEqual(["affordable", "expensive", "quote", "unavailable"]);
    expect(searchAndSortShopProducts(products, { sort: "price-desc" }).map((product) => product.slug)).toEqual(["expensive", "affordable", "quote", "unavailable"]);
  });

  it("keeps search and filter values encoded while changing sort or loading more", () => {
    const query = { type: "reviews", use: "healthcare-dental", q: "menu & QR", sort: "price-asc" as const, page: 2 };
    const url = new URL(buildShopHref(query), "https://taprater.com");
    expect(Object.fromEntries(url.searchParams)).toEqual({ type: "reviews", use: "healthcare-dental", q: "menu & QR", sort: "price-asc", page: "2" });
    const removedType = new URL(buildShopHref({ ...query, type: undefined, page: undefined }), url);
    expect(removedType.searchParams.has("type")).toBe(false);
    expect(removedType.searchParams.has("page")).toBe(false);
    expect(removedType.searchParams.get("q")).toBe(query.q);
    expect(removedType.searchParams.get("use")).toBe(query.use);
    expect(removedType.searchParams.get("sort")).toBe(query.sort);
  });

  it("handles repeated and malformed URL parameters with bounded search and sensible defaults", () => {
    expect(normalizeShopQuery({ q: ["  Google  ", "Yelp"], sort: "unknown", page: "NaN" })).toMatchObject({ q: "Google", sort: "featured", page: 1 });
    for (const page of ["-1", "0", "1.5", "Infinity", "9007199254740992"]) {
      expect(normalizeShopQuery({ page }).page).toBe(1);
    }
    expect(normalizeShopQuery({ q: "x".repeat(500) }).q).toHaveLength(120);
    expect(buildShopHref({ sort: "featured", page: 1 })).toBe("/shop");
  });

  it("loads cumulative batches and handles empty results, final batches, and oversized page requests", () => {
    expect(getShopResultWindow(58)).toEqual({ visibleCount: 20, nextPage: 2 });
    expect(getShopResultWindow(58, 2)).toEqual({ visibleCount: 40, nextPage: 3 });
    expect(getShopResultWindow(58, 5)).toEqual({ visibleCount: 58, nextPage: undefined });
    expect(getShopResultWindow(5, 999)).toEqual({ visibleCount: 5, nextPage: undefined });
    expect(getShopResultWindow(0)).toEqual({ visibleCount: 0, nextPage: undefined });
  });
});
