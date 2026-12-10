import { describe, expect, it, vi } from "vitest";
import { groupMutation, listLocationGroups, setLocationGroup } from "@/lib/location-groups";

const north = "0183c8fb-0000-4000-8000-000000000001", groupId = "0183c8fb-0000-4000-8000-0000000000g1".replace("g1", "a1");
const missingTable = Object.assign(new Error("relation does not exist"), { code: "42P01" });
const text = (sql: ReturnType<typeof vi.fn>, i: number) => sql.mock.calls[i][0].join("?");

describe("location groups", () => {
  it("lists only the signed-in account's groups with their current locations", async () => {
    const sql = vi.fn().mockResolvedValue([{ id: groupId, name: "Reform Dentistry", location_ids: [north] }]);
    expect(await listLocationGroups(" Owner@Example.com ", sql as never)).toEqual({ available: true, groups: [{ id: groupId, name: "Reform Dentistry", locationIds: [north] }] });
    expect(text(sql, 0)).toContain("marketing_removed");
    expect(sql.mock.calls[0].slice(1)).toEqual(["owner@example.com"]);
    expect(await listLocationGroups("o@example.com", vi.fn().mockRejectedValue(missingTable) as never)).toEqual({ available: false, groups: [] });
  });

  it("creates a group by name and adds the location", async () => {
    const sql = vi.fn().mockResolvedValueOnce([{ id: north, customer_id: "c1" }]).mockResolvedValueOnce([{ id: groupId }]).mockResolvedValue([]);
    expect(await setLocationGroup("owner@example.com", { action: "setGroup", businessId: north, groupName: "Reform Dentistry" }, sql as never)).toEqual({ saved: true, groupId });
    expect(text(sql, 0)).toContain("lower(c.email)=");
    expect(text(sql, 1)).toContain("ON CONFLICT (customer_id,(lower(name)))");
    expect(sql.mock.calls[1].slice(1)).toEqual(["c1", "Reform Dentistry"]);
    expect(text(sql, 2)).toContain("INSERT INTO location_group_members");
    expect(text(sql, 3)).toContain("DELETE FROM location_groups");
  });

  it("joins only a group of the same account, and leaving removes the membership", async () => {
    const foreign = vi.fn().mockResolvedValueOnce([{ id: north, customer_id: "c1" }]).mockResolvedValueOnce([]);
    await expect(setLocationGroup("owner@example.com", { action: "setGroup", businessId: north, groupId }, foreign as never)).rejects.toThrow(/no longer exists/);
    expect(foreign.mock.calls[1].slice(1)).toEqual([groupId, "c1"]);
    expect(foreign).toHaveBeenCalledTimes(2);
    const leave = vi.fn().mockResolvedValueOnce([{ id: north, customer_id: "c1" }]).mockResolvedValue([]);
    expect(await setLocationGroup("owner@example.com", { action: "setGroup", businessId: north }, leave as never)).toEqual({ saved: true, groupId: null });
    expect(text(leave, 1)).toContain("DELETE FROM location_group_members");
  });

  it("refuses another account's location and explains missing tables", async () => {
    await expect(setLocationGroup("owner@example.com", { action: "setGroup", businessId: north, groupName: "X" }, vi.fn().mockResolvedValue([]) as never)).rejects.toThrow(/unavailable/);
    await expect(setLocationGroup("owner@example.com", { action: "setGroup", businessId: north, groupName: "X" }, vi.fn().mockRejectedValue(missingTable) as never)).rejects.toThrow(/aren't set up yet/);
    expect(groupMutation.safeParse({ action: "setGroup", businessId: north, groupId, groupName: "X" }).success).toBe(false);
    expect(groupMutation.safeParse({ action: "setGroup", businessId: north, groupName: "  " }).success).toBe(false);
  });
});
