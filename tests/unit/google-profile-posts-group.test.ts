import { describe, expect, it, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({ links: {} as Record<string, { enabled: boolean; customer_id: string; business_name: string }> }));
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { const link = m.links[id]; if (!link) throw new Error("Business connection is unavailable."); return link; },
}));
import { listPosts, mutatePost, postGroup, postMutation } from "@/lib/google-business/profile-posts";

const north = "0183c8fb-0000-4000-8000-000000000001", south = "0183c8fb-0000-4000-8000-000000000002", other = "0183c8fb-0000-4000-8000-000000000003";
const actor = { kind: "customer" as const, email: "owner@example.com" };
const save = (extra: object = {}) => ({ action: "savePost" as const, businessId: north, summary: "Free whitening consults this month.", ctaType: null, ctaUrl: null, photoUrl: null, scheduledAt: null, ...extra });
const groupRow = (id: string, connected = true) => ({ group_name: "Reform Dentistry", id, name: id === south ? "Reform South" : "Reform West", address: "", connected });
const missingTable = Object.assign(new Error("relation \"location_group_members\" does not exist"), { code: "42P01" });
beforeEach(() => { m.links = { [north]: { enabled: true, customer_id: "c1", business_name: "Reform North" }, [south]: { enabled: true, customer_id: "c1", business_name: "Reform South" } }; });

describe("one Google post for a location group", () => {
  it("saves one copy per location in the group in a single insert", async () => {
    const sql = vi.fn().mockResolvedValueOnce([groupRow(south)]).mockResolvedValueOnce([{ id: "p1", version: 1 }, { id: "p2", version: 1 }]);
    expect(await mutatePost(actor, save({ alsoTo: [south, south, north] }), sql as never)).toMatchObject({ saved: true, status: "draft", locations: 2 });
    expect(sql).toHaveBeenCalledTimes(2);
    const [text, ...values] = sql.mock.calls[1];
    expect(text.join("?")).toContain("INSERT INTO google_profile_posts");
    expect(text.join("?")).toContain("unnest(");
    expect(values).toContainEqual([north, south]);
  });

  it("a location outside the group, or not connected to Google, saves nothing", async () => {
    const outside = vi.fn().mockResolvedValue([groupRow(south)]);
    m.links[other] = { enabled: true, customer_id: "c1", business_name: "Other" };
    await expect(mutatePost(actor, save({ alsoTo: [other] }), outside as never)).rejects.toThrow(/isn't in this location's group/);
    expect(outside).toHaveBeenCalledTimes(1);
    m.links[south].enabled = false;
    const notConnected = vi.fn().mockResolvedValue([groupRow(south)]);
    await expect(mutatePost(actor, save({ alsoTo: [south] }), notConnected as never)).rejects.toThrow(/Reform South isn't connected to Google/);
    expect(notConnected).toHaveBeenCalledTimes(1);
    const noGroup = vi.fn().mockResolvedValue([]);
    await expect(mutatePost(actor, save({ alsoTo: [south] }), noGroup as never)).rejects.toThrow(/Nothing was saved/);
  });

  it("a post for one location only doesn't look up the group", async () => {
    const sql = vi.fn().mockResolvedValue([{ id: "p1", version: 1 }]);
    expect(await mutatePost(actor, save(), sql as never)).toMatchObject({ saved: true, locations: 1 });
    expect(sql).toHaveBeenCalledTimes(1);
  });

  it("an edit changes only that location's copy", async () => {
    const sql = vi.fn();
    await expect(mutatePost(actor, save({ id: "0183c8fb-0000-4000-8000-0000000000aa", version: 1, alsoTo: [south] }), sql as never)).rejects.toThrow(/Edit the post in each location/);
    expect(sql).not.toHaveBeenCalled();
  });

  it("lists the group's other locations for the post form", async () => {
    expect(postMutation.safeParse(save({ alsoTo: Array(26).fill(south) })).success).toBe(false);
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([groupRow(south), groupRow(other, false)]).mockResolvedValue([]);
    const result = await listPosts(actor, north, sql as never);
    expect(result.group).toEqual({ name: "Reform Dentistry", locations: [{ id: south, name: "Reform South", address: "", connected: true }, { id: other, name: "Reform West", address: "", connected: false }] });
    const query = sql.mock.calls[1];
    expect(query[0].join("?")).toContain("g.customer_id=");
    expect(query.slice(1)).toEqual(["c1", north]);
  });

  it("works before the group tables exist: no group", async () => {
    expect(await postGroup(north, "c1", vi.fn().mockRejectedValue(missingTable) as never)).toBeNull();
    await expect(postGroup(north, "c1", vi.fn().mockRejectedValue(new Error("boom")) as never)).rejects.toThrow("boom");
  });
});
