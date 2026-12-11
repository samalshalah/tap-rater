import { describe, expect, it, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({ links: {} as Record<string, { enabled: boolean; customer_id: string; business_name: string }> }));
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { const link = m.links[id]; if (!link) throw new Error("Business connection is unavailable."); return link; },
}));
import { industryDays, industryFor, planSlots, shoppingDays, specialPosts } from "@/lib/post-agent/calendar";
import { briefTopics, nextTopic } from "@/lib/post-agent/topics";
import { draftProblem, planLocation, type PostFacts } from "@/lib/post-agent/agent";
import { keywordUse } from "@/lib/post-agent/results";
import { localPostEvent } from "@/lib/google-business/client";
import { postMutation, validatePost } from "@/lib/google-business/profile-posts";
import { photoKey } from "@/lib/post-brief/site-scan";
import { publishQueuedPhotos, photosPerWeek } from "@/lib/google-business/profile-photos";
import { briefChoicesSchema, siteBriefSchema } from "@/lib/post-brief/brief";

const id = "0183c8fb-0000-4000-8000-000000000001";
beforeEach(() => { m.links = { [id]: { enabled: true, customer_id: "c1", business_name: "Jurassic Bark" } }; });

const site = siteBriefSchema.parse({
  summary: "A dog grooming studio.", tone: "friendly", cities: ["Winchester, VA"], keywords: ["dog grooming in Winchester"],
  services: [{ name: "Full Groom", url: "https://jb.example/full/", description: "Bath, haircut and nails." }, { name: "Nail Trimming" }],
});

describe("special days", () => {
  it("adds shopping and industry days, and never posts two special days back to back", () => {
    expect(Object.fromEntries(shoppingDays(2026).map((d) => [d.key, d.day]))).toMatchObject({ "mothers-day": "2026-05-10", "fathers-day": "2026-06-21", "small-business-saturday": "2026-11-28" });
    expect(industryFor("Dental clinic in Fairfax")).toBe("dental");
    expect(industryFor("Jurassic Bark Grooming")).toBe("pet");
    expect(industryFor("Law office")).toBeNull();
    expect(industryDays(2026, "pet").map((d) => d.key)).toEqual(["national-pet-day", "national-dog-day"]);
    // Thanksgiving posts Monday Nov 23; Small Business Saturday (Nov 28) posts 2 days ahead, on Thanksgiving itself.
    const fall = specialPosts([2026], { federal: true, shopping: true }).filter((p) => p.day >= "2026-11-20" && p.day <= "2026-11-30");
    expect(fall.map((p) => `${p.day} ${p.holiday.key}`)).toEqual(["2026-11-23 thanksgiving", "2026-11-26 small-business-saturday"]);
    // New Year's Eve (posted Dec 29) would land on New Year's Day's post, so it moves to Dec 31.
    const winter = specialPosts([2026, 2027], { federal: true, shopping: true }).filter((p) => p.day >= "2026-12-20" && p.day <= "2027-01-02");
    expect(winter.map((p) => `${p.day} ${p.holiday.key}`)).toEqual(["2026-12-22 christmas", "2026-12-29 new-year", "2026-12-31 new-years-eve"]);
    expect(planSlots("weekly", "2026-04-01", "2026-04-15", { federal: true, industry: "pet" }).find((s) => s.holiday)?.holiday?.key).toBe("national-pet-day");
    expect(planSlots("weekly", "2026-02-10", "2026-02-15", { federal: true, shopping: false }).some((s) => s.holiday?.key === "valentines")).toBe(false);
  });
});

