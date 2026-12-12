import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { if (id !== "b1") throw new Error("Business connection is unavailable."); return { customer_id: "c1" }; },
}));
import { reportDays, workDone } from "@/lib/location-results";
import { workRows } from "@/components/account/work-done";
import { monthlyResultRows } from "@/lib/review-email-delivery";

const actor = { kind: "customer" as const, email: "owner@example.com" };

describe("What was done for you", () => {
  it("counts only what reached Google for the owner's location", async () => {
    const calls: { text: string; values: unknown[] }[] = [];
    const sql = (strings: TemplateStringsArray, ...values: unknown[]) => { calls.push({ text: strings.join("?"), values }); return Promise.resolve([{ ai_posts: 4, your_posts: 1, replies: 12, photos: 0 }]); };
    expect(await workDone(actor, "b1", sql as never)).toEqual({ days: 28, aiPosts: 4, yourPosts: 1, replies: 12, photos: 0 });
    expect((await workDone(actor, "b1", sql as never, 90)).days).toBe(90);
    expect(calls.at(-1)?.values).toContain(90);
    expect(calls[0].text).toContain("p.status='published'");
    expect(calls[0].text).toContain("r.attempted_reply=r.data->'reviewReply'->>'comment'");
    expect(calls[0].values).toEqual(expect.arrayContaining(["b1", "c1"]));
    await expect(workDone(actor, "other", sql as never)).rejects.toThrow(/unavailable/);
  });

  it("uses the Reports period picker's choices, falling back to 28 days", () => {
    expect([7, 28, 90, 180, 365].map(reportDays)).toEqual([7, 28, 90, 180, 365]);
    expect([null, "30", "abc", "1000"].map(reportDays)).toEqual([28, 28, 28, 28]);
  });

  it("shows a row only for work that happened", () => {
    expect(workRows({ days: 30, aiPosts: 4, yourPosts: 1, replies: 12, photos: 0 })).toEqual([
      { key: "posts", value: 5, label: "Google posts went out", detail: "4 written by the AI" },
      { key: "replies", value: 12, label: "Review replies posted on Google", detail: "" },
    ]);
    expect(workRows({ days: 30, aiPosts: 0, yourPosts: 0, replies: 0, photos: 1 })).toEqual([{ key: "photos", value: 1, label: "Photo added to Google", detail: "" }]);
    expect(workRows({ days: 30, aiPosts: 0, yourPosts: 0, replies: 0, photos: 0 })).toEqual([]);
  });
});

describe("monthly report results", () => {
  it("adds posts, photos and Google's numbers next to the month before", () => {
    expect(monthlyResultRows({ posted: 9, ai_posted: 8, photos: 2, has_metrics: true, views: 1240, prev_views: 1100, calls: 38, prev_calls: 41, directions: 52, prev_directions: 40, website: 61, prev_website: 61 })).toEqual({
      "Google posts that went out": "9 (8 written by the AI)", "Photos added to Google": 2,
      "Profile views on Google": "1,240 (1,100 the month before)", "Calls from your profile": "38 (41 the month before)",
      "Direction requests": "52 (40 the month before)", "Website clicks": "61 (61 the month before)",
    });
  });

  it("leaves out Google's numbers when none were saved for the month, and empty work rows", () => {
    expect(monthlyResultRows({ posted: 0, photos: 0, has_metrics: false })).toEqual({});
    expect(monthlyResultRows(undefined)).toEqual({});
    expect(monthlyResultRows({ posted: 2, ai_posted: 0, has_metrics: false })).toEqual({ "Google posts that went out": 2 });
  });
});
