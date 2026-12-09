import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GoogleReviewStandValue } from "@/components/product/google-review-stand-value";

const render = (platform?: "google" | "yelp") =>
  renderToStaticMarkup(createElement(GoogleReviewStandValue, { price: "$49", ...(platform ? { platform } : {}) }));

describe("what your stand includes section", () => {
  it("keeps the Google wording", () => {
    const html = render();
    expect(html).toContain("What your $49 custom stand includes");
    expect(html).toContain("Both open the Google review link you approve.");
    expect(html).toContain("direct Google review link");
    expect(html).not.toContain("Yelp");
  });

  it("describes the Yelp stand as opening the Yelp page, with Yelp's rule", () => {
    const html = render("yelp");
    expect(html).toContain("What your $49 custom stand includes");
    expect(html).toContain("Both open the Yelp business page you approve.");
    expect(html).toContain("direct Yelp page link");
    expect(html).toContain("Yelp asks businesses not to request reviews");
    expect(html).not.toContain("Google");
  });
});
