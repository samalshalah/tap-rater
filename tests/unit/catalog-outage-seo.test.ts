import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ fail: false }));
vi.mock("next/cache", () => ({ unstable_noStore: vi.fn() }));
vi.mock("@/lib/public-data-cache", () => ({ catalogCacheTag: "test", publicDataCache: (read: (...args: unknown[]) => Promise<unknown>) => read }));
vi.mock("@/lib/db", () => ({
  hasSupabaseAdminConfig: () => true,
  getSupabaseAdmin: () => ({ from: () => ({ select: () => {
    const result = () => Promise.resolve(state.fail ? { data: null, error: { message: "database unavailable" } } : { data: [], error: null });
    const query = { eq: () => query, in: () => query, order: () => query, maybeSingle: async () => (await result()) as never,
      then: (resolve: (value: unknown) => unknown) => result().then(resolve) };
    return query;
  } }) }),
}));
import { getStorefrontProductBySlug, getStorefrontProductsForCrawlers } from "@/lib/product-repository";

beforeEach(() => { state.fail = false; vi.spyOn(console, "warn").mockImplementation(() => {}); });

describe("a database outage never looks like a missing product to search engines", () => {
  it("reports a genuinely missing product as not found", async () => {
    expect(await getStorefrontProductBySlug("missing-product")).toBeUndefined();
  });
  it("fails the product request instead of returning not found during an outage", async () => {
    state.fail = true;
    await expect(getStorefrontProductBySlug("yelp-review-stand-outage")).rejects.toThrow("temporarily unavailable");
  });
  it("refuses to give the sitemap an empty or unreadable catalog", async () => {
    await expect(getStorefrontProductsForCrawlers()).rejects.toThrow("empty");
    state.fail = true;
    await expect(getStorefrontProductsForCrawlers()).rejects.toThrow();
  });
});
