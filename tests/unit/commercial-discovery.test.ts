import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BulkOrdersPage, { metadata as bulk } from "@/app/bulk-orders/page";
import MultiLinkDemoPage, { metadata as demo } from "@/app/multi-link/demo/page";
import { businessGuideContent } from "@/content/business-guides";

describe("commercial landing pages", () => {
  it("links the bulk quote form and the demo through server-rendered content", async () => {
    const order = renderToStaticMarkup(BulkOrdersPage());
    const sample = renderToStaticMarkup(await MultiLinkDemoPage({
      searchParams: Promise.resolve({ type: "hotel-travel", focus: "reviews" })
    }));
    expect(bulk.alternates?.canonical).toBe("/bulk-orders");
    expect(demo.alternates?.canonical).toBe("/multi-link/demo");
    expect(order).toContain('href="/multi-link/demo"');
    expect(sample).toContain('href="/bulk-orders"');
    expect(order).toContain('"@type":"FAQPage"');
    for (const html of [order, sample]) {
      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(html).toContain('"@type":"BreadcrumbList"');
    }
  });

  it("links to the hotel and real estate stands from the platform guide", () => {
    const html = businessGuideContent["which-review-sites-matter"].sections
      .map(section => renderToStaticMarkup(section.content)).join("");
    for (const platform of ["agoda", "realtor", "homes"]) {
      expect(html).toContain(`href="/product/${platform}-review-stand"`);
    }
  });
});
