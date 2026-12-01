import { describe, expect, it, vi } from "vitest";
const link = vi.hoisted(() => ({ enabled: true, customer_id: "c1", parent: "accounts/1/locations/2", google_subject: "g", owner: "o", business_name: "Bingo Tires" }));
vi.mock("@/lib/google-business/live-review-core", async (original) => ({ ...await original<object>(), authorizedLink: async () => link, reserveAi: async () => undefined }));
import { mutatePost, postText, publishDuePosts, validatePost, writeProfilePost } from "@/lib/google-business/profile-posts";
import { mutatePhoto, publishQueuedPhotos } from "@/lib/google-business/profile-photos";

const id = "0183c8fb-0000-4000-8000-000000000000";
const save = (extra: object = {}) => ({ action: "savePost" as const, businessId: id, summary: "Fall tire check is here.", ctaType: null, ctaUrl: null, photoUrl: null, scheduledAt: null, ...extra });

describe("Google Posts", () => {
  it("checks button links and the schedule window", () => {
    expect(() => validatePost(save({ ctaType: "BOOK" }))).toThrow(/Add a link/);
    expect(() => validatePost(save({ ctaType: "CALL", ctaUrl: "https://x.com" }))).toThrow(/doesn't need a link/);
    expect(() => validatePost(save({ ctaUrl: "https://x.com" }))).toThrow(/Choose a button/);
    const now = Date.parse("2026-11-28T12:00:00Z");
    expect(() => validatePost(save({ scheduledAt: "2026-11-28T12:02:00Z" }), now)).toThrow(/at least 5 minutes/);
    expect(() => validatePost(save({ scheduledAt: "2028-01-01T00:00:00Z" }), now)).toThrow(/within the next year/);
    expect(() => validatePost(save({ ctaType: "ORDER", ctaUrl: "https://bingo.example/order", scheduledAt: "2026-11-29T12:00:00Z" }), now)).not.toThrow();
  });

  it("saves drafts and scheduled posts for the signed-in account's location", async () => {
    const sql = vi.fn().mockResolvedValue([{ id, version: 1 }]);
    expect(await mutatePost({ kind: "customer", email: "owner@example.com" }, save(), sql as never)).toMatchObject({ saved: true, status: "draft" });
    const insert = sql.mock.calls[0];
    expect(insert[0].join("?")).toContain("INSERT INTO google_profile_posts");
    expect(insert.slice(1)).toContain("c1");
  });

  it("writes a post with AI from profile facts only", async () => {
    const run = vi.fn().mockResolvedValue({ response: JSON.stringify({ text: "Winter is coming. Stop by for a free tire pressure check this week." }) });
    const text = await writeProfilePost({ businessName: "Bingo Tires", categories: "Tire shop", description: "Family tire shop", topic: "free tire check" }, undefined, run);
    expect(text).toContain("tire pressure");
    const prompt = JSON.stringify(run.mock.calls[0][1]);
    expect(prompt).toContain("untrusted source material");
    expect(prompt).toContain("no phone numbers, prices");
  });

  it("unwraps the AI's JSON so the post never shows {\"text\": ...}", () => {
    expect(postText('{"text": "Holiday season is here.\nBook your groom today."}')).toBe("Holiday season is here.\nBook your groom today.");
    expect(postText('```json\n{"text": "Fresh cuts all week."}\n```')).toBe("Fresh cuts all week.");
    expect(postText('{"text": "Cut off mid sentence')).toBe("Cut off mid sentence");
    expect(postText({ text: "Already an object." })).toBe("Already an object.");
    expect(postText("Plain text post.")).toBe("Plain text post.");
  });

  it("while paused, only posts scheduled by preview accounts go to Google", async () => {
    const sql = vi.fn().mockResolvedValue([]), makeClient = vi.fn();
    expect(await publishDuePosts(sql as never, makeClient, false)).toEqual({ published: 0, paused: true });
    for (const call of sql.mock.calls) expect(call[0].join("?")).toContain("c.feature_preview");
    expect(sql.mock.calls.flatMap((c) => c.slice(1))).toContain(false);
    expect(makeClient).not.toHaveBeenCalled();
  });

  it("never adds photos to Google if Google Profile is switched off again", async () => {
    const sql = vi.fn(), makeClient = vi.fn();
    expect(await publishQueuedPhotos(sql as never, makeClient, false)).toEqual({ published: 0, paused: true });
    expect(sql).not.toHaveBeenCalled();
    expect(makeClient).not.toHaveBeenCalled();
  });

  it("released: queues a saved photo for Google", async () => {
    const sql = vi.fn().mockResolvedValue([{ id }]);
    expect(await mutatePhoto({ kind: "customer", email: "owner@example.com" }, { action: "addPhotoToGoogle", businessId: id, id }, sql as never)).toEqual({ queued: true });
    expect(sql.mock.calls[0][0].join("?")).toContain("status='queued'");
  });
});
