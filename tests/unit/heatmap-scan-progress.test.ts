import { describe, expect, it } from "vitest";
import { createHeatmapPointDisplay, scanProgress } from "@/components/account/heatmap-rank-stats";

const pts = (trackId: string, states: string[]) => states.map((state, index) => ({ trackId, index, state }));

describe("heat map scan progress", () => {
  it("counts finished points for the keyword and estimates the time left", () => {
    // 49 points of keyword a in flight, 145 queued across other keywords; 9:47 → next run at 10:00.
    const points = [...pts("a", Array(49).fill("pending")), ...pts("b", Array(51).fill("pending")), ...pts("c", Array(145).fill("queued"))];
    const p = scanProgress(points, "a", new Date(2026, 11, 1, 9, 47));
    expect(p).toMatchObject({ done: 0, total: 49, active: true });
    // 13 min to the next run + 2 more runs to send 145 queued points (and collect them).
    expect(p.minutesLeft).toBe(13 + 2 * 15);
  });
  it("is done when nothing is waiting", () => {
    expect(scanProgress(pts("a", ["complete", "complete", "error"]), "a", new Date(2026, 11, 1, 10, 0))).toEqual({ done: 3, total: 3, active: false, minutesLeft: 0, stalled: false, unsent: 0 });
  });
  it("draws unfinished points light gray, not dark", () => {
    const { color } = createHeatmapPointDisplay(new Map([[0, { state: "pending", rank: null }], [1, { state: "complete", rank: 2 }]]));
    expect(color(0)).toBe("#e2e8f0");
    expect(color(1)).toBe("#047857");
  });
});
