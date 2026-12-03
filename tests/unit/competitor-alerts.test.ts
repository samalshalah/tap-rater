import { describe, expect, it, vi } from "vitest";
import { buildCompetitorAlerts, competitorAlertsSnapshot, type AlertRow } from "@/lib/competitor-alerts";

const row = (period: string, keyword: string, placeId: string, top3: number, extra: Partial<AlertRow> = {}): AlertRow => ({
  period, at: `${period}T12:00:00.000Z`, ownPlaceId: "me", keyword, placeId, title: placeId.toUpperCase(), reviews: null, rating: null, top3, average: 5, ...extra,
});

describe("competitor alerts", () => {
  it("waits for two scans before saying anything", () => {
    expect(buildCompetitorAlerts([row("2026-11-30", "dog grooming", "me", 20)])).toEqual({ scanDate: "2026-11-30T12:00:00.000Z", previousDate: null, alerts: [] });
  });

  it("flags a rival that moved ahead of you and a newcomer in the top 3", () => {
    const rows = [
      row("2026-11-23", "dog grooming", "me", 20), row("2026-11-23", "dog grooming", "a", 10), row("2026-11-23", "dog grooming", "b", 8), row("2026-11-23", "dog grooming", "c", 6), row("2026-11-23", "dog grooming", "d", 1),
      row("2026-11-30", "dog grooming", "a", 22), row("2026-11-30", "dog grooming", "me", 18), row("2026-11-30", "dog grooming", "d", 9), row("2026-11-30", "dog grooming", "b", 4),
    ];
    const { alerts } = buildCompetitorAlerts(rows);
    expect(alerts.map((a) => [a.kind, a.placeId, a.keyword])).toEqual([["overtook", "a", "dog grooming"], ["new_top3", "d", "dog grooming"]]);
    expect(alerts[0].text).toBe("A moved ahead of you for “dog grooming” and now shows in the top 3 at more spots on the map than you.");
  });

  it("ignores a keyword added this week and rivals that stayed where they were", () => {
    const rows = [
      row("2026-11-23", "dog grooming", "a", 30), row("2026-11-23", "dog grooming", "me", 20),
      row("2026-11-30", "dog grooming", "a", 31), row("2026-11-30", "dog grooming", "me", 21),
      row("2026-11-30", "dog daycare", "z", 40), row("2026-11-30", "dog daycare", "me", 1),
    ];
    expect(buildCompetitorAlerts(rows).alerts).toEqual([]);
  });

  it("flags a rival whose rating passed yours, and a burst of new reviews", () => {
    const rows = [
      row("2026-11-23", "dog grooming", "me", 20, { rating: 4.7, reviews: 135 }), row("2026-11-23", "dog grooming", "a", 10, { rating: 4.6, reviews: 90 }),
      row("2026-11-30", "dog grooming", "me", 20, { rating: 4.7, reviews: 137 }), row("2026-11-30", "dog grooming", "a", 10, { rating: 4.8, reviews: 102 }),
    ];
    const { alerts } = buildCompetitorAlerts(rows);
    expect(alerts.map((a) => a.text)).toEqual([
      "A is now rated 4.8★, above your 4.7★.",
      "A got 12 new Google reviews since the last scan (you got 2).",
    ]);
  });

  it("reads only the customer's own location and the last two scan weeks", async () => {
    const sql = vi.fn().mockResolvedValueOnce([{ id: "b1" }]).mockResolvedValueOnce([
      { period: "2026-11-30", created_at: "2026-11-30T12:00:00Z", own_place_id: "me", keyword: "dog grooming", place_id: "me", title: "Me", reviews: "10", rating: "4.5", top3: "3", average: "2.5" },
    ]);
    const result = await competitorAlertsSnapshot({ kind: "customer", email: "Owner@Example.com" }, "b1", sql as never);
    expect(result.scanDate).toBe("2026-11-30T12:00:00.000Z");
    expect(sql.mock.calls[0]).toContain("owner@example.com");
    const query = sql.mock.calls[1][0].join("?");
    expect(query).toContain("ORDER BY period DESC LIMIT 2");
    expect(query).toContain("JOIN local_heatmap_tracks t ON t.id=p.track_id AND t.business_id=r.business_id");
    await expect(competitorAlertsSnapshot({ kind: "customer", email: "x@example.com" }, "b1", vi.fn().mockResolvedValueOnce([]) as never)).rejects.toThrow("Location unavailable.");
  });
});
