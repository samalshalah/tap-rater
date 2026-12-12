import { describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ redirect: vi.fn((url: string) => { throw new Error(`redirect:${url}`); }) }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/customer-auth", () => ({ requireCustomer: async () => ({ email: "owner@example.com" }) }));
vi.mock("@/lib/feature-preview", () => ({ customerFeaturePreview: async () => true }));
vi.mock("@/lib/business-optimization-feature", () => ({ googleProfileEnabled: true }));
import Page from "@/app/account/(workspace)/business/page";

const go = (params: Record<string, string>) => Page({ searchParams: Promise.resolve(params) });

describe("old Business Info page", () => {
  it("sends clients to Google Profile > Business info, keeping the location and section", async () => {
    await expect(go({ location: "b1", section: "Hours" })).rejects.toThrow("redirect:/account/profile?location=b1&tab=info&section=Hours");
    await expect(go({})).rejects.toThrow("redirect:/account/profile?tab=info");
    await expect(go({ location: "b1", section: "javascript:x" })).rejects.toThrow("redirect:/account/profile?location=b1&tab=info");
  });
});
