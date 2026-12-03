import { describe, expect, it, vi } from "vitest";
import { wireReviewCarousel } from "@/lib/review-widget-carousel";
import { cleanWidgetColors, defaultWidgetColors } from "@/lib/review-widget-colors";
import { cleanReviewText, embedCode, pickWidgetReviews, publicWidgetHtml, renderReviewWidget, widgetLoaderScript, widgetPreview } from "@/lib/review-widget";

const review = (stars: string, comment: string, createTime: string, name = "Jane Smith") => ({ reviewer: { displayName: name }, starRating: stars, comment, createTime });

describe("website reviews widget", () => {
  it("keeps the reviewer's own words from Google-translated reviews", () => {
    expect(cleanReviewText("(Translated by Google) Great dogs\n\n(Original)\nPerros geniales")).toBe("Perros geniales");
    expect(cleanReviewText("Great place!\n\n(Translated by Google)\nGran lugar")).toBe("Great place!");
    expect(cleanReviewText("(Translated by Google) Only translation")).toBe("Only translation");
  });

  it("picks the newest written reviews at or above the chosen rating", () => {
    const rows = [review("FIVE", "Old", "2026-01-01T00:00:00Z"), review("THREE", "Meh", "2026-11-01T00:00:00Z"), review("FOUR", "Good", "2026-10-01T00:00:00Z"),
      review("FIVE", "", "2026-11-20T00:00:00Z"), { ...review("FIVE", "Anon", "2026-09-01T00:00:00Z"), reviewer: { isAnonymous: true } }];
    expect(pickWidgetReviews(rows, { minStars: 4, count: 2 }).map((r) => r.text)).toEqual(["Good", "Anon"]);
    expect(pickWidgetReviews(rows, { minStars: 4, count: 6 }).at(-1)).toMatchObject({ author: "Jane Smith", stars: 5, text: "Old" });
    expect(pickWidgetReviews(rows, { minStars: 4, count: 3 })[1].author).toBe("A Google user");
  });

  it("escapes review text and always shows the overall rating and link to every review", () => {
    const html = renderReviewWidget({ business: "Bark", average: 4.7, total: 135, reviewUrl: "https://search.google.com/local/writereview?placeid=P1", allUrl: "https://search.google.com/local/reviews?placeid=P1",
      reviews: [{ author: "<img src=x>", stars: 5, text: "<script>alert(1)</script>", date: "2026-11-20T00:00:00Z" }] }, { theme: "dark", layout: "full" }, "https://taprater.com");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain(">4.7<");
    expect(html).toContain("135 Google reviews");
    expect(html).toContain('href="https://search.google.com/local/reviews?placeid=P1"');
    expect(html).toContain("Write a review");
    expect(html).toContain("Nov 2026");
  });

  it("offers a reviews-only layout and a transparent style that takes the site's colours", () => {
    const data = { business: "Bark", average: 4.7, total: 135, reviewUrl: "https://search.google.com/local/writereview?placeid=P1", allUrl: "https://search.google.com/local/reviews?placeid=P1",
      reviews: [{ author: "Jane", stars: 5, text: "Lovely", date: "2026-11-20T00:00:00Z" }] };
    const only = renderReviewWidget(data, { theme: "match", layout: "reviews" }, "https://taprater.com");
    expect(only).not.toContain("Write a review");
    expect(only).not.toContain("135 Google reviews");
    expect(only).toContain('<a href="https://search.google.com/local/reviews?placeid=P1" target="_blank" rel="noopener">Reviews from Google</a>');
    expect(only).toContain("color:inherit;background:transparent");
    expect(only).toContain(".card{background:transparent");
    expect(renderReviewWidget(data, { theme: "light", layout: "full" })).toContain(".card{background:#fff");
  });

  it("uses the business's own colours and never lets anything but a colour into the CSS", () => {
    const data = { business: "Bark", average: 4.7, total: 135, reviewUrl: null, allUrl: null, reviews: [{ author: "Jane", stars: 5, text: "Lovely", date: "2026-11-20T00:00:00Z" }] };
    const html = renderReviewWidget(data, { theme: "custom", layout: "full", colors: { background: "#102030", card: "#aabbcc", name: "#ff0000", date: "#00ff00", text: "#0000ff" } });
    expect(html).toContain("background:#102030;padding:20px");
    expect(html).toContain(".card{background:#aabbcc");
    expect(html).toContain(".card,.nav>button{color:#0000ff}.nm,.avg{color:#ff0000}.dt{color:#00ff00;opacity:1}.tx{color:#0000ff}");
    expect(html).toContain("color:#ffffff;background:#102030");
    expect(renderReviewWidget(data, { theme: "custom", layout: "full", colors: { ...defaultWidgetColors, background: "#fff8e7" } })).toContain("color:#1f2933;background:#fff8e7");
    expect(renderReviewWidget(data, { theme: "custom", layout: "full", colors: { ...defaultWidgetColors, background: "transparent" } })).toContain("color:inherit;background:transparent");
    expect(renderReviewWidget(data, { theme: "custom", layout: "full", colors: { ...defaultWidgetColors, background: "transparent" } })).toContain("background:transparent;padding:0");
    const bad = cleanWidgetColors({ background: "red;}</style><script>", card: "#ABCDEF", name: "url(x)", date: 5, text: "#12345" });
    expect(bad).toEqual({ ...defaultWidgetColors, card: "#abcdef" });
    expect(renderReviewWidget(data, { theme: "custom", layout: "full", colors: bad as never })).not.toContain("<script>");
    expect(renderReviewWidget(data, { theme: "light", layout: "full", colors: { ...defaultWidgetColors, card: "#123456" } })).not.toContain("#123456");
  });

  it("gives a paste-once snippet that only loads valid keys", () => {
    expect(embedCode("a".repeat(32), "https://taprater.com")).toBe(`<div data-taprater-reviews="${"a".repeat(32)}"></div>\n<script src="https://taprater.com/api/widget/embed" async></script>`);
    const script = widgetLoaderScript("https://taprater.com");
    expect(script).toContain('"https://taprater.com"');
    expect(script).toContain("attachShadow");
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain("wire(root)");
    expect(script).toContain("data-tr-carousel");
    expect(String(wireReviewCarousel)).not.toMatch(/\bimport\b|\brequire\(|__name/);
  });

  it("shows cards in a grid or a carousel with up to the chosen number per row", () => {
    const data = { business: "Bark", average: 4.7, total: 135, reviewUrl: null, allUrl: null,
      reviews: [1, 2, 3, 4, 5].map((n) => ({ author: "Jane", stars: 5, text: "Lovely " + n, date: "2026-11-20T00:00:00Z" })) };
    const grid = renderReviewWidget(data, { theme: "match", layout: "reviews", display: "grid", perRow: 4 });
    expect(grid).toContain('<div class="list grid">');
    expect(grid).not.toContain("data-tr-carousel");
    expect(grid).toContain(".list{--n:4}");
    expect(grid).toContain("@container (width < 922px){.list{--n:3}}");
    expect(grid).toContain("@container (width < 454px){.list{--n:1}}");
    const carousel = renderReviewWidget(data, { theme: "match", layout: "reviews", display: "carousel", perRow: 2 });
    expect(carousel).toContain("data-tr-carousel");
    expect(carousel).toContain('class="list track"');
    expect(carousel).toContain('<div class="nav" hidden>');
    expect(carousel).toContain(".list{--n:2}");
    expect(carousel).not.toContain("--n:3");
    expect(carousel.match(/<article/g)).toHaveLength(5);
    expect(renderReviewWidget(data, { theme: "light", layout: "full" })).toContain(".list{--n:3}");
  });

  it("shows nothing for an unknown or switched-off widget", async () => {
    expect(await publicWidgetHtml("not-a-key", vi.fn() as never)).toBeNull();
    const sql = vi.fn().mockResolvedValueOnce([]);
    expect(await publicWidgetHtml("a".repeat(32), sql as never)).toBeNull();
    const text = (sql.mock.calls[0][0] as string[]).join("?");
    expect(text).toContain("t.widget_enabled");
    expect(text).toContain("marketing_location_allowed(b.id)");
  });

  it("renders a live widget from saved reviews", async () => {
    const sql = vi.fn()
      .mockResolvedValueOnce([{ widget_min_stars: 4, widget_count: 3, widget_theme: "match", widget_layout: "reviews", widget_display: "carousel", widget_per_row: 4, widget_colors: null, id: "b1", business_name: "Bark", google_place_id: "P1", google_review_url: null }])
      .mockResolvedValueOnce([{ data: review("FIVE", "Lovely staff", "2026-11-20T00:00:00Z") }])
      .mockResolvedValueOnce([{ average: "4.8", saved: 10, total: 12 }]);
    const html = await publicWidgetHtml("a".repeat(32), sql as never);
    expect(html).toContain("Lovely staff");
    expect(html).not.toContain("Write a review");
    expect(html).toContain("Reviews from Google");
    expect(html).toContain("data-tr-carousel");
    expect(html).toContain(".list{--n:4}");
  });

  it("previews unsaved settings for the owner's own location without saving anything", async () => {
    const sql = vi.fn()
      .mockResolvedValueOnce([{ id: "b1", business_name: "Bark", google_place_id: "P1", google_review_url: null, owner: "o1", parent: "accounts/1/locations/2" }])
      .mockResolvedValueOnce([{ data: review("FIVE", "Lovely staff", "2026-11-20T00:00:00Z") }])
      .mockResolvedValueOnce([{ average: "4.8", saved: 10, total: 12 }]);
    const result = await widgetPreview({ kind: "customer", email: "Owner@Example.com" }, "b1", { minStars: 5, count: 3, theme: "dark", layout: "reviews", display: "carousel", perRow: 2, colors: defaultWidgetColors }, sql as never);
    expect(result.shown).toBe(1);
    expect(result.html).toContain("Lovely staff");
    expect(result.html).not.toContain("Write a review");
    expect(result.html).toContain("data-tr-carousel");
    expect(sql.mock.calls[0]).toContain("owner@example.com");
    expect(sql.mock.calls.map((c) => (c[0] as string[]).join("?")).some((q) => /INSERT|UPDATE/.test(q))).toBe(false);
  });
});
