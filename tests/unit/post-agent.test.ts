import { describe, expect, it, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({ links: {} as Record<string, { enabled: boolean; customer_id: string; business_name: string }> }));
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { const link = m.links[id]; if (!link) throw new Error("Business connection is unavailable."); return link; },
}));
import { addDays, federalHolidays, localDay, planSlots, postsOn, taggedLink, zonedTime } from "@/lib/post-agent/calendar";
import { briefTopics, holidayTopic, keywordFor, nextTopic, type Topic } from "@/lib/post-agent/topics";
import { draftProblem, planLocation, runDuePostAgents, savePostAgent, writeAgentPost, defaultAgentSettings, type PostFacts } from "@/lib/post-agent/agent";
import { mutatePost } from "@/lib/google-business/profile-posts";
import { briefChoicesSchema, siteBriefSchema } from "@/lib/post-brief/brief";

const id = "0183c8fb-0000-4000-8000-000000000001", post = "0183c8fb-0000-4000-8000-0000000000aa";
const actor = { kind: "customer" as const, email: "owner@example.com" };
beforeEach(() => { m.links = { [id]: { enabled: true, customer_id: "c1", business_name: "Jurassic Bark" } }; });

describe("post calendar", () => {
  it("knows the federal holidays, including the moving ones", () => {
    const days = (year: number) => Object.fromEntries(federalHolidays(year).map((h) => [h.key, h.day]));
    expect(days(2026)).toMatchObject({ mlk: "2026-01-19", presidents: "2026-02-16", memorial: "2026-05-25", labor: "2026-09-07", columbus: "2026-10-12", thanksgiving: "2026-11-26", christmas: "2026-12-25" });
    expect(days(2027)).toMatchObject({ mlk: "2027-01-18", memorial: "2027-05-31", thanksgiving: "2027-11-25" });
    expect(federalHolidays(2026).find((h) => h.key === "memorial")?.mood).toBe("honor");
  });

  it("posts on the cadence's days", () => {
    expect(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-18"].map((d) => postsOn("three_a_week", d))).toEqual([true, false, true, true]);
    expect(postsOn("weekly", "2026-12-15")).toBe(true);
    expect(postsOn("every_other_day", "2026-12-14") !== postsOn("every_other_day", "2026-12-15")).toBe(true);
  });

  it("a holiday post goes up 3 days ahead and replaces any regular post within a day of it", () => {
    const slots = planSlots("three_a_week", "2026-12-18", "2027-01-01", true);
    expect(slots.map((s) => `${s.day}${s.holiday ? ` ${s.holiday.key}` : ""}`)).toEqual([
      "2026-12-18", "2026-12-22 christmas", "2026-12-25", "2026-12-29 new-year", "2027-01-01",
    ]);
    expect(planSlots("three_a_week", "2026-12-18", "2027-01-01", false).some((s) => s.holiday)).toBe(false);
    // Remembrance days post on the day itself.
    expect(planSlots("weekly", "2026-11-09", "2026-11-12", true).map((s) => s.day)).toEqual(["2026-11-11"]);
  });

  it("turns a local posting time into the right instant across daylight saving", () => {
    expect(zonedTime("2026-12-14", 10, "America/New_York").toISOString()).toBe("2026-12-14T15:00:00.000Z");
    expect(zonedTime("2026-07-06", 10, "America/New_York").toISOString()).toBe("2026-07-06T14:00:00.000Z");
    expect(zonedTime("2027-03-14", 10, "America/New_York").toISOString()).toBe("2027-03-14T14:00:00.000Z");
    expect(zonedTime("2026-12-14", 9, "America/Phoenix").toISOString()).toBe("2026-12-14T16:00:00.000Z");
    expect(localDay(new Date("2026-12-15T03:00:00Z"), "America/Los_Angeles")).toBe("2026-12-14");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("tags post links for analytics and keeps tags the site already uses", () => {
    expect(taggedLink("https://jb.example/bath/", "service-Bath Service")).toBe("https://jb.example/bath/?utm_source=google&utm_medium=organic&utm_campaign=gbp_post&utm_content=service-bath-service");
    expect(taggedLink("https://jb.example/?utm_source=gbp", "x")).toContain("utm_source=gbp&");
    expect(taggedLink("http://jb.example/", "x")).toBe("http://jb.example/");
  });
});

const site = siteBriefSchema.parse({
  summary: "A grooming studio.", tone: "friendly", cities: ["Winchester, VA"], highlights: ["Calm handling"],
  keywords: ["dog grooming in Winchester", "nail trimming in Winchester"],
  services: [{ name: "Full Groom", url: "https://jb.example/full/" }, { name: "Nail Trimming", url: "https://jb.example/nails/" }, { name: "Cat Grooming" }],
  faqs: [{ question: "Can I book online?", answer: "Yes." }, { question: "No answer?", answer: "" }],
});

describe("post topics", () => {
  it("come only from the reviewed brief", () => {
    const choices = briefChoicesSchema.parse({
      hidden: ["service:cat grooming"], neverMention: ["nail"], extraServices: ["De-shedding"],
      offers: [{ title: "Holiday bath special", details: "10% off baths.", startsOn: "2026-12-01", endsOn: "2026-12-20" }, { title: "Spring offer", startsOn: "2027-03-01" }],
    });
    expect(briefTopics(site, choices, "2026-12-14").map((t) => t.key)).toEqual([
      "offer:holiday bath special", "service:full groom", "service:de-shedding", "faq:can i book online?", "highlight:calm handling",
    ]);
    expect(briefTopics(site, choices, "2026-12-21").some((t) => t.kind === "offer")).toBe(false);
  });

  it("rotate: a running offer every 14 days, otherwise the topic used longest ago", () => {
    const topics = briefTopics(site, briefChoicesSchema.parse({ offers: [{ title: "Bath special" }] }), "2026-12-14");
    expect(nextTopic(topics, [], "2026-12-14")?.key).toBe("offer:bath special");
    const recent = [{ key: "offer:bath special", day: "2026-12-10" }, { key: "service:full groom", day: "2026-12-08" }];
    expect(nextTopic(topics, recent, "2026-12-14")?.key).toBe("service:nail trimming");
    expect(nextTopic(topics, recent, "2026-12-25")?.key).toBe("offer:bath special");
    const used = topics.filter((t) => t.kind !== "offer").map((t, i) => ({ key: t.key, day: addDays("2026-11-01", i) })).reverse();
    expect(nextTopic(topics.filter((t) => t.kind !== "offer"), used, "2026-12-14")?.key).toBe("service:full groom");
    expect(nextTopic([], [], "2026-12-14")).toBeNull();
  });

  it("pick a search phrase that names the topic", () => {
    const nails: Topic = { key: "service:nail trimming", kind: "service", name: "Nail Trimming", details: "", url: "", price: "" };
    expect(keywordFor(nails, site.keywords, 0)).toBe("nail trimming in Winchester");
    expect(keywordFor({ ...nails, name: "Spa" }, site.keywords, 3)).toBe("nail trimming in Winchester");
    expect(keywordFor(holidayTopic(federalHolidays(2026)[10]), site.keywords, 0)).toBe("");
  });
});

const facts = (extra: Partial<PostFacts> = {}): PostFacts => ({
  businessName: "Jurassic Bark", city: "Winchester", summary: "", tone: "", highlights: [], neverMention: ["Petco"], notes: "",
  topic: { key: "service:full groom", kind: "service", name: "Full Groom", details: "Bath and cut.", url: "", price: "" }, keyword: "dog grooming in Winchester", buttonLabel: "Learn more", ...extra,
});
const good = "Looking for dog grooming in Winchester? Our Full Groom covers a calm bath, a careful haircut and tidy finishing touches, so your dog goes home clean and comfortable.\n\nStop by and see what’s included.";

describe("AI post drafts", () => {
  it("are rejected when they break a posting rule", () => {
    expect(draftProblem(good, facts())).toBe("");
    expect(draftProblem("Too short.", facts())).toBe("too short");
    expect(draftProblem(`${good} Call 540-555-0100.`, facts())).toBe("phone number");
    expect(draftProblem(`${good} https://jb.example`, facts())).toBe("link in text");
    expect(draftProblem(`${good} #grooming`, facts())).toBe("hashtag");
    expect(draftProblem(`${good} Only $45!`, facts())).toBe("price not in brief");
    expect(draftProblem(`${good} Only $45!`, facts({ topic: { ...facts().topic, price: "$45" } }))).toBe("");
    expect(draftProblem(`${good} Get 20% off today.`, facts())).toBe("offer not in brief");
    expect(draftProblem(`${good} Better than petco.`, facts())).toBe("never-mention term");
    expect(draftProblem(`${good} Feel free to stop by.`, facts())).toBe("");
  });

  it("retry once without JSON mode, then give up", async () => {
    const run = vi.fn().mockResolvedValueOnce({ response: { text: "Short." } }).mockResolvedValueOnce({ response: JSON.stringify({ text: good }) });
    expect(await writeAgentPost(facts(), { businessId: id, customerId: "c1", service: "profile_fix" }, run)).toBe(good);
    expect(run.mock.calls.map((call) => "response_format" in (call[1] as object))).toEqual([true, false]);
    const system = (run.mock.calls[0][1] as { messages: { content: string }[] }).messages[0].content;
    expect(system).toContain("Never mention: Petco");
    expect(system).toContain('Never mention the button'); expect(system).not.toContain('tap "Learn more"');
    const bad = vi.fn().mockResolvedValue({ response: { text: "Short." } });
    await expect(writeAgentPost(facts(), { businessId: id, customerId: "c1", service: "profile_fix" }, bad)).rejects.toThrow(/too short/);
  });

  it("for a remembrance day ask for a respectful message with no sales push", async () => {
    const run = vi.fn().mockResolvedValue({ response: { text: good } });
    await writeAgentPost(facts({ topic: holidayTopic(federalHolidays(2026)[8]), buttonLabel: "" }), { businessId: id, customerId: "c1", service: "profile_fix" }, run);
    expect((run.mock.calls[0][1] as { messages: { content: string }[] }).messages[0].content).toContain("no sales language");
  });
});

/** A fake database that answers by query text and records every call. */
function fakeDb(answers: { match: string; rows: unknown[] | ((values: unknown[]) => unknown[]) }[]) {
  const calls: { text: string; values: unknown[] }[] = [];
  const sql = vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?"); calls.push({ text, values });
    const answer = answers.find((a) => text.includes(a.match));
    return answer ? (typeof answer.rows === "function" ? answer.rows(values) : answer.rows) : [];
  });
  return { sql, calls };
}
const agentRow = (extra: object = {}) => ({
  business_id: id, customer_id: "c1", enabled: true, cadence: "three_a_week", approval: "approve", post_hour: 10, time_zone: "America/New_York", holidays: true, cta_type: "LEARN_MORE",
  business_name: "Jurassic Bark", address: "11 Main St, Winchester, VA 22601, USA", website: "https://jb.example/", scan_status: "ready", site, choices: {}, observed: {}, ...extra,
});

describe("planning a location", () => {
  const now = () => new Date("2026-12-18T12:00:00Z");
  const write = vi.fn(async (f: PostFacts) => `Post about ${f.topic.name}. ${good}`);
  beforeEach(() => { write.mockClear(); });

  it("writes up to 4 drafts for open posting days, holidays included, waiting for approval", async () => {
    const db = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow()] }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    expect(await planLocation(id, db.sql as never, { now, write })).toEqual({ written: 4, reason: "ok" });
    const inserts = db.calls.filter((c) => c.text.includes("INSERT INTO google_profile_posts"));
    expect(inserts.map((c) => [c.values[6], c.values[7]])).toEqual([
      ["2026-12-18T15:00:00.000Z", "service:full groom"], ["2026-12-22T15:00:00.000Z", "holiday:christmas:2026"],
      ["2026-12-25T15:00:00.000Z", "service:nail trimming"], ["2026-12-29T15:00:00.000Z", "holiday:new-year:2027"],
    ]);
    expect(inserts.every((c) => c.values[5] === "review" && c.values[9] === null)).toBe(true);
    expect(inserts[0].values[4]).toBe("https://jb.example/full/?utm_source=google&utm_medium=organic&utm_campaign=gbp_post&utm_content=service-full-groom");
    expect(inserts[1].values[4]).toContain("https://jb.example/?utm_source=google");
    expect(write.mock.calls[0][0]).toMatchObject({ city: "Winchester", keyword: "dog grooming in Winchester", buttonLabel: "Learn more" });
    expect(db.calls.at(-1)?.text).toContain("next_plan_at=now()+interval '1 day'");
  });

  it("attaches a library photo that matches the topic, and none to a remembrance-day post", async () => {
    const photos = [{ public_url: "https://taprater.com/api/media/profile-photo/a", label: "Studio", page: "https://jb.example/" }, { public_url: "https://taprater.com/api/media/profile-photo/b", label: "", page: "https://jb.example/full/" }];
    const db = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow()] }, { match: "FROM google_profile_photos p", rows: photos }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    await planLocation(id, db.sql as never, { now, write });
    const inserts = db.calls.filter((c) => c.text.includes("INSERT INTO google_profile_posts"));
    expect(inserts[0].text).toContain("photo_url");
    expect(inserts.map((c) => c.values[10])).toEqual(["https://taprater.com/api/media/profile-photo/b", "https://taprater.com/api/media/profile-photo/a", "https://taprater.com/api/media/profile-photo/b", "https://taprater.com/api/media/profile-photo/a"]);
    const honor = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow()] }, { match: "FROM google_profile_photos p", rows: photos }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    await planLocation(id, honor.sql as never, { now: () => new Date("2026-11-09T12:00:00Z"), write });
    const veterans = honor.calls.find((c) => c.text.includes("INSERT INTO") && c.values[7] === "holiday:veterans:2026");
    expect(veterans?.values.slice(3, 5)).toEqual([null, null]);
    expect(veterans?.values[10]).toBeNull();
  });

  it("skips days already taken, stops at 7 waiting drafts and when the AI allowance runs out", async () => {
    const taken = [{ status: "scheduled", planned: "2026-12-18T15:00:00Z", at: "2026-12-18T15:00:00Z" }, ...Array.from({ length: 6 }, () => ({ status: "review", planned: "2026-12-30T15:00:00Z", at: "2026-12-30T15:00:00Z", agent_topic: "service:full groom" }))];
    const db = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow()] }, { match: "SELECT status,agent_topic", rows: taken }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    expect(await planLocation(id, db.sql as never, { now, write })).toMatchObject({ written: 1 });
    expect(db.calls.filter((c) => c.text.includes("INSERT INTO")).map((c) => c.values[6])).toEqual(["2026-12-22T15:00:00.000Z"]);
    expect(db.calls.at(-1)?.values).toContain(null);
    const broke = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow()] }, { match: "reserve_marketing_units", rows: [{ allowed: false }] }]);
    expect(await planLocation(id, broke.sql as never, { now, write })).toMatchObject({ written: 0, reason: expect.stringMatching(/allowance is used up/) });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("auto modes: scheduled straight away, or approved after 48 hours with posts at least 49 hours out", async () => {
    const auto = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow({ approval: "auto" })] }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    await planLocation(id, auto.sql as never, { now, write });
    expect(auto.calls.filter((c) => c.text.includes("INSERT INTO")).every((c) => c.values[5] === "scheduled")).toBe(true);
    const later = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow({ approval: "auto_48h" })] }, { match: "reserve_marketing_units", rows: [{ allowed: true }] }]);
    await planLocation(id, later.sql as never, { now, write });
    const inserts = later.calls.filter((c) => c.text.includes("INSERT INTO"));
    expect(inserts[0].values[6]).toBe("2026-12-22T15:00:00.000Z");
    expect(inserts.every((c) => c.values[5] === "review" && c.values[9] === "2026-12-20T12:00:00.000Z")).toBe(true);
  });

  it("does nothing useful without a connected location or a scanned brief, and says why", async () => {
    const noBrief = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow({ scan_status: "failed" })] }]);
    expect(await planLocation(id, noBrief.sql as never, { now, write })).toMatchObject({ written: 0, reason: expect.stringMatching(/What the AI knows about you/) });
    m.links[id].enabled = false;
    const stopped = fakeDb([{ match: "FROM location_post_agents a JOIN businesses", rows: [agentRow()] }]);
    expect(await planLocation(id, stopped.sql as never, { now, write })).toMatchObject({ reason: expect.stringMatching(/stopped/) });
    expect(write).not.toHaveBeenCalled();
  });

  it("the job approves drafts whose 48 hours are up and drops ones whose time passed", async () => {
    const db = fakeDb([{ match: "status='scheduled',auto_approve_at=NULL", rows: [{ id: "a" }] }, { match: "status='skipped'", rows: [{ id: "b" }, { id: "c" }] }]);
    expect(await runDuePostAgents(db.sql as never)).toEqual({ approved: 1, expired: 2, planned: 0, written: 0 });
    const missing = vi.fn().mockRejectedValue(Object.assign(new Error("no table"), { code: "42703" }));
    expect(await runDuePostAgents(missing as never)).toMatchObject({ missing: true });
  });
});

