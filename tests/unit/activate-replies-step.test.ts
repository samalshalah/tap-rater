import { describe, expect, it } from "vitest";
import { activationSettings } from "@/components/account/activate-replies-step";

const w = { business_id: "b1", auto_style: "friendly" as const, settings_version: 3, reply_delay_minutes: 20, reviews_draft_only: false };

describe("new location: turn on review replies", () => {
  it("turns everything on by default, with automatic posting only for 4–5 stars", () => {
    expect(activationSettings(w, { ai: true, positive: true, low: true })).toEqual({
      businessId: "b1", aiConsent: true, autoEnabled: true, four: true, five: true, lowStars: true,
      style: "friendly", version: 3, confirmAutomaticPosting: true, delayMinutes: 20,
    });
  });

  it("respects unticked options and never auto-posts on draft-only plans", () => {
    expect(activationSettings(w, { ai: true, positive: false, low: true })).toMatchObject({ aiConsent: true, autoEnabled: false, four: false, five: false, confirmAutomaticPosting: false, lowStars: true });
    expect(activationSettings({ ...w, reviews_draft_only: true }, { ai: true, positive: true, low: true })).toMatchObject({ autoEnabled: false, confirmAutomaticPosting: false });
    expect(activationSettings(w, { ai: false, positive: true, low: true })).toMatchObject({ aiConsent: false, autoEnabled: false, lowStars: false });
  });
});
