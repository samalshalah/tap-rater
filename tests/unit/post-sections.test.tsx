import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { postSections } from "@/components/account/google-profile-posts";
import { GooglePostPreview, eventRange } from "@/components/account/google-post-preview";
import type { ProfilePost } from "@/lib/google-business/profile-posts";

const post = (id: string, status: ProfilePost["status"], at: string): ProfilePost => ({ id, summary: id, cta_type: null, cta_url: null, photo_url: null, status, scheduled_at: at, published_at: status === "published" ? at : null, error: null, version: 1, created_at: at });

describe("Posts tab sections", () => {
  it("splits posts into waiting, scheduled and on Google, in a useful order", () => {
    const sections = postSections([
      post("old", "published", "2026-11-01T15:00:00Z"), post("new", "published", "2026-12-01T15:00:00Z"),
      post("fri", "review", "2026-12-18T15:00:00Z"), post("mon", "review", "2026-12-14T15:00:00Z"), post("broken", "failed", "2026-12-20T15:00:00Z"), post("mine", "draft", "2026-12-10T15:00:00Z"),
      post("later", "scheduled", "2026-12-30T15:00:00Z"), post("soon", "scheduled", "2026-12-15T15:00:00Z"), post("now", "publishing", "2026-12-12T15:00:00Z"),
    ]);
    expect(sections.map((s) => [s.title, s.items.map((p) => p.id)])).toEqual([
      ["Waiting for you", ["broken", "mine", "mon", "fri"]],
      ["Scheduled", ["now", "soon", "later"]],
      ["On Google", ["new", "old"]],
    ]);
  });
});

describe("Google post preview", () => {
  it("prints event and offer dates the way Google does", () => {
    expect(eventRange({ title: "Open house", startsOn: "2026-12-20", startTime: "10:00", endTime: "14:30" })).toBe("Dec 20, 10 AM – 2:30 PM");
    expect(eventRange({ title: "Sale", startsOn: "2026-12-01", endsOn: "2026-12-31" })).toBe("Dec 1 – Dec 31");
  });

  it("shows the business, photo, offer details and button", () => {
    const html = renderToStaticMarkup(<GooglePostPreview businessName="Jurassic Bark Grooming" post={{ summary: "20% off your first groom.", photoUrl: "https://jb.example/dog.jpg", postType: "OFFER", event: { title: "20% off first groom", startsOn: "2026-12-01", endsOn: "2026-12-31", code: "WELCOME20", terms: "New customers.", url: "https://jb.example/offer" }, date: null }} />);
    for (const text of ["Jurassic Bark Grooming", "Not posted yet", "20% off first groom", "Dec 1 – Dec 31", "WELCOME20", "Terms: New customers.", "Redeem online", 'src="https://jb.example/dog.jpg"']) expect(html).toContain(text);
    const update = renderToStaticMarkup(<GooglePostPreview businessName="Jurassic Bark Grooming" post={{ summary: "Hi", ctaType: "BOOK", postType: "STANDARD", date: "2026-12-01T15:00:00Z" }} />);
    expect(update).toContain("Book"); expect(update).not.toContain("<img");
  });
});
