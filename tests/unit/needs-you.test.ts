import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { if (id !== "b1") throw new Error("Business connection is unavailable."); return { customer_id: "c1", parent: "accounts/1", google_subject: "s1" }; },
}));
import { needsYou, needsYouAll, trustFrom } from "@/lib/needs-you";

const actor = { kind: "customer" as const, email: "owner@example.com" };
function fakeDb(agent: Record<string, unknown> = { enabled: true, approval: "approve", recent: [true, true] }) {
  const calls: { text: string; values: unknown[] }[] = [];
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?"); calls.push({ text, values });
    if (text.includes("FROM local_issues")) return Promise.resolve([{ id: "i1", title: "Add holiday hours" }]);
    if (text.includes("AS scanned")) return Promise.resolve([{ scanned: true, reviewed: false, scheduled: true, first_post: false }]);
    if (text.includes("AS recent")) return Promise.resolve([agent]);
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
    expect(db.calls).toHaveLength(5);
    expect(needs.trust).toBeNull();
    expect(db.calls.find((c) => c.text.includes("AS scanned"))?.values).toEqual(expect.arrayContaining(["b1", "c1"]));
    for (const call of db.calls) expect(call.values).toContain("b1");
    expect(db.calls.find((c) => c.text.includes("FROM local_issues"))?.values).toEqual(expect.arrayContaining(["c1", "accounts/1", "s1"]));
    expect(db.calls.find((c) => c.text.includes("AS waiting"))?.text).toContain("NOT r.suspected_spam");
    // Same rule as Reviews > "Replies to review": not drafts left on old imported reviews.
    expect(db.calls.find((c) => c.text.includes("AS waiting"))?.text).toContain("coalesce(l.initial_import_completed_at,l.consent_at");
  });

  it("offers automatic posting only after the last 3+ AI posts were approved unchanged, while the client still approves each one", async () => {
    expect((await needsYou(actor, "b1", fakeDb({ enabled: true, approval: "approve", recent: [true, true, true] }).sql as never)).trust).toEqual({ approvedUnchanged: 3 });
    expect(trustFrom({ enabled: true, approval: "approve", recent: [true, false, true, true] })).toBeNull();
    expect(trustFrom({ enabled: true, approval: "auto_48h", recent: [true, true, true] })).toBeNull();
    expect(trustFrom({ enabled: false, approval: "approve", recent: [true, true, true] })).toBeNull();
    expect(trustFrom(undefined)).toBeNull();
  });

  it("lists every location the client owns in a fixed number of queries, only those with something waiting", async () => {
    const calls: { text: string; values: unknown[] }[] = [];
    const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join("?"); calls.push({ text, values });
      if (text.includes("FROM google_review_links")) return Promise.resolve([
        { business_id: "b1", business_name: "Bark East", customer_id: "c1", parent: "accounts/1", google_subject: "s1" },
        { business_id: "b2", business_name: "Bark West", customer_id: "c1", parent: "accounts/1", google_subject: "s1" },
        { business_id: "b3", business_name: "Bark North", customer_id: "c1", parent: "accounts/1", google_subject: "s1" }]);
      if (text.includes("status='review'")) return Promise.resolve([
        { business_id: "b1", customer_id: "c1", id: "p1", summary: "Groom", scheduled_at: null, version: 1, source: "agent", post_type: "STANDARD", auto_approve_at: null, photo_url: "https://x/p.jpg" },
        { business_id: "b2", customer_id: "someone-else", id: "p9", summary: "Not theirs", scheduled_at: null, version: 1, source: "manual", post_type: "STANDARD", auto_approve_at: null, photo_url: null }]);
      if (text.includes("status='failed'")) return Promise.resolve([]);
      if (text.includes("FROM google_live_reviews")) return Promise.resolve([{ business_id: "b2", n: 3 }]);
      if (text.includes("FROM local_issues")) return Promise.resolve([{ business_id: "b1", customer_id: "c1", parent: "accounts/1", google_subject: "other", id: "i9", title: "Wrong account" }]);
      return Promise.resolve([]);
    };
    const inbox = await needsYouAll(actor, sql as never);
    expect(inbox.locationCount).toBe(3);
    expect(inbox.locations.map((l) => [l.name, l.waitingPosts, l.reviewDrafts, l.profileFixes.length])).toEqual([["Bark East", 1, 0, 0], ["Bark West", 0, 3, 0]]);
    expect(inbox.locations[0].posts[0]).toEqual(expect.objectContaining({ id: "p1", photo_url: "https://x/p.jpg" }));
    expect(inbox.locations[0].posts[0]).not.toHaveProperty("business_id");
    expect(calls).toHaveLength(5);
    expect(calls[0].values).toContain("owner@example.com");
    expect(calls.find((c) => c.text.includes("FROM google_live_reviews"))?.text).toContain("coalesce(l.initial_import_completed_at,l.consent_at");
    for (const call of calls.slice(1)) expect(call.values).toContainEqual(["b1", "b2", "b3"]);
    expect(await needsYouAll({ kind: "admin" }, sql as never)).toEqual({ locations: [], locationCount: 0 });
  });

  it("refuses locations the account doesn't own", async () => {
    await expect(needsYou(actor, "other", fakeDb().sql as never)).rejects.toThrow(/unavailable/);
  });
});
