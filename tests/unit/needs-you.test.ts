import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { if (id !== "b1") throw new Error("Business connection is unavailable."); return { customer_id: "c1", parent: "accounts/1", google_subject: "s1" }; },
}));
import { needsYou } from "@/lib/needs-you";

const actor = { kind: "customer" as const, email: "owner@example.com" };
function fakeDb() {
  const calls: { text: string; values: unknown[] }[] = [];
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?"); calls.push({ text, values });
    if (text.includes("FROM local_issues")) return Promise.resolve([{ id: "i1", title: "Add holiday hours" }]);
    if (text.includes("AS scanned")) return Promise.resolve([{ scanned: true, reviewed: false, scheduled: true, first_post: false }]);
    if (text.includes("AS waiting")) return Promise.resolve([{ waiting: 7, failed: 1, review_drafts: 2 }]);
    return Promise.resolve([{ id: "p1", summary: "Full groom", scheduled_at: "2026-12-18T15:00:00Z", version: 2, source: "agent", post_type: "STANDARD", auto_approve_at: null }]);
  };
  return { sql, calls };
}

describe("Needs you", () => {
  it("collects what waits on the client for one location, scoped to its owner", async () => {
    const db = fakeDb();
    const needs = await needsYou(actor, "b1", db.sql as never);
    expect(needs).toMatchObject({ waitingPosts: 7, failedPosts: 1, reviewDrafts: 2, profileFixes: [{ id: "i1", title: "Add holiday hours" }] });
    expect(needs.posts.map((p) => p.id)).toEqual(["p1"]);
    expect(needs.setup).toEqual({ scanned: true, reviewed: false, scheduled: true, firstPost: false });
    expect(db.calls).toHaveLength(4);
    expect(db.calls.find((c) => c.text.includes("AS scanned"))?.values).toEqual(expect.arrayContaining(["b1", "c1"]));
    for (const call of db.calls) expect(call.values).toContain("b1");
    expect(db.calls.find((c) => c.text.includes("FROM local_issues"))?.values).toEqual(expect.arrayContaining(["c1", "accounts/1", "s1"]));
    expect(db.calls.find((c) => c.text.includes("AS waiting"))?.text).toContain("NOT r.suspected_spam");
  });

  it("refuses locations the account doesn't own", async () => {
    await expect(needsYou(actor, "other", fakeDb().sql as never)).rejects.toThrow(/unavailable/);
  });
});
