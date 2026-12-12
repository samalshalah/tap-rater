import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  livePublishingEnabled: () => true,
  authorizedLink: async (_actor: unknown, id: string) => {
    if (id !== "b1") throw new Error("Business connection is unavailable.");
    return { customer_id: "c1", ai_consent: true, auto_enabled: false, reviews_draft_only: false, settings_version: 7, auto_style: "friendly", reply_delay_minutes: 20, draft_low_stars: false };
  },
}));
import { replyMode, replyTrust, waitingReplies } from "@/lib/waiting-replies";
import { waitingSince } from "@/components/account/reply-batch";

const actor = { kind: "customer" as const, email: "owner@example.com" };
function fakeDb(posted: number) {
  const calls: string[] = [];
  const sql = (strings: TemplateStringsArray) => {
    const text = strings.join("?"); calls.push(text);
    if (text.includes("AS high")) return Promise.resolve([{ high: 3, low: 2, posted }]);
    return Promise.resolve([{ id: "r1", version: 4, stars: "FIVE", name: "Ana", comment: "Great groom", draft: "Thank you, Ana!", written: "2026-11-20T10:00:00Z" }]);
  };
  return { sql, calls };
}

describe("waiting 4–5★ replies", () => {
  it("lists only 4–5★ drafts that count as waiting on Reviews, oldest first, and counts 1–3★ separately", async () => {
    const db = fakeDb(2);
    const result = await waitingReplies(actor, "b1", db.sql as never);
    expect(result).toMatchObject({ mode: "publish", total: 3, lowStars: 2, trust: null, settings: { version: 7, style: "friendly", delayMinutes: 20, lowStars: false } });
    expect(result.replies).toEqual([{ id: "r1", version: 4, stars: 5, name: "Ana", comment: "Great groom", draft: "Thank you, Ana!", written: "2026-11-20T10:00:00Z" }]);
    const list = db.calls.find((c) => c.includes("LIMIT 25"))!;
    expect(list).toContain("IN ('FOUR','FIVE')");
    expect(list).toContain("coalesce(l.initial_import_completed_at,l.consent_at");
    expect(list).toContain("ORDER BY nullif(r.data->>'createTime','')::timestamptz NULLS LAST");
    await expect(waitingReplies(actor, "other", db.sql as never)).rejects.toThrow(/unavailable/);
  });

  it("offers automatic 4–5★ replies after 5 posted by hand, only where they can be switched on", async () => {
    expect((await waitingReplies(actor, "b1", fakeDb(6).sql as never)).trust).toEqual({ posted: 6 });
    expect(replyTrust({ ai_consent: true, auto_enabled: true }, "publish", 9)).toBeNull();
    expect(replyTrust({ ai_consent: false, auto_enabled: false }, "publish", 9)).toBeNull();
    expect(replyTrust({ ai_consent: true, auto_enabled: false }, "approve", 9)).toBeNull();
    expect(replyTrust({ ai_consent: true, auto_enabled: false }, "publish", 4)).toBeNull();
  });

  it("approves instead of posting on draft-only packages, and posts nothing while publishing is off", () => {
    expect(replyMode({ reviews_draft_only: true }, true)).toBe("approve");
    expect(replyMode({ reviews_draft_only: false }, true)).toBe("publish");
    expect(replyMode({ reviews_draft_only: false }, false)).toBe("off");
  });

  it("marks replies waiting two weeks or more", () => {
    const now = Date.parse("2026-12-12T12:00:00Z");
    expect(waitingSince("2026-11-20T10:00:00Z", now)).toMatch(/^Waiting since .+ · 22 days$/);
    expect(waitingSince("2026-12-05T10:00:00Z", now)).toMatch(/^Written /);
    expect(waitingSince(null, now)).toBe("");
  });
});
