import { describe, expect, it, vi } from "vitest";
import { buildHeatmapReport, reportRivals, type ReportScan } from "@/lib/heatmap-report";
import { createReportToken, readReportToken, reportLinkSecret, validReportToken } from "@/lib/heatmap-report-link";

const anchor = { placeId: "me", latitude: 40, longitude: -74 };
const settings = { keyword: "dog grooming", size: 3 as const, spacingKm: 1 as const, language: "en" as const };
const rival = (placeId: string, rank: number, extra = {}) => ({ placeId, title: placeId.toUpperCase(), rank, rating: 4.5, reviews: 100, ...extra });
function scan(id: string, day: string, ranks: (number | null)[], competitors: ReturnType<typeof rival>[][] = []): ReportScan {
  return {
    id, period: day, created_at: `${day}T12:00:00.000Z`, anchor, tracks: [{ id: "t1", settings }],
    points: ranks.map((rank, index) => ({ trackId: "t1", index, state: "complete", rank, competitors: competitors[index] ?? null })),
  };
}

describe("heat map report", () => {
  it("ranks the businesses around you by top-3 coverage, without you", () => {
    const s = scan("a", "2026-12-07", [1, 2, 3, 4, 5, 6, 7, 8, 9], [
      [rival("me", 1), rival("x", 2), rival("y", 3)],
      [rival("x", 1), rival("y", 5)],
      [rival("y", 1), rival("x", 2, { reviews: 130 })],
      [rival("z", 25)],
    ]);
    const rivals = reportRivals(s, "t1");
    expect(rivals.map((r) => [r.placeId, r.found, Number(r.top3.toFixed(3)), Number(r.average.toFixed(2))])).toEqual([["x", 3, 0.333, 1.67], ["y", 3, 0.222, 3]]);
    expect(rivals[0].reviews).toBe(130);
  });

  it("builds one section per active keyword from its latest finished scan, with the previous one", () => {
    const report = buildHeatmapReport({
      anchor: { ...anchor, title: "Jurassic Bark" },
      tracks: [{ id: "t1", keyword: "dog grooming", active: true }, { id: "t2", keyword: "never scanned", active: true }],
      scans: [scan("b", "2026-12-07", [1, 1, 1, 1, 1, 1, 1, 1, null]), scan("a", "2026-11-30", [5, 5, 5, 5, 5, 5, 5, 5, 5])],
    });
    expect(report.business).toBe("Jurassic Bark");
    expect(report.keywords).toHaveLength(1);
    const [k] = report.keywords;
    expect(k).toMatchObject({ keyword: "dog grooming", scanDate: "2026-12-07T12:00:00.000Z", previousDate: "2026-11-30T12:00:00.000Z" });
    expect(k.points).toHaveLength(9);
    expect(k.points[8]).toMatchObject({ row: 2, column: 2, state: "complete", rank: null });
    expect(k.stats.top3).toBeCloseTo(8 / 9);
    expect(k.previous?.top10).toBe(1);
    expect(report.rankAlerts.alerts.map((a) => a.kind)).toEqual(["top3_up"]);
  });
});

describe("heat map report share links", () => {
  const business = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b", secret = "s".repeat(32), now = Date.UTC(2026, 11, 5);

  it("opens for 30 days with the right owner", () => {
    const { token, expiresAt } = createReportToken(business, "cust-1", secret, now);
    expect(expiresAt).toBe(now + 30 * 86_400_000);
    const parsed = readReportToken(token, now)!;
    expect(parsed.businessId).toBe(business);
    expect(validReportToken(parsed, "cust-1", secret)).toBe(true);
    expect(validReportToken(parsed, "cust-2", secret)).toBe(false);
    expect(validReportToken(parsed, "cust-1", "t".repeat(32))).toBe(false);
    expect(readReportToken(token, expiresAt)).toBeNull();
  });

  it("rejects edited or malformed links", () => {
    const { token } = createReportToken(business, "cust-1", secret, now);
    const [, expires, signature] = token.split(".");
    const other = "7f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
    expect(validReportToken(readReportToken(`${other}.${expires}.${signature}`, now)!, "cust-1", secret)).toBe(false);
    expect(validReportToken(readReportToken(`${business}.${(parseInt(expires, 36) + 999).toString(36)}.${signature}`, now)!, "cust-1", secret)).toBe(false);
    expect(readReportToken("not-a-token", now)).toBeNull();
    expect(readReportToken(`${token}.extra`, now)).toBeNull();
  });

  it("refuses bad links before the database, and links for another owner or a non-preview account", async () => {
    const { sharedHeatmapReport } = await import("@/lib/heatmap-report-data");
    const calls: string[] = [];
    const db = ((strings: TemplateStringsArray) => { calls.push(strings.join("?")); return Promise.resolve(rows); }) as never;
    let rows: Record<string, unknown>[] = [];
    expect(await sharedHeatmapReport("not-a-token", db, now)).toBeNull();
    expect(calls).toHaveLength(0);
    vi.stubEnv("CUSTOMER_SESSION_SECRET", secret); vi.stubEnv("ADMIN_SESSION_SECRET", "a".repeat(32));
    const { token } = createReportToken(business, "cust-1", secret, now);
    rows = [{ customer_id: "cust-2", email: "o@example.com", feature_preview: true }];
    expect(await sharedHeatmapReport(token, db, now)).toBeNull();
    rows = [{ customer_id: "cust-1", email: "o@example.com", feature_preview: false }];
    expect(await sharedHeatmapReport(token, db, now)).toBeNull();
    expect(calls).toHaveLength(2);
    vi.unstubAllEnvs();
  });

  it("needs its own customer secret", () => {
    expect(reportLinkSecret({ CUSTOMER_SESSION_SECRET: secret, ADMIN_SESSION_SECRET: "a".repeat(32) })).toBe(secret);
    expect(reportLinkSecret({ CUSTOMER_SESSION_SECRET: secret, ADMIN_SESSION_SECRET: secret })).toBeUndefined();
    expect(reportLinkSecret({})).toBeUndefined();
  });
});
