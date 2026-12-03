import { describe, expect, it, vi } from "vitest";
import {
  composeReviewRequest, deliverReviewRequests, openReviewRequest, parseRecipients, queueReviewRequests, senderFor, trackedLinks, unsubscribeReviewRequest,
} from "@/lib/review-requests";
import { ensureReviewUrl, savedReviewUrl } from "@/lib/review-tools-core";

const location = { id: "b1", business_name: "Jurassic Bark", address: "1 Main St", google_place_id: "ChIJabc123xyz", google_review_url: null, owner_email: "owner@example.com", owner: "o1", parent: "accounts/1/locations/2" };
const query = (call: unknown[]) => (call[0] as string[]).join("?");

describe("review requests", () => {
  it("reads a pasted customer list", () => {
    const { recipients, invalid } = parseRecipients("Jane Smith, Jane@Example.com\n\nsam@example.com\nBob <bob@example.org>\nnot an email");
    expect(recipients).toEqual([{ name: "Jane Smith", email: "jane@example.com" }, { name: "", email: "sam@example.com" }, { name: "Bob", email: "bob@example.org" }]);
    expect(invalid).toEqual(["not an email"]);
  });

  it("writes an escaped email that asks every customer the same way, with an unsubscribe link", () => {
    const { subject, html } = composeReviewRequest({ business: "Bark & Co", address: "1 Main St", name: "Jane <b>Smith</b>", message: "", reviewLink: "https://taprater.com/api/review-request/t", unsubscribeLink: "https://taprater.com/review-request/t" });
    expect(subject).toBe("How was your visit to Bark & Co?");
    expect(html).toContain("Hi Jane,");
    expect(html).toContain("Bark &amp; Co");
    expect(html).not.toContain("<b>Smith</b>");
    expect(html).toContain('href="https://taprater.com/api/review-request/t"');
    expect(html).toContain("Unsubscribe from Bark &amp; Co review emails");
    expect(html).toContain("1 Main St");
    expect(composeReviewRequest({ business: "X", name: "", message: "Hello", reviewLink: "https://a", unsubscribeLink: "https://b", reminder: true }).subject).toBe("A quick reminder from X");
  });

  it("sends as the business, through Tap Rater's own address", () => {
    expect(senderFor('Bark "Best" <Co>', { RESEND_FROM_EMAIL: "Tap Rater <notifications@taprater.com>" })).toBe('"Bark Best Co via Tap Rater" <notifications@taprater.com>');
    expect(trackedLinks("abc", "https://taprater.com").oneClick).toBe("https://taprater.com/api/review-request/abc?unsubscribe=1");
  });

  it("uses the saved review link, or asks Google for the Place ID once and saves it", async () => {
    expect(savedReviewUrl({ google_place_id: "ChIJabc123xyz", google_review_url: null })).toBe("https://search.google.com/local/writereview?placeid=ChIJabc123xyz");
    const sql = vi.fn().mockResolvedValue([]);
    const makeClient = vi.fn().mockResolvedValue({ getMapAnchor: vi.fn().mockResolvedValue({ placeId: "ChIJnew1234567" }) });
    const url = await ensureReviewUrl({ ...location, google_place_id: null }, sql as never, makeClient);
    expect(url).toBe("https://search.google.com/local/writereview?placeid=ChIJnew1234567");
    expect(query(sql.mock.calls[0])).toContain("google_place_id IS NULL");
    expect(await ensureReviewUrl({ ...location, google_place_id: null, owner: null }, sql as never, makeClient)).toBeNull();
  });

  it("skips duplicates, unsubscribed and recently asked customers, and respects the daily limit", async () => {
    const sql = vi.fn()
      .mockResolvedValueOnce([location])                                   // toolLocation
      .mockResolvedValueOnce([{ email: "b@x.com", why: "optout" }, { email: "c@x.com", why: "recent" }])
      .mockResolvedValueOnce([{ n: 199 }])                                 // 199 already today → room for 1
      .mockResolvedValueOnce([{ request_message: "Thanks!" }])
      .mockResolvedValueOnce([{ id: "r1" }]);                              // insert
    const deliver = vi.fn().mockResolvedValue({ sent: 1, failed: 0 });
    const result = await queueReviewRequests({ kind: "customer", email: "owner@example.com" }, "b1", {
      recipients: [{ name: "A", email: "a@x.com" }, { name: "A again", email: "A@x.com" }, { name: "B", email: "b@x.com" }, { name: "C", email: "c@x.com" }, { name: "D", email: "d@x.com" }, { name: "Bad", email: "nope" }],
    }, sql as never, undefined, deliver);
    expect(result).toEqual({ queued: 1, sent: 1, skipped: { invalid: 1, duplicate: 1, optedOut: 1, recent: 1, overLimit: 1 } });
    const insert = sql.mock.calls[4];
    expect(query(insert)).toContain("INSERT INTO review_requests");
    expect(JSON.parse(insert[4] as string)).toEqual([{ name: "A", email: "a@x.com" }]);
    expect(deliver).toHaveBeenCalledWith(sql, { limit: 10, businessId: "b1" });
  });

  it("refuses to send without a review link", async () => {
    const sql = vi.fn().mockResolvedValueOnce([{ ...location, google_place_id: null, owner: null }]);
    await expect(queueReviewRequests({ kind: "customer", email: "owner@example.com" }, "b1", { recipients: [{ name: "", email: "a@x.com" }] }, sql as never)).rejects.toThrow("no Google review link");
  });

  it("delivers claimed requests once and records what happened", async () => {
    const row = { id: "r1", business_id: "b1", customer_name: "Jane", email: "jane@x.com", token: "a".repeat(64), message: "", business_name: "Jurassic Bark", address: null,
      google_place_id: "ChIJabc123xyz", google_review_url: null, owner_email: "owner@example.com", opted_out: false, allowed: true };
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([row, { ...row, id: "r2", opted_out: true }]).mockResolvedValue([]);
    const send = vi.fn().mockResolvedValue({ sent: true });
    expect(await deliverReviewRequests(sql as never, { send })).toEqual({ sent: 1, failed: 1 });
    expect(query(sql.mock.calls[1])).toContain("FOR UPDATE SKIP LOCKED");
    expect(send).toHaveBeenCalledTimes(1);
    const email = send.mock.calls[0][0];
    expect(email).toMatchObject({ to: "jane@x.com", replyTo: "owner@example.com", subject: "How was your visit to Jurassic Bark?" });
    expect(email.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(query(sql.mock.calls[2])).toContain("status='sent'");
    expect(sql.mock.calls[3]).toContain("unsubscribed");
  });

  it("opens Google from the email link and unsubscribes by token only", async () => {
    expect(await openReviewRequest("bad", vi.fn() as never)).toBeNull();
    const sql = vi.fn().mockResolvedValueOnce([{ google_place_id: "ChIJabc123xyz", google_review_url: null }]);
    expect(await openReviewRequest("a".repeat(64), sql as never)).toBe("https://search.google.com/local/writereview?placeid=ChIJabc123xyz");
    expect(query(sql.mock.calls[0])).toContain("coalesce(r.clicked_at, now())");
    expect(await unsubscribeReviewRequest("x", vi.fn() as never)).toBe(false);
    expect(await unsubscribeReviewRequest("b".repeat(64), vi.fn().mockResolvedValueOnce([{ email: "a@x.com" }]) as never)).toBe(true);
  });
});