describe("post topics", () => {
  it("events show from 3 weeks before and go first; offers carry their coupon code; tips and real reviews join the rotation", () => {
    const choices = briefChoicesSchema.parse({
      offers: [{ title: "20% off first groom", details: "New customers.", code: "WELCOME20" }],
      events: [{ title: "Puppy open house", startsOn: "2026-12-20", startTime: "10:00", endTime: "14:00" }],
    });
    const reviews = [{ id: "r1", text: "They were so gentle with my anxious doodle and she came home looking amazing. Highly recommend this team!" }, { id: "r2", text: "Great." }];
    expect(briefTopics(site, choices, "2026-11-25", reviews).some((t) => t.kind === "event")).toBe(false);
    const topics = briefTopics(site, choices, "2026-12-01", reviews);
    expect(topics.map((t) => t.kind)).toEqual(["event", "offer", "service", "service", "tip", "review"]);
    expect(topics[0].event).toMatchObject({ title: "Puppy open house", startsOn: "2026-12-20", endsOn: "2026-12-20", startTime: "10:00" });
    expect(topics[1].event).toMatchObject({ code: "WELCOME20", startsOn: "2026-12-01", endsOn: "2026-12-31" });
    expect(nextTopic(topics, [], "2026-12-01")?.kind).toBe("event");
    expect(nextTopic(topics, [{ key: topics[0].key, day: "2026-11-30" }], "2026-12-01")?.kind).toBe("offer");
    expect(briefTopics(site, choices, "2026-12-21", reviews).some((t) => t.kind === "event")).toBe(false);
  });
});

describe("draft checks", () => {
  const facts = (extra: Partial<PostFacts> = {}): PostFacts => ({
    businessName: "Jurassic Bark", city: "Winchester", summary: "", tone: "", highlights: [], neverMention: [], notes: "",
    topic: { key: "service:full groom", kind: "service", name: "Full Groom", details: "Bath and cut.", url: "", price: "" }, keyword: "", buttonLabel: "", ...extra,
  });
  const body = "Our Full Groom gives your dog a calm bath, a careful haircut and tidy finishing touches, so every pup heads home clean, comfortable and happy.";
  it("reject competitor names, guarantees, health claims and misquoted reviews", () => {
    expect(draftProblem(body, facts())).toBe("");
    expect(draftProblem(`${body} Better than Happy Paws Spa.`, facts({ competitors: ["Happy Paws Spa"] }))).toBe("competitor name");
    expect(draftProblem(`${body} Satisfaction guaranteed.`, facts())).toBe("guarantee");
    expect(draftProblem(`${body} Painless cleanings for the whole family.`, facts({ industry: "dental" }))).toBe("health claim");
    expect(draftProblem(`${body} Painless cleanings for the whole family.`, facts({ industry: "pet" }))).toBe("");
    const review = { key: "review:r1", kind: "review" as const, name: "What a customer said", details: "They were so gentle with my anxious doodle and she came home looking amazing.", url: "", price: "" };
    expect(draftProblem(`${body} One customer said: "They were so gentle with my anxious doodle."`, facts({ topic: review }))).toBe("");
    expect(draftProblem(`${body} One customer said: "Best groomer in all of Virginia, five stars!"`, facts({ topic: review }))).toBe("review misquoted");
  });
});

function fakeDb(answers: { match: string; rows: unknown[] }[]) {
  const calls: { text: string; values: unknown[] }[] = [];
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?"); calls.push({ text, values });
    return Promise.resolve(answers.find((a) => text.includes(a.match))?.rows ?? []);
  };
  return { sql, calls };
}

