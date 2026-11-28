import { describe, expect, it, vi } from "vitest";
const gate = vi.hoisted(() => ({ preview: false }));
vi.mock("@/lib/customer-auth", async (original) => ({ ...await original<object>(), requireCustomerApi: async () => ({ session: { email: "owner@example.com" } }) }));
vi.mock("@/lib/feature-preview", () => ({ customerFeaturePreview: async () => gate.preview }));
import { summarizeGrowth } from "@/lib/review-growth";
import { distanceKm, fetchCompetitors } from "@/lib/competitor-ratings";
import { handleReviewInsights } from "@/lib/review-insights-http";

const now = Date.parse("2026-11-28T12:00:00Z");
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();

describe("Review growth", () => {
  it("compares reviews per month before vs since Tap Rater from Google review dates", () => {
    const start = daysAgo(60);
    const rows = [
      ...Array.from({ length: 6 }, (_, i) => ({ created: daysAgo(70 + i * 25), stars: 4 })), // 6 in the 180 days before
      ...Array.from({ length: 10 }, (_, i) => ({ created: daysAgo(55 - i * 5), stars: 5 })), // 10 in the 60 days since
    ];
    const g = summarizeGrowth(rows, start, now);
    expect(g.months).toHaveLength(24);
    expect(g.before!.reviews).toBe(6);
    expect(g.before!.perMonth).toBeCloseTo(6 / (180 / 30.44), 2);
    expect(g.after!.reviews).toBe(10);
    expect(g.after!.perMonth).toBeCloseTo(10 / (60 / 30.44), 1);
    expect(g.change!).toBeGreaterThan(3);
    expect(g.months.at(-1)!.month).toBe("2026-11");
  });

  it("waits two weeks before comparing, and handles locations without a start date", () => {
    expect(summarizeGrowth([{ created: daysAgo(3), stars: 5 }], daysAgo(5), now).after).toBeNull();
    expect(summarizeGrowth([], null, now)).toMatchObject({ startedAt: null, before: null, after: null, change: null });
  });
});

describe("Nearby competitors", () => {
  it("lists the 5 nearest open businesses of the same Google type, excluding you", async () => {
    const own = { id: "me", displayName: { text: "Bingo Tires" }, rating: 4.6, userRatingCount: 212, primaryType: "car_repair", primaryTypeDisplayName: { text: "Auto repair shop" }, location: { latitude: 38.9, longitude: -77.2 } };
    const near = (id: string, km: number, extra: object = {}) => ({ id, displayName: { text: id }, rating: 4.2, userRatingCount: 50, businessStatus: "OPERATIONAL", location: { latitude: 38.9 + km / 111, longitude: -77.2 }, ...extra });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json(own))
      .mockResolvedValueOnce(Response.json({ places: [near("me", 0), near("a", 0.5), near("closed", 0.6, { businessStatus: "CLOSED_PERMANENTLY" }), near("b", 1), near("c", 1.5), near("d", 2), near("e", 3), near("f", 4)] }));
    const result = await fetchCompetitors("me", fetcher as never, "test-key");
    expect(result.own).toMatchObject({ name: "Bingo Tires", rating: 4.6, reviews: 212, category: "Auto repair shop" });
    expect(result.competitors.map((c) => c.placeId)).toEqual(["a", "b", "c", "d", "e"]);
    expect(result.competitors[0].distanceKm).toBeCloseTo(0.5, 1);
    const [, search] = fetcher.mock.calls[1];
    expect(JSON.parse(search.body)).toMatchObject({ includedTypes: ["car_repair"], rankPreference: "DISTANCE", locationRestriction: { circle: { radius: 5000 } } });
    expect(search.headers["X-Goog-Api-Key"]).toBe("test-key");
  });

  it("measures distance in kilometres", () => {
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(111.2, 0);
  });

  it("is released to every customer, not only preview accounts", async () => {
    gate.preview = false;
    // Past the release gate: a bad location id now gets the normal 400, not the old 404.
    const response = await handleReviewInsights(new Request("https://taprater.com/api/account/local/insights?businessId=not-a-location"));
    expect(response.status).toBe(400);
  });
});
