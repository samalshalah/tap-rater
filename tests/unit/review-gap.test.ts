import { describe, expect, it } from "vitest";
import { buildReviewGap, fiveStarsToShow, type GapRow } from "@/lib/review-gap";
import { reviewGapHeadlines } from "@/components/account/heatmap-review-gap";

const row = (runId: string, at: string, placeId: string, reviews: number, rating: number, weight: number): GapRow =>
  ({ runId, at, ownPlaceId: "me", placeId, title: placeId === "me" ? "Jurassic Bark" : placeId, reviews, rating, weight });

describe("review gap", () => {
  it("counts the 5-star reviews needed to show the next rating", () => {
    expect(fiveStarsToShow(4.7, 135, 4.8)).toBe(27);
    expect(fiveStarsToShow(4.8, 100, 4.8)).toBe(0);
    expect(fiveStarsToShow(4.9, 40, 5.1)).toBe(0);
  });

  it("compares against the businesses that outrank you most, with review pace from an earlier scan", () => {
    const rows = [
      row("new", "2026-12-08T10:00:00Z", "me", 141, 4.7, 90), row("new", "2026-12-08T10:00:00Z", "Creekside", 96, 4.5, 60),
      row("new", "2026-12-08T10:00:00Z", "PetSmart", 900, 4.3, 16), row("new", "2026-12-08T10:00:00Z", "Dog House", 44, 4.9, 55),
      row("new", "2026-12-08T10:00:00Z", "Tiny", 2, 5, 1),
      row("old", "2026-12-01T10:00:00Z", "me", 135, 4.7, 94), row("old", "2026-12-01T10:00:00Z", "Dog House", 40, 4.9, 57),
    ];
    const gap = buildReviewGap(rows, 3);
    expect(gap.you).toMatchObject({ reviews: 141, perWeek: 6 });
    expect(gap.rivals.map((r) => r.title)).toEqual(["Creekside", "Dog House", "PetSmart"]);
    expect(gap.rivals.find((r) => r.title === "PetSmart")).toMatchObject({ gap: 759, perWeek: null });
    expect(gap.rivals.find((r) => r.title === "Dog House")).toMatchObject({ gap: -97, perWeek: 4 });
    expect(gap.ratingGoal).toEqual({ target: 4.8, fiveStars: 29 });
    expect(reviewGapHeadlines(gap)).toEqual([
      "PetSmart has 759 more Google reviews than you.",
      "1 of them is rated higher than your 4.7★. About 29 more 5-star reviews would lift you to 4.8★.",
      "You're getting reviews faster than every top rival (6/wk).",
    ]);
  });

  it("is empty before the first scan", () => {
    expect(buildReviewGap([])).toEqual({ scanDate: null, you: null, rivals: [], ratingGoal: null });
  });
});