describe("agent event and offer posts", () => {
  it("go to Google as Event and Offer posts; offers use Google's own button", async () => {
    const choices = { offers: [{ title: "20% off first groom", details: "New customers.", code: "WELCOME20", url: "https://jb.example/offer" }], events: [{ title: "Puppy open house", startsOn: "2026-12-22" }] };
    const row = { business_id: id, customer_id: "c1", enabled: true, cadence: "three_a_week", approval: "approve", post_hour: 10, time_zone: "America/New_York", holidays: false, cta_type: "LEARN_MORE",
      business_name: "Jurassic Bark", address: "", website: "https://jb.example/", scan_status: "ready", site, choices, observed: {} };
    const db = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [row] }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    const write = vi.fn(async () => "x".repeat(150));
    await planLocation(id, db.sql as never, { now: () => new Date("2026-12-07T12:00:00Z"), write });
    const inserts = db.calls.filter((c) => c.text.includes("INSERT INTO google_profile_posts"));
    expect(inserts[0].text).toContain("post_type,post_event");
    expect(inserts.slice(0, 2).map((c) => c.values[11])).toEqual(["EVENT", "OFFER"]);
    expect(JSON.parse(String(inserts[0].values[12]))).toMatchObject({ title: "Puppy open house", startsOn: "2026-12-22" });
    expect(JSON.parse(String(inserts[1].values[12]))).toMatchObject({ code: "WELCOME20", url: expect.stringContaining("utm_campaign=gbp_post") });
    expect(inserts[1].values.slice(3, 5)).toEqual([null, null]);
    expect(inserts[2].values[11]).toBe("STANDARD");
  });

  it("are sent with Google's event schedule and offer fields", () => {
    expect(localPostEvent("EVENT", { title: "Puppy open house", startsOn: "2026-12-22", endsOn: "", startTime: "10:00", endTime: "14:30" })).toEqual({
      event: { title: "Puppy open house", schedule: { startDate: { year: 2026, month: 12, day: 22 }, endDate: { year: 2026, month: 12, day: 22 }, startTime: { hours: 10, minutes: 0, seconds: 0, nanos: 0 }, endTime: { hours: 14, minutes: 30, seconds: 0, nanos: 0 } } },
    });
    expect(localPostEvent("OFFER", { title: "20% off", startsOn: "2026-12-01", endsOn: "2026-12-31", code: "WELCOME20", terms: "New customers.", url: "https://jb.example/offer" })).toMatchObject({
      offer: { couponCode: "WELCOME20", termsConditions: "New customers.", redeemOnlineUrl: "https://jb.example/offer" },
    });
  });

  it("hand-written event and offer posts need a title and dates, and offers have no button", () => {
    const base = postMutation.parse({ action: "savePost", businessId: id, summary: "Hi", ctaType: null, ctaUrl: null, photoUrl: null, scheduledAt: null }) as Extract<ReturnType<typeof postMutation.parse>, { action: "savePost" }>;
    expect(() => validatePost(base)).not.toThrow();
    expect(() => validatePost({ ...base, postType: "EVENT", event: null })).toThrow(/title and dates/);
    const event = { title: "Open house", startsOn: "2026-12-22", endsOn: "2026-12-20", startTime: "", endTime: "", code: "", terms: "", url: "" };
    expect(() => validatePost({ ...base, postType: "EVENT", event })).toThrow(/end date is before/);
    expect(() => validatePost({ ...base, postType: "OFFER", ctaType: "BOOK", ctaUrl: "https://jb.example/", event: { ...event, endsOn: "" } })).toThrow(/View offer/);
  });
});

describe("photos and results", () => {
  it("treat resized copies of a website photo as one photo", () => {
    expect(photoKey("https://jb.example/wp-content/dog-300x200.jpg?ver=2")).toBe(photoKey("https://jb.example/wp-content/dog.jpg"));
    expect(photoKey("https://jb.example/a/dog@2x.png")).toBe(photoKey("https://jb.example/a/dog.png"));
    expect(photoKey("https://jb.example/dog-2.jpg")).not.toBe(photoKey("https://jb.example/dog.jpg"));
  });

  it("send at most 3 photos per location per week to Google", async () => {
    const db = fakeDb([]);
    await publishQueuedPhotos(db.sql as never, (async () => ({})) as never, true);
    expect(photosPerWeek).toBe(3);
    expect(db.calls[0].text).toContain("turn+sent<=");
    expect(db.calls[0].values).toContain(3);
  });

  it("count how many posts used each keyword", () => {
    expect(keywordUse(["Dog grooming in Winchester", "cat grooming"], ["Best dog grooming in Winchester!", "DOG GROOMING IN WINCHESTER again", "Nails"])).toEqual([
      { keyword: "Dog grooming in Winchester", posts: 2 }, { keyword: "cat grooming", posts: 0 },
    ]);
  });
});
