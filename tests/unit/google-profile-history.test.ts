import { describe, expect, it } from "vitest";
import { dailyValues, liveHistoryStart, performanceFromRows, performanceRanges } from "@/lib/google-business/profile-management";
import { reportingRange, summarizePerformance } from "@/lib/google-business/profile-data";

describe("Google performance history", () => {
  it("offers 6 and 12 month reports and asks Google only for the ~18 months it keeps", () => {
    expect(performanceRanges).toEqual([7, 28, 90, 180, 365]);
    const range = reportingRange(365, new Date("2026-11-28T12:00:00Z"));
    expect(liveHistoryStart(range) > range.start).toBe(true);
    const short = reportingRange(28, new Date("2026-11-28T12:00:00Z"));
    expect(liveHistoryStart(short)).toBe(short.start);
  });

  it("round-trips saved daily numbers into the same report Google's live data produces", () => {
    const range = reportingRange(7, new Date("2026-11-28T12:00:00Z"));
    const days = Array.from({ length: 14 }, (_, i) => new Date(Date.parse(range.start + "T00:00:00Z") + i * 86_400_000).toISOString().slice(0, 10));
    const raw = { multiDailyMetricTimeSeries: [{ dailyMetricTimeSeries: [{ dailyMetric: "CALL_CLICKS", timeSeries: { datedValues: days.map((d, i) => { const [year, month, day] = d.split("-").map(Number); return { date: { year, month, day }, value: String(i) }; }) } }] }] };
    const values = dailyValues(raw);
    expect(values).toHaveLength(14);
    expect(values[3]).toEqual({ metric: "CALL_CLICKS", day: days[3], value: 3 });
    const live = summarizePerformance(raw, range).find((m) => m.metric === "CALL_CLICKS");
    const saved = summarizePerformance(performanceFromRows(values), range).find((m) => m.metric === "CALL_CLICKS");
    expect(saved).toEqual(live);
    expect(saved).toMatchObject({ current: 7 + 8 + 9 + 10 + 11 + 12 + 13, previous: 0 + 1 + 2 + 3 + 4 + 5 + 6, complete: true });
  });
});
