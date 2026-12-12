import { describe, expect, it } from "vitest";
import { weeklyNeedsRows } from "@/lib/review-email-delivery";

describe("weekly report: posts and approvals", () => {
  it("adds posts that went out, posts waiting and replies waiting", () => {
    expect(weeklyNeedsRows({ posted: 3, waiting: 2, replies: 4 })).toEqual({
      rows: { "Google posts that went out": 3, "Google posts waiting for your approval": 2, "Review replies waiting for your approval": 4 }, waiting: 6,
    });
  });

  it("adds nothing for a location that doesn't use posts or reply drafts", () => {
    expect(weeklyNeedsRows({ posted: 0, waiting: 0, replies: 0 })).toEqual({ rows: {}, waiting: 0 });
    expect(weeklyNeedsRows(undefined)).toEqual({ rows: {}, waiting: 0 });
  });
});
