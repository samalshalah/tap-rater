import { describe, expect, it, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({ links: {} as Record<string, { enabled: boolean; customer_id: string; business_name: string }> }));
vi.mock("@/lib/google-business/live-review-core", async (original) => ({
  ...await original<object>(),
  authorizedLink: async (_actor: unknown, id: string) => { const link = m.links[id]; if (!link) throw new Error("Business connection is unavailable."); return link; },
}));
import { listPosts, mutatePost, postMutation } from "@/lib/google-business/profile-posts";

const north = "0183c8fb-0000-4000-8000-000000000001", south = "0183c8fb-0000-4000-8000-000000000002", other = "0183c8fb-0000-4000-8000-000000000003";
const actor = { kind: "customer" as const, email: "owner@example.com" };
const save = (extra: object = {}) => ({ action: "savePost" as const, businessId: north, summary: "Free whitening consults this month.", ctaType: null, ctaUrl: null, photoUrl: null, scheduledAt: null, ...extra });
beforeEach(() => { m.links = { [north]: { enabled: true, customer_id: "c1", business_name: "Reform North" }, [south]: { enabled: true, customer_id: "c1", business_name: "Reform South" } }; });

describe("one Google post for several locations", () => {
  it("saves one copy per chosen location in a single insert", async () => {
    const sql = vi.fn().mockResolvedValue([{ id: "p1", version: 1 }, { id: "p2", version: 1 }]);
    expect(await mutatePost(actor, save({ alsoTo: [south, south, north] }), sql as never)).toMatchObject({ saved: true, status: "draft", locations: 2 });
    expect(sql).toHaveBeenCalledTimes(1);
    const [text, ...values] = sql.mock.calls[0];
    expect(text.join("?")).toContain("INSERT INTO google_profile_posts");
    expect(text.join("?")).toContain("unnest(");
    expect(values).toContainEqual([north, south]);
  });

  it("saves nothing if another location isn't connected to Google or belongs to another account", async () => {
    const sql = vi.fn();
    m.links[south].enabled = false;
    await expect(mutatePost(actor, save({ alsoTo: [south] }), sql as never)).rejects.toThrow(/Reform South isn't connected to Google/);
    m.links[south] = { enabled: true, customer_id: "c2", business_name: "Someone else" };
    await expect(mutatePost(actor, save({ alsoTo: [south] }), sql as never)).rejects.toThrow(/Nothing was saved/);
    await expect(mutatePost(actor, save({ alsoTo: [other] }), sql as never)).rejects.toThrow(/unavailable/);
    expect(sql).not.toHaveBeenCalled();
  });

  it("an edit changes only that location's copy", async () => {
    const sql = vi.fn();
    await expect(mutatePost(actor, save({ id: "0183c8fb-0000-4000-8000-0000000000aa", version: 1, alsoTo: [south] }), sql as never)).rejects.toThrow(/Edit the post in each location/);
    expect(sql).not.toHaveBeenCalled();
  });

  it("caps the extra locations and lists the account's other Google locations", async () => {
    expect(postMutation.safeParse(save({ alsoTo: Array(26).fill(south) })).success).toBe(false);
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: south, name: "Reform South", address: "" }]).mockResolvedValue([]);
    const result = await listPosts(actor, north, sql as never);
    expect(result.otherLocations).toEqual([{ id: south, name: "Reform South", address: "" }]);
    const query = sql.mock.calls[1];
    expect(query[0].join("?")).toContain("l.enabled");
    expect(query[0].join("?")).toContain("marketing_location_allowed");
    expect(query.slice(1)).toEqual(["c1", north]);
  });
});
