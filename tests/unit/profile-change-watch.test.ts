import { describe, expect, it, vi } from "vitest";
import { changedFields, checkGoogleUpdates, describeField, profileChanges, resolveGoogleUpdate } from "@/lib/google-business/profile-change-watch";

const id = "9fb3ee3b-0920-4db5-a03d-7245987a8751";
const link = { business_id: id, customer_id: id, owner: "customer:owner@example.com", google_subject: "s", parent: "accounts/1/locations/22", enabled: true };
const hours = (close: number) => ({ periods: [{ openDay: "SATURDAY", openTime: { hours: 9 }, closeDay: "SATURDAY", closeTime: { hours: close } }] });
/** authorizedLink reads one row; the rest of the SQL calls are the ones under test. */
const sqlRows = (...rows: unknown[]) => { const sql = vi.fn(); sql.mockResolvedValueOnce([link]); for (const r of rows) sql.mockResolvedValueOnce(r); return sql as any; };
const text = (call: unknown[]) => (call[0] as string[]).join("?");

describe("profile change watch", () => {
  it("describes profile fields the way an owner reads them", () => {
    expect(describeField("regularHours", hours(17))).toBe("SATURDAY: 09:00 – 17:00");
    expect(describeField("phoneNumbers", { primaryPhone: "(540) 555-0100" })).toBe("(540) 555-0100");
    expect(describeField("categories", { primaryCategory: { displayName: "Pet groomer" }, additionalCategories: [{ displayName: "Pet store" }] })).toBe("Pet groomer, Pet store");
    expect(describeField("openInfo", { status: "CLOSED_TEMPORARILY" })).toBe("Temporarily closed");
    expect(describeField("websiteUri", undefined)).toBe("");
  });

  it("flags Google's edits but not the owner's own edits still being published", () => {
    expect(changedFields(["regularHours.periods", "websiteUri", "metadata.mapsUri"], ["websiteUri"])).toEqual(["regularHours"]);
    const changes = profileChanges(["regularHours", "phoneNumbers"], { regularHours: hours(15), phoneNumbers: { primaryPhone: "1" } }, { regularHours: hours(17), phoneNumbers: { primaryPhone: "1" } });
    expect(changes).toEqual([{ field: "regularHours", label: "Opening hours", google: "SATURDAY: 09:00 – 15:00", ours: "SATURDAY: 09:00 – 17:00", restorable: true }]);
  });

  it("saves an open change with both versions, and clears it once Google matches again", async () => {
    const client = {
      getGoogleUpdated: vi.fn().mockResolvedValue({ location: { name: "locations/22", regularHours: hours(15) }, diffMask: ["regularHours"], pendingMask: [] }),
      getProfileFields: vi.fn().mockResolvedValue({ name: "locations/22", regularHours: hours(17) }),
    };
    const sql = sqlRows([]);
    expect(await checkGoogleUpdates(id, sql, async () => client as never)).toEqual({ changes: 1 });
    expect(client.getGoogleUpdated).toHaveBeenCalledWith("locations/22", expect.arrayContaining(["regularHours", "websiteUri", "categories"]));
    expect(client.getProfileFields).toHaveBeenCalledWith("locations/22", ["regularHours"]);
    const save = sql.mock.calls[1];
    expect(text(save)).toContain("INSERT INTO google_profile_changes");
    expect(text(save)).toContain("status='accepted' OR (google_profile_changes.status='restored'"); // A decided change is not reopened.
    expect(JSON.parse(save[4])).toEqual({ regularHours: hours(15) });
    expect(JSON.parse(save[5])).toEqual({ regularHours: hours(17) });

    client.getGoogleUpdated.mockResolvedValueOnce({ location: { name: "locations/22" }, diffMask: [], pendingMask: [] });
    const clear = sqlRows([]);
    expect(await checkGoogleUpdates(id, clear, async () => client as never)).toEqual({ changes: 0 });
    expect(text(clear.mock.calls[1])).toContain("WHEN google_profile_changes.status='open' THEN 'clear'");
  });

  it("puts the owner's values back on Google only when they choose, and never writes the address", async () => {
    const changes = [
      { field: "regularHours", label: "Opening hours", google: "15", ours: "17", restorable: true },
      { field: "storefrontAddress", label: "Address", google: "B St", ours: "A St", restorable: false },
    ];
    const row = { changes, google_values: { regularHours: hours(15), storefrontAddress: { addressLines: ["B St"] } }, our_values: { regularHours: hours(17), storefrontAddress: { addressLines: ["A St"] } } };
    const client = { updateProfile: vi.fn().mockResolvedValue({ name: "locations/22" }) };
    const sql = sqlRows([row], []);
    const actor = { kind: "customer" as const, email: "owner@example.com" };
    expect(await resolveGoogleUpdate(actor, id, "restore", "fp", sql, async () => client as never)).toEqual({ resolved: "restore", fields: ["regularHours"] });
    expect(client.updateProfile).toHaveBeenCalledWith("locations/22", { regularHours: hours(17) }, ["regularHours"]);
    expect(sql.mock.calls[2]).toContain("restored");

    // Already handled (or the change moved on): nothing is sent to Google.
    client.updateProfile.mockClear();
    await expect(resolveGoogleUpdate(actor, id, "accept", "old", sqlRows([]), async () => client as never)).rejects.toThrow(/already handled/);
    expect(client.updateProfile).not.toHaveBeenCalled();

    // An address-only change can't be put back from Tap Rater.
    const addressOnly = { ...row, changes: [changes[1]] };
    await expect(resolveGoogleUpdate(actor, id, "restore", "fp", sqlRows([addressOnly]), async () => client as never)).rejects.toThrow(/verify again/);
    expect(client.updateProfile).not.toHaveBeenCalled();
  });
});
