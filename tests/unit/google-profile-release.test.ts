import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/customer-auth", async (original) => ({ ...await original<object>(), requireCustomerApi: async () => ({ session: { email: "owner@example.com" } }) }));
vi.mock("@/lib/feature-preview", () => ({ customerFeaturePreview: async () => false }));
vi.mock("@/lib/google-business/profile-management", async (original) => ({ ...await original<object>(), profileSnapshot: async () => ({ profile: null }) }));
import { businessOptimizationEnabled, googleProfileEnabled } from "@/lib/business-optimization-feature";
import { handleProfile } from "@/lib/google-business/profile-http";
import { shortPlace, sortForPicker } from "@/components/account/location-picker";

describe("Google Profile release", () => {
  it("is open to every customer while Heat Map and Listings stay paused", async () => {
    expect(googleProfileEnabled).toBe(true);
    expect(businessOptimizationEnabled).toBe(false);
    const read = await handleProfile(new Request("https://taprater.com/api/account/local/google?businessId=0183c8fb-0000-4000-8000-000000000000"), "customer");
    expect(read.status).toBe(200);
  });
});

describe("location picker", () => {
  it("lists connected locations first, A–Z, with a short place", () => {
    const rows = sortForPicker([
      { id: "1", business_name: "Zeta", address: "1 Main St, Winchester, VA 22601, USA", connected: true },
      { id: "2", business_name: "Alpha", address: null, connected: false },
      { id: "3", business_name: "Beta", address: "2 Oak St, Woodbridge, VA 22192, USA", connected: true },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["3", "1", "2"]);
    expect(shortPlace("1 Main St, Winchester, VA 22601, USA")).toBe("Winchester, VA 22601");
    expect(shortPlace(null)).toBe("Address not added");
  });
});
