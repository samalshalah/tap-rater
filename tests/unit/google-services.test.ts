import { describe, expect, it } from "vitest";
import { profilePublishPlan } from "@/lib/google-business/profile-publish-plan";
import { serviceItemsFor, serviceLabel } from "@/lib/google-business/services";
import type { ProfileFields } from "@/lib/google-business/profile-data";

const cleaning = { structuredServiceItem: { serviceTypeId: "job_type_id:teeth_cleaning" }, price: { currencyCode: "USD", units: "120" } };
const whitening = { freeFormServiceItem: { category: "categories/gcid:dentist", label: { displayName: "Whitening", languageCode: "en" } } };
const base: ProfileFields = { name: "Smiles", address: "", phone: "", website: "", categories: "Dentist", description: "", hours: "", specialHours: "",
  details: { categoryIds: ["categories/gcid:dentist"], services: "Teeth cleaning\nWhitening", serviceItems: [cleaning, whitening] } };

describe("publishing services to Google", () => {
  it("names Google's service types in words", () => {
    expect(serviceLabel(cleaning)).toBe("Teeth cleaning");
    expect(serviceLabel(whitening)).toBe("Whitening");
  });

  it("sends existing services back unchanged and adds new ones as custom services", () => {
    const items = serviceItemsFor(["Whitening", "teeth cleaning", "Implants", "Implants"], [cleaning, whitening], "categories/gcid:dentist");
    expect(items).toEqual([whitening, cleaning, { freeFormServiceItem: { category: "categories/gcid:dentist", label: { displayName: "Implants", languageCode: "en" } } }]);
  });

  it("still matches services written the old way", () => {
    expect(serviceItemsFor(["job_type_id:teeth_cleaning"], [cleaning], undefined)).toEqual([cleaning]);
  });

  it("publishes a changed list, keeping the price on the service that stayed", () => {
    const plan = profilePublishPlan(base, { ...base, details: { ...base.details, services: "Teeth cleaning\nImplants" } });
    expect(plan.updateMask).toEqual(["serviceItems"]);
    expect(plan.labels).toEqual(["Services"]);
    expect(plan.body.serviceItems).toEqual([cleaning, { freeFormServiceItem: { category: "categories/gcid:dentist", label: { displayName: "Implants", languageCode: "en" } } }]);
    expect(plan.remaining).toEqual([]);
  });

  it("sends nothing when only the wording of the same services changed", () => {
    const plan = profilePublishPlan(base, { ...base, details: { ...base.details, services: "teeth cleaning\nWhitening" } });
    expect(plan.updateMask).toEqual([]);
  });

  it("asks for a refresh instead of overwriting services it never saw in full", () => {
    const old = { ...base, details: { ...base.details, serviceItems: undefined } };
    expect(() => profilePublishPlan(old, { ...old, details: { ...old.details, services: "Implants" } })).toThrow("Refresh from Google");
  });

  it("needs a primary category for a new service", () => {
    expect(() => serviceItemsFor(["Implants"], [], undefined)).toThrow("primary category");
    expect(() => serviceItemsFor(["x".repeat(141)], [], "categories/a")).toThrow("140");
  });
});
