import { describe, expect, it } from "vitest";
import { itemListJsonLd } from "@/lib/seo";
// @ts-expect-error The production audit is a plain Node script.
import { checkPage, duplicateMetadata, parseProductPage } from "../../scripts/audit-seo.mjs";

const base = "https://taprater.com";
function html({ path = "/shop", title = "Shop NFC and QR Tabletop Stands | Tap Rater", description = "Shop Tap Rater tabletop NFC and QR stands for reviews, social media, booking and menus.", h1 = ["Shop NFC and QR stands."], jsonLd = [] as unknown[], robots = "" } = {}) {
  return `<html><head><title>${title}</title><meta name="description" content="${description}"/>${robots ? `<meta name="robots" content="${robots}"/>` : ""}<link rel="canonical" href="${base}${path}"/>${jsonLd.map((data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`).join("")}</head><body>${h1.map((text) => `<h1>${text}</h1>`).join("")}</body></html>`;
}
const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [] };
const list = itemListJsonLd("Shop", "/shop", [{ name: "Custom Yelp Review Stand with NFC & QR", href: "/product/yelp-review-stand" }]);

describe("sitewide page checks", () => {
  it("passes a listing page with breadcrumbs and an ItemList", () => {
    const page = parseProductPage(html({ jsonLd: [breadcrumb, list] }));
    expect(checkPage({ url: `${base}/shop`, page })).toEqual([]);
  });

  it("flags a listing page without breadcrumbs or a product list", () => {
    const problems = checkPage({ url: `${base}/category/reviews`, page: parseProductPage(html({ path: "/category/reviews" })) }).join("\n");
    expect(problems).toMatch(/no BreadcrumbList/);
    expect(problems).toMatch(/no ItemList/);
  });

  it("flags long or missing metadata, extra H1s and noindex pages in the sitemap", () => {
    const page = parseProductPage(html({ path: "/business/automotive", description: "x".repeat(188), h1: ["One", "Two"], robots: "noindex, follow", jsonLd: [breadcrumb] }));
    const problems = checkPage({ url: `${base}/business/automotive`, page }).join("\n");
    expect(problems).toMatch(/meta description is 188 characters/);
    expect(problems).toMatch(/expected one H1, found 2/);
    expect(problems).toMatch(/noindex/);
    expect(checkPage({ url: `${base}/terms`, page: parseProductPage(html({ path: "/terms", title: `${"Long title ".repeat(8)}` })) }).join("\n")).toMatch(/title is \d+ characters/);
  });

  it("flags a canonical that points elsewhere, but accepts the home page with or without a slash", () => {
    expect(checkPage({ url: `${base}/business/legal`, page: parseProductPage(html({ path: "/business", jsonLd: [breadcrumb] })) }).join("\n")).toMatch(/canonical is/);
    expect(checkPage({ url: base, page: parseProductPage(html({ path: "/" })) })).toEqual([]);
  });

  it("finds titles and descriptions shared by different pages", () => {
    const page = parseProductPage(html());
    const problems = duplicateMetadata([{ url: `${base}/shop`, page }, { url: `${base}/business`, page }]).join("\n");
    expect(problems).toMatch(/\/shop, \/business share the same title/);
    expect(problems).toMatch(/share the same description/);
  });
});

describe("listing page structured data", () => {
  it("lists products in order with absolute URLs", () => {
    expect(list).toMatchObject({
      "@type": "CollectionPage",
      url: `${base}/shop`,
      mainEntity: { "@type": "ItemList", numberOfItems: 1, itemListElement: [{ "@type": "ListItem", position: 1, url: `${base}/product/yelp-review-stand` }] }
    });
  });
});
