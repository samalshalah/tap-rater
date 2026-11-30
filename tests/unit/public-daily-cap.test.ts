import { describe, expect, it, vi } from "vitest";
import { dailyLimit, withinDailyCap } from "@/lib/public-daily-cap";

describe("daily cap for paid public APIs", () => {
  it("allows calls up to the limit and refuses after it", async () => {
    const sql = vi.fn().mockResolvedValueOnce([{ count: 500 }]).mockResolvedValueOnce([{ count: 501 }]);
    expect(await withinDailyCap("google-places-search", 500, sql as never)).toBe(true);
    expect(await withinDailyCap("google-places-search", 500, sql as never)).toBe(false);
    expect(sql.mock.calls[0][0].join("?")).toContain("ON CONFLICT (day, api) DO UPDATE SET count = public_api_daily_usage.count + 1");
  });

  it("keeps search working if the counter is unavailable", async () => {
    const sql = vi.fn().mockRejectedValue(new Error("db down"));
    expect(await withinDailyCap("google-places-search", 500, sql as never)).toBe(true);
  });

  it("defaults to 500 a day, adjustable by setting", () => {
    expect(dailyLimit({})).toBe(500);
    expect(dailyLimit({ PUBLIC_GOOGLE_SEARCH_DAILY_LIMIT: "200" })).toBe(200);
    expect(dailyLimit({ PUBLIC_GOOGLE_SEARCH_DAILY_LIMIT: "nonsense" })).toBe(500);
  });
});
