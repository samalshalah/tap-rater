import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NeedsList, needsCount, overviewLine } from "@/components/account/needs-you";

const post = (id: string, photo_url: string | null) => ({ id, summary: `Post ${id}`, scheduled_at: "2026-12-18T15:00:00Z", version: 1, source: "agent", post_type: "STANDARD", auto_approve_at: null, photo_url });
const base = { posts: [post("p1", "https://example.com/dog.jpg"), post("p2", null)], waitingPosts: 2, failedPosts: 0, profileFixes: [], reviewDrafts: 1 };
const html = (extra: object = {}) => renderToStaticMarkup(createElement(NeedsList, { needs: base, businessId: "b1", postsEndpoint: "/api/x", onOpen: () => {}, onChanged: () => {}, ...extra }));

describe("Needs you list", () => {
  it("shows the post's photo when it has one", () => {
    const out = html();
    expect(out).toContain('src="https://example.com/dog.jpg"');
    expect(out.match(/<img/g)).toHaveLength(1);
  });

  it("offers Approve all only when more than one post is waiting", () => {
    expect(html()).toContain("Approve all 2");
    expect(renderToStaticMarkup(createElement(NeedsList, { needs: { ...base, posts: [base.posts[0]], waitingPosts: 1 }, businessId: "b1", postsEndpoint: "/api/x", onOpen: () => {}, onChanged: () => {} }))).not.toContain("Approve all");
  });

  it("suggests automatic posting only when asked to, with both choices", () => {
    expect(html()).not.toContain("without changes");
    const out = html({ trust: { approvedUnchanged: 4 }, onTrust: async () => "" });
    expect(out).toContain("You approved your last 4 AI posts without changes.");
    expect(out).toContain("Turn on");
    expect(out).toContain("Not now");
  });

  it("counts each post plus one per other kind of item", () => {
    expect(needsCount(base)).toBe(3);
    expect(needsCount(base, 2)).toBe(4);
  });
});

describe("Overview line", () => {
  const loc = (extra: object) => ({ businessId: "b", name: "B", posts: [], waitingPosts: 0, failedPosts: 0, profileFixes: [], reviewDrafts: 0, ...extra });
  it("names posts and profile suggestions, leaving review replies to their own line", () => {
    expect(overviewLine([loc({ waitingPosts: 4, profileFixes: [{ id: "i", title: "Hours" }] })])).toBe("4 posts to approve and 1 profile suggestion");
    expect(overviewLine([loc({ waitingPosts: 1 }), loc({ failedPosts: 2 }), loc({ reviewDrafts: 9 })])).toBe("1 post to approve and 2 posts that couldn't go to Google across 2 locations");
    expect(overviewLine([loc({ reviewDrafts: 9 })])).toBe("");
  });
});
