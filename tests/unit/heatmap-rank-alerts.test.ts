import { describe, expect, it } from "vitest";
import { buildRankAlerts, comparableScans, keywordStats, rankAlertFor, type AlertScan, type KeywordStats } from "@/lib/heatmap-rank-alerts";
import type { GridSettings } from "@/lib/heatmap-data";

const settings = (keyword = "dog grooming", extra: Partial<GridSettings> = {}): GridSettings => ({ keyword, size: 3, spacingKm: 1, language: "en", ...extra });
const anchor = { placeId: "me", latitude: 40, longitude: -74 };
/** One scan of a 3 × 3 grid; `ranks` are the 9 points' ranks (null = not found, undefined = not finished). */
function scan(id: string, day: string, ranks: (number | null | undefined)[], trackId = "t1", grid = settings(), center = anchor): AlertScan {
  return {
    id, period: day, created_at: `${day}T12:00:00.000Z`, anchor: center, tracks: [{ id: trackId, settings: grid }],
    points: ranks.map((rank, index) => ({ trackId, index, state: rank === undefined ? "pending" : "complete", rank: rank ?? null })),
  };
}
const stats = (extra: Partial<KeywordStats>): KeywordStats => ({ completed: 10, total: 10, average: 3, top3: 0.5, top10: 0.3, top20: 0.1, notFound: 0.1, ...extra });
const tracks = [{ id: "t1", keyword: "dog grooming", active: true }];

describe("ranking alerts", () => {
  it("counts rank bands over the points that finished", () => {
    const s = keywordStats(scan("a", "2026-11-30", [1, 2, 3, 5, 12, null, null, undefined, undefined]).points, "t1");
    expect(s).toMatchObject({ completed: 7, total: 9 });
    expect(s.top3).toBeCloseTo(3 / 7);
    expect(s.top10).toBeCloseTo(1 / 7);
    expect(s.top20).toBeCloseTo(1 / 7);
    expect(s.notFound).toBeCloseTo(2 / 7);
    expect(s.average).toBeCloseTo((1 + 2 + 3 + 5 + 12) / 5);
  });

  it("waits for two finished scans", () => {
    expect(buildRankAlerts(tracks, [scan("a", "2026-11-30", [1, 1, 1, 1, 1, 1, 1, 1, 1])])).toEqual({ scanDate: null, previousDate: null, alerts: [], waiting: true });
    // A scan that is still running doesn't count as the newer one.
    const unfinished = scan("b", "2026-12-07", [5, 5, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
    expect(comparableScans([unfinished, scan("a", "2026-11-30", [1, 1, 1, 1, 1, 1, 1, 1, 1])], "t1").latest?.id).toBe("a");
  });

  it("only compares scans with the same grid and map center", () => {
    const older = scan("a", "2026-11-23", [1, 1, 1, 1, 1, 1, 1, 1, 1], "t1", settings("dog grooming", { size: 3, spacingKm: 2 }));
    const moved = scan("b", "2026-11-30", [1, 1, 1, 1, 1, 1, 1, 1, 1], "t1", settings(), { ...anchor, latitude: 41 });
    const latest = scan("c", "2026-12-07", [null, null, null, null, null, null, null, null, null]);
    expect(comparableScans([older, moved, latest], "t1").previous).toBeUndefined();
    expect(buildRankAlerts(tracks, [older, moved, latest]).alerts).toEqual([]);
  });

  it("reports the biggest drop for a keyword", () => {
    const before = scan("a", "2026-11-30", [1, 2, 3, 1, 2, 3, 4, 5, 6]);
    const after = scan("b", "2026-12-07", [5, 6, 7, 8, 9, 4, 4, 5, 6]);
    const result = buildRankAlerts(tracks, [after, before]);
    expect(result.scanDate).toBe("2026-12-07T12:00:00.000Z");
    expect(result.previousDate).toBe("2026-11-30T12:00:00.000Z");
    expect(result.alerts).toEqual([{ kind: "lost_top3", trackId: "t1", keyword: "dog grooming", text: "You no longer show in the top 3 anywhere on the map for “dog grooming”. Last scan you did at 67% of the map." }]);
  });

  it("chooses one message per keyword, drops before gains", () => {
    expect(rankAlertFor("t", "k", stats({ top3: 0.3 }), stats({ top3: 0.5 }))?.text).toBe("Your top-3 coverage for “k” fell from 50% to 30% of the map.");
    expect(rankAlertFor("t", "k", stats({ notFound: 0.3 }), stats({ notFound: 0.1 }))?.kind).toBe("not_found_up");
    expect(rankAlertFor("t", "k", stats({ average: 5.2 }), stats({ average: 3 }))?.text).toBe("Your average rank for “k” slipped from 3.0 to 5.2.");
    expect(rankAlertFor("t", "k", stats({ top3: 0.7 }), stats({ top3: 0.5 }))?.text).toBe("Your top-3 coverage for “k” rose from 50% to 70% of the map.");
    // Small moves are not worth an alert.
    expect(rankAlertFor("t", "k", stats({ top3: 0.45, notFound: 0.15, average: 4.5 }), stats({}))).toBeNull();
  });

  it("lists drops before improvements across keywords and skips paused keywords", () => {
    const two = [...tracks, { id: "t2", keyword: "cat grooming", active: true }, { id: "t3", keyword: "old", active: false }];
    const scans = [
      scan("a1", "2026-11-30", [9, 9, 9, 9, 9, 9, 9, 9, 9]), scan("a2", "2026-12-07", [1, 1, 1, 1, 1, 9, 9, 9, 9]),
      scan("b1", "2026-11-30", [1, 1, 1, 1, 1, 1, 1, 1, 1], "t2", settings("cat grooming")), scan("b2", "2026-12-07", [1, 1, 1, 1, 9, 9, 9, 9, 9], "t2", settings("cat grooming")),
      scan("c1", "2026-11-30", [1, 1, 1, 1, 1, 1, 1, 1, 1], "t3", settings("old")), scan("c2", "2026-12-07", [null, null, null, null, null, null, null, null, null], "t3", settings("old")),
    ];
    expect(buildRankAlerts(two, scans).alerts.map((a) => [a.keyword, a.kind])).toEqual([["cat grooming", "top3_down"], ["dog grooming", "top3_up"]]);
  });
});
