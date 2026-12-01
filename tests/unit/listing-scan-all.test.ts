import { describe, expect, it } from "vitest";
import { planScanAll, scanAllConfirm } from "@/components/account/directory-manager";

const loc = (id: string, name = "Shop " + id) => ({ id, business_name: name }) as never;
const now = Date.parse("2026-12-01T12:00:00Z");

describe("Scan all locations", () => {
  it("skips locations scanned in the last 20 hours and locations without a name", () => {
    const scans = [
      { business_id: "a", created_at: "2026-12-01T02:00:00Z", found: 1, needs_update: 0, not_found: 10 },
      { business_id: "b", created_at: "2026-11-29T12:00:00Z", found: 1, needs_update: 0, not_found: 10 },
    ];
    const plan = planScanAll([loc("a"), loc("b"), loc("c"), loc("d", " ")], scans, now);
    expect(plan.due.map((l: { id: string }) => l.id)).toEqual(["b", "c"]);
    expect(plan.skipped.map((l: { id: string }) => l.id)).toEqual(["a"]);
  });
  it("shows the count and cost before running", () => {
    const text = scanAllConfirm(12, 3);
    expect(text).toContain("Scan 12 locations?");
    expect(text).toContain("about $0.48");
    expect(text).toContain("3 already scanned today are skipped");
    expect(scanAllConfirm(1, 0)).toContain("Scan 1 location?");
  });
});