describe("agent settings and approval", () => {
  it("can't switch on before the website is scanned; switching off removes unapproved drafts", async () => {
    const unscanned = fakeDb([{ match: "SELECT scan_status", rows: [{ scan_status: "never" }] }]);
    await expect(savePostAgent(actor, id, 0, { ...defaultAgentSettings, enabled: true }, unscanned.sql as never)).rejects.toThrow(/Scan your website/);
    const off = fakeDb([{ match: "UPDATE location_post_agents", rows: [{ version: 3 }] }, { match: "DELETE FROM google_profile_posts", rows: [{ id: "x" }, { id: "y" }] }]);
    expect(await savePostAgent(actor, id, 2, defaultAgentSettings, off.sql as never)).toEqual({ saved: true, version: 3, removed: 2 });
    const stale = fakeDb([{ match: "SELECT scan_status", rows: [{ scan_status: "ready" }] }]);
    await expect(savePostAgent(actor, id, 5, { ...defaultAgentSettings, enabled: true }, stale.sql as never)).rejects.toThrow(/changed somewhere else/);
  });

  it("approve schedules a waiting draft; skip keeps a record; neither touches a decided post", async () => {
    const approve = vi.fn().mockResolvedValueOnce([{ id: post, version: 2 }]);
    expect(await mutatePost(actor, { action: "approvePost", businessId: id, id: post, version: 1 }, approve as never)).toMatchObject({ approved: true });
    expect(approve.mock.calls[0][0].join("?")).toContain("status='review'");
    const late = vi.fn().mockResolvedValueOnce([]);
    await expect(mutatePost(actor, { action: "approvePost", businessId: id, id: post, version: 1 }, late as never)).rejects.toThrow(/time has passed/);
    const skip = vi.fn().mockResolvedValueOnce([{ id: post }]);
    expect(await mutatePost(actor, { action: "skipPost", businessId: id, id: post }, skip as never)).toEqual({ skipped: true });
    expect(skip.mock.calls[0][0].join("?")).toContain("status='skipped'");
  });
});
