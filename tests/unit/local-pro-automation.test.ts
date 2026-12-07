import { describe, expect, it, vi } from "vitest";
import { hasSpecialHours, localSearchLine, prepareWeeklyPostDrafts, sendHolidayReminders, sendMonthlyReports, upcomingHolidays, usHolidays, weeklyTopic } from "@/lib/local-pro-automation";

const location = (over: object = {}) => ({ business_id: "b1", customer_id: "c1", profile_ai_enabled: true, business_name: "Bingo Tires", email: "owner@example.com", observed: { name: "Bingo Tires", categories: "Tire shop", description: "Tires and repairs", specialHours: "" }, holiday_hours: true, google_results: true, ...over });

describe("holiday dates", () => {
  it("knows the US holidays when hours change", () => {
    const h = Object.fromEntries(usHolidays(2026).map((x) => [x.name, x.date]));
    expect(h["Thanksgiving"]).toBe("2026-11-26");
    expect(h["Memorial Day"]).toBe("2026-05-25");
    expect(h["Labor Day"]).toBe("2026-09-07");
    expect(h["Christmas Day"]).toBe("2026-12-25");
  });
  it("finds holidays in the next two weeks, across the new year", () => {
    expect(upcomingHolidays(new Date("2026-12-20T14:00:00Z")).map((h) => h.date)).toEqual(["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"]);
    expect(upcomingHolidays(new Date("2026-03-01T14:00:00Z"))).toEqual([]);
  });
  it("reads Google's special hours, including date ranges", () => {
    expect(hasSpecialHours("2026-12-25: Closed", "2026-12-25")).toBe(true);
    expect(hasSpecialHours("2026-12-24 – 2026-12-26: 09:00 – 13:00", "2026-12-25")).toBe(true);
    expect(hasSpecialHours("2026-12-25: Closed", "2026-12-31")).toBe(false);
  });
  it("rotates weekly post topics", () => {
    expect(weeklyTopic(new Date("2026-12-01T00:00:00Z"))).toContain("holiday season");
    expect(weeklyTopic(new Date("2026-03-01T00:00:00Z"))).not.toContain("holiday");
  });
});

describe("weekly Google Post drafts", () => {
  it("drafts one post for agent-on locations with nothing posted this week, never publishing", async () => {
    const sql = vi.fn().mockResolvedValueOnce([location(), location({ business_id: "b2", profile_ai_enabled: false })]).mockResolvedValueOnce([]).mockResolvedValue([]);
    const write = vi.fn().mockResolvedValue("A short friendly post about our tires.");
    expect(await prepareWeeklyPostDrafts(sql as never, new Date("2026-12-01T14:00:00Z"), { write, released: true })).toBe(1);
    expect(write).toHaveBeenCalledTimes(1);
    const insert = sql.mock.calls[2];
    expect(insert[0].join("?")).toContain("INSERT INTO google_profile_posts");
    expect(insert[0].join("?")).toContain("'draft'");
  });
  it("skips a location that already has a post this week", async () => {
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockResolvedValueOnce([{ 1: 1 }]);
    const write = vi.fn();
    expect(await prepareWeeklyPostDrafts(sql as never, new Date(), { write, released: true })).toBe(0);
    expect(write).not.toHaveBeenCalled();
  });
});

describe("holiday reminders", () => {
  it("emails once per customer for holidays without special hours, and records it only after sending", async () => {
    const sql = vi.fn().mockResolvedValueOnce([location({ observed: { name: "Bingo Tires", specialHours: "2026-12-25: Closed" } })]).mockResolvedValue([]);
    const send = vi.fn().mockResolvedValue({ sent: true });
    expect(await sendHolidayReminders(sql as never, new Date("2026-12-20T14:00:00Z"), { send, released: true })).toBe(1);
    const html = send.mock.calls[0][0].html as string;
    expect(html).toContain("Christmas Eve");
    expect(html).not.toContain("Christmas Day (2026-12-25)");
    expect(sql.mock.calls.some((c) => String(c[0].join("?")).includes("INSERT INTO local_pro_notices"))).toBe(true);
  });
  it("doesn't record the reminder when the email fails, so it retries tomorrow", async () => {
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockResolvedValue([]);
    const send = vi.fn().mockResolvedValue({ sent: false, reason: "down" });
    expect(await sendHolidayReminders(sql as never, new Date("2026-12-20T14:00:00Z"), { send, released: true })).toBe(0);
    expect(sql.mock.calls.some((c) => String(c[0].join("?")).includes("INSERT INTO local_pro_notices"))).toBe(false);
  });
});

describe("monthly report", () => {
  it("only runs on the 1st and sends last month's numbers per location", async () => {
    const send = vi.fn().mockResolvedValue({ sent: true });
    expect(await sendMonthlyReports(vi.fn() as never, new Date("2026-12-02T14:00:00Z"), { send, released: true })).toBe(0);
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: "b1", new_reviews: 12, rating: "4.8", replies: 11, calls: 40, directions: 25, website: 18 }]).mockResolvedValue([]);
    expect(await sendMonthlyReports(sql as never, new Date("2026-12-01T14:00:00Z"), { send, released: true })).toBe(1);
    expect(send.mock.calls[0][0].subject).toBe("Your Google results for November 2026");
    expect(send.mock.calls[0][0].html).toContain("12 new reviews (average 4.8★), 11 replies posted, 40 calls, 25 direction requests, 18 website visits.<");
  });

  it("adds Google Maps, AI and website lines only when there is data", () => {
    expect(localSearchLine({ top3_now: 65, top3_before: 58, ai_mentioned: 6, ai_checked: 20, site_score: 89 }))
      .toBe("Google Maps: in the top 3 across 65% of your area (up from 58%). AI assistants recommended you in 6 of 20 answers. Website score 89/100.");
    expect(localSearchLine({ top3_now: 40, top3_before: 52, ai_checked: 0 })).toBe("Google Maps: in the top 3 across 40% of your area (down from 52%).");
    expect(localSearchLine({ top3_now: null, ai_checked: 0, site_score: null })).toBe("");
  });
});

describe("opt-in emails", () => {
  it("sends no holiday reminder or monthly report unless the owner switched it on", async () => {
    const send = vi.fn().mockResolvedValue({ sent: true });
    const off = location({ holiday_hours: false, google_results: false });
    expect(await sendHolidayReminders(vi.fn().mockResolvedValue([off]) as never, new Date("2026-12-15T14:00:00Z"), { send, released: true })).toBe(0);
    expect(await sendMonthlyReports(vi.fn().mockResolvedValue([off]) as never, new Date("2026-12-01T14:00:00Z"), { send, released: true })).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });
});
